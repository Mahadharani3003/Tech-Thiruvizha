import io
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment
from django.db.models import Count, Q, Sum
from django.http import HttpResponse
from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from accounts.models import StudentProfile
from achievements.leaderboard_service import (
    get_final_top_three_recognition,
    get_semester_leaderboard,
    get_weekly_leaderboard,
)
from achievements.models import AchievementSubmission, StudentPoints
from semesters.models import Semester


def _filtered_submissions_qs(params: dict):
    qs = AchievementSubmission.objects.select_related('student', 'event_category', 'semester').all()
    sem_id = params.get('semester_id')
    if sem_id:
        qs = qs.filter(semester_id=sem_id)
    else:
        active_sem = Semester.objects.filter(is_active=True).first()
        if active_sem and params.get('all_semesters') != 'true':
            qs = qs.filter(semester=active_sem)

    if params.get('department'):
        dept = params['department']
        qs = qs.filter(Q(student__department__iexact=dept) | Q(student__department_code__iexact=dept))
    if params.get('year'):
        qs = qs.filter(student__year_of_study=params['year'])
    if params.get('category_id'):
        qs = qs.filter(event_category_id=params['category_id'])
    if params.get('date_from'):
        qs = qs.filter(event_date__gte=params['date_from'])
    if params.get('date_to'):
        qs = qs.filter(event_date__lte=params['date_to'])
    return qs


def build_report_dataset(report_type: str, params: dict) -> tuple[str, list[str], list[list]]:
    """Build (title, headers, rows) for any of the 8 institutional reports."""
    sem_id = params.get('semester_id')
    sem = Semester.objects.filter(pk=sem_id).first() if sem_id else Semester.objects.filter(is_active=True).first()
    sem_label = sem.name if sem else 'All Semesters'
    qs = _filtered_submissions_qs(params)

    if report_type == 'student_wise':
        title = f'Student-Wise Achievement Report ({sem_label})'
        headers = ['Roll Number', 'Student Name', 'Year', 'Department', 'Total Submissions', 'Approved', 'Pending', 'Rejected', 'Total Points']
        agg = (
            qs.values(
                'student__roll_number',
                'student__full_name',
                'student__year_of_study',
                'student__department_code',
            )
            .annotate(
                total_subs=Count('id'),
                approved=Count('id', filter=Q(status='APPROVED')),
                pending=Count('id', filter=Q(status='PENDING')),
                rejected=Count('id', filter=Q(status='REJECTED')),
                total_pts=Sum('points_awarded', filter=Q(status='APPROVED')),
            )
            .order_by('-total_pts', 'student__roll_number')
        )
        rows = [
            [
                r['student__roll_number'],
                r['student__full_name'],
                r['student__year_of_study'],
                r['student__department_code'],
                r['total_subs'],
                r['approved'],
                r['pending'],
                r['rejected'],
                r['total_pts'] or 0,
            ]
            for r in agg
        ]
        return title, headers, rows

    if report_type == 'department_wise':
        title = f'Department-Wise Achievement Report ({sem_label})'
        headers = ['Department Code', 'Department', 'Active Students', 'Total Submissions', 'Approved', 'Pending', 'Total Points']
        dept_students = dict(
            StudentProfile.objects.filter(user__is_active=True)
            .values('department')
            .annotate(cnt=Count('id'))
            .values_list('department', 'cnt')
        )
        agg = (
            qs.values('student__department_code', 'student__department')
            .annotate(
                total_subs=Count('id'),
                approved=Count('id', filter=Q(status='APPROVED')),
                pending=Count('id', filter=Q(status='PENDING')),
                total_pts=Sum('points_awarded', filter=Q(status='APPROVED')),
            )
            .order_by('-total_pts', 'student__department')
        )
        rows = [
            [
                r['student__department_code'],
                r['student__department'],
                dept_students.get(r['student__department'], 0),
                r['total_subs'],
                r['approved'],
                r['pending'],
                r['total_pts'] or 0,
            ]
            for r in agg
        ]
        return title, headers, rows

    if report_type == 'year_wise':
        title = f'Year-Wise Achievement Report ({sem_label})'
        headers = ['Year of Study', 'Total Submissions', 'Approved', 'Pending', 'Rejected', 'Total Points']
        agg = (
            qs.values('student__year_of_study')
            .annotate(
                total_subs=Count('id'),
                approved=Count('id', filter=Q(status='APPROVED')),
                pending=Count('id', filter=Q(status='PENDING')),
                rejected=Count('id', filter=Q(status='REJECTED')),
                total_pts=Sum('points_awarded', filter=Q(status='APPROVED')),
            )
            .order_by('student__year_of_study')
        )
        rows = [
            [
                r['student__year_of_study'],
                r['total_subs'],
                r['approved'],
                r['pending'],
                r['rejected'],
                r['total_pts'] or 0,
            ]
            for r in agg
        ]
        return title, headers, rows

    if report_type == 'category_wise':
        title = f'Event Category Report ({sem_label})'
        headers = ['Event Category', 'Total Submissions', 'Participation', 'Winning', 'Approved', 'Total Points']
        agg = (
            qs.values('event_category__priority', 'event_category__name')
            .annotate(
                total_subs=Count('id'),
                participation=Count('id', filter=Q(achievement_type='PARTICIPATION')),
                winning=Count('id', filter=Q(achievement_type='WINNING')),
                approved=Count('id', filter=Q(status='APPROVED')),
                total_pts=Sum('points_awarded', filter=Q(status='APPROVED')),
            )
            .order_by('event_category__priority')
        )
        rows = [
            [
                r['event_category__name'],
                r['total_subs'],
                r['participation'],
                r['winning'],
                r['approved'],
                r['total_pts'] or 0,
            ]
            for r in agg
        ]
        return title, headers, rows

    if report_type == 'weekly_leaderboard':
        data = get_weekly_leaderboard(semester=sem, limit=5)
        title = f"Weekly Leaderboard ({data['week_start']} to {data['week_end']})"
        headers = ['Year', 'Rank', 'Student Name', 'Department', 'Weekly Points']
        rows = []
        for year, entries in data['leaderboards'].items():
            for e in entries:
                rows.append([year, e['rank'], e['student_name'], e['department'], e['points']])
        return title, headers, rows

    if report_type == 'semester_leaderboard':
        data = get_semester_leaderboard(
            semester=sem,
            year_filter=params.get('year'),
            department_filter=params.get('department'),
            include_roll_number=True,
        )
        title = f'Semester Leaderboard ({sem_label})'
        headers = ['Year', 'Rank', 'Roll Number', 'Student Name', 'Department', '1st Prizes', 'Approved Events', 'Total Points']
        rows = []
        for year, entries in data['leaderboards'].items():
            for e in entries:
                rows.append([
                    year,
                    e['rank'],
                    e.get('roll_number', ''),
                    e['student_name'],
                    e['department_code'] or e['department'],
                    e['first_prizes'],
                    e['approved_count'],
                    e['total_points'],
                ])
        return title, headers, rows

    if report_type == 'pending_verifications':
        title = f'Pending Verification Requests ({sem_label})'
        headers = ['Submission ID', 'Roll Number', 'Student Name', 'Year', 'Event Name', 'Category', 'Event Date', 'Submitted Date', 'Status']
        pending_qs = qs.filter(status__in=['PENDING', 'RESUBMISSION_REQUIRED']).order_by('submitted_at')
        rows = [
            [
                s.submission_uid,
                s.student.roll_number,
                s.student.full_name,
                s.student.year_of_study,
                s.event_name,
                s.event_category.name,
                s.event_date.isoformat(),
                timezone.localtime(s.submitted_at).strftime('%Y-%m-%d %H:%M'),
                s.get_status_display(),
            ]
            for s in pending_qs
        ]
        return title, headers, rows

    if report_type == 'final_top_three':
        data = get_final_top_three_recognition(semester=sem)
        title = f'TECH THIRUVIZHA 1.0 – Final Top 3 Recognition ({sem_label})'
        headers = ['Year', 'Rank', 'Roll Number', 'Student Name', 'Department', '1st Prizes', 'Approved Events', 'Total Points']
        rows = [
            [
                e['year_of_study'],
                e['rank'],
                e.get('roll_number', ''),
                e['student_name'],
                e['department'],
                e['first_prizes'],
                e['approved_count'],
                e['total_points'],
            ]
            for e in data['all_recipients']
        ]
        return title, headers, rows

    raise ValueError(f'Unknown report type: {report_type}')


def render_excel_report(title: str, headers: list[str], rows: list[list], filename: str) -> HttpResponse:
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = 'Report'

    ws.append([title])
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=max(1, len(headers)))
    title_cell = ws.cell(row=1, column=1)
    title_cell.font = Font(bold=True, size=13, color='FFFFFF')
    title_cell.fill = PatternFill(start_color='2E1042', end_color='2E1042', fill_type='solid')
    title_cell.alignment = Alignment(horizontal='center', vertical='center')
    ws.row_dimensions[1].height = 28

    ws.append(headers)
    for col_idx in range(1, len(headers) + 1):
        c = ws.cell(row=2, column=col_idx)
        c.font = Font(bold=True, color='2E1042')
        c.fill = PatternFill(start_color='F5B942', end_color='F5B942', fill_type='solid')
        c.alignment = Alignment(horizontal='center', vertical='center')

    for r in rows:
        ws.append(r)

    for col in ws.columns:
        max_len = 12
        col_letter = openpyxl.utils.get_column_letter(col[0].column)
        for cell in col[1:]:
            val_len = len(str(cell.value or ''))
            if val_len > max_len:
                max_len = min(val_len, 42)
        ws.column_dimensions[col_letter].width = max_len + 4

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    resp = HttpResponse(
        buf.getvalue(),
        content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    resp['Content-Disposition'] = f'attachment; filename="{filename}.xlsx"'
    return resp


def render_pdf_report(title: str, headers: list[str], rows: list[list], filename: str) -> HttpResponse:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=landscape(A4), leftMargin=24, rightMargin=24, topMargin=24, bottomMargin=24)
    styles = getSampleStyleSheet()
    elements = [
        Paragraph('<b>TECH THIRUVIZHA 1.0 – Student Research Council, Dr. MCET</b>', styles['Heading3']),
        Paragraph(f'<b>{title}</b>', styles['Heading2']),
        Paragraph(f'Generated on: {timezone.localtime(timezone.now()).strftime("%Y-%m-%d %H:%M IST")}', styles['Normal']),
        Spacer(1, 12),
    ]

    table_data = [headers] + (rows if rows else [['No records found for selected filters'] + [''] * (len(headers) - 1)])
    table = Table(table_data, repeatRows=1)
    table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#2E1042')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 9),
        ('FONTSIZE', (0, 1), (-1, -1), 8),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#EEF1F6')]),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#CBD5E1')),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
    ]))
    elements.append(table)
    doc.build(elements)
    buf.seek(0)
    resp = HttpResponse(buf.getvalue(), content_type='application/pdf')
    resp['Content-Disposition'] = f'attachment; filename="{filename}.pdf"'
    return resp
