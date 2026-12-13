import csv
import io
import openpyxl
from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.db import transaction
from achievements.models import AuditLog
from .models import StudentProfile, User

VALID_YEARS = {'I Year', 'II Year', 'III Year'}


def normalize_year(raw_year: str) -> str:
    val = (raw_year or '').strip()
    mapping = {
        '1': 'I Year',
        'I': 'I Year',
        'I YEAR': 'I Year',
        'FIRST YEAR': 'I Year',
        '2': 'II Year',
        'II': 'II Year',
        'II YEAR': 'II Year',
        'SECOND YEAR': 'II Year',
        '3': 'III Year',
        'III': 'III Year',
        'III YEAR': 'III Year',
        'THIRD YEAR': 'III Year',
    }
    if val in VALID_YEARS:
        return val
    return mapping.get(val.upper(), '')


def create_single_student(data: dict, actor=None) -> StudentProfile:
    """Create a Student User + StudentProfile atomically with hashed default password."""
    roll = data['roll_number'].strip().upper()
    with transaction.atomic():
        user = User.objects.create_user(
            username=roll,
            password=settings.DEFAULT_STUDENT_PASSWORD,
            role=User.Role.STUDENT,
            must_change_password=True,
            first_name=data['full_name'][:150],
        )
        profile = StudentProfile.objects.create(
            user=user,
            roll_number=roll,
            full_name=data['full_name'].strip(),
            department=data['department'].strip(),
            department_code=data.get('department_code', '').strip().upper(),
            year_of_study=data['year_of_study'],
            contact_number=data.get('contact_number', '').strip(),
        )
        AuditLog.objects.create(
            actor=actor,
            action='STUDENT_CREATED',
            target_type='StudentProfile',
            target_id=roll,
            description=f'Created student account for {roll} ({profile.full_name}).',
        )
    return profile


def _extract_rows_from_csv(file_obj) -> list[dict]:
    raw_bytes = file_obj.read()
    text = raw_bytes.decode('utf-8-sig')
    reader = csv.DictReader(io.StringIO(text))
    return list(reader)


def _extract_rows_from_excel(file_obj) -> list[dict]:
    wb = openpyxl.load_workbook(file_obj, read_only=True, data_only=True)
    ws = wb.active
    rows_iter = ws.iter_rows(values_only=True)
    headers = [str(h).strip() if h is not None else '' for h in next(rows_iter, [])]
    results = []
    for row in rows_iter:
        if not any(row):
            continue
        results.append({headers[i]: (str(row[i]).strip() if i < len(row) and row[i] is not None else '') for i in range(len(headers))})
    return results


def _pick(row: dict, *keys) -> str:
    lowered = {str(k).strip().lstrip('\ufeff').lower(): v for k, v in row.items() if k is not None}
    for key in keys:
        if key.lower() in lowered and lowered[key.lower()] is not None:
            return str(lowered[key.lower()]).strip()
    return ''


def bulk_import_students(file_obj, filename: str, actor=None) -> dict:
    """Validate and bulk import students from CSV or Excel with duplicate/invalid reporting."""
    lower_name = filename.lower()
    if lower_name.endswith('.csv'):
        raw_rows = _extract_rows_from_csv(file_obj)
    elif lower_name.endswith(('.xlsx', '.xlsm')):
        raw_rows = _extract_rows_from_excel(file_obj)
    else:
        raise ValueError('Unsupported file format. Please upload a .csv or .xlsx file.')

    existing_rolls = set(StudentProfile.objects.values_list('roll_number', flat=True))
    existing_usernames = set(User.objects.values_list('username', flat=True))
    seen_in_file = set()

    valid_records = []
    errors = []

    for idx, row in enumerate(raw_rows, start=2):
        roll = _pick(row, 'Roll Number', 'roll_number', 'RollNumber', 'Roll No').upper()
        name = _pick(row, 'Name', 'Student Name', 'full_name')
        year_raw = _pick(row, 'Year', 'Year of Study', 'year_of_study')
        dept = _pick(row, 'Department', 'department')
        dept_code = _pick(row, 'Department Code', 'department_code', 'Dept Code').upper()
        contact = _pick(row, 'Contact Number', 'contact_number', 'Phone', 'Mobile')

        year = normalize_year(year_raw)

        if not roll or len(roll) < 5 or ' ' in roll:
            errors.append({'row': idx, 'roll_number': roll or '(blank)', 'reason': 'Invalid or missing Roll Number.'})
            continue
        if not name:
            errors.append({'row': idx, 'roll_number': roll, 'reason': 'Missing Student Name.'})
            continue
        if not year:
            errors.append({'row': idx, 'roll_number': roll, 'reason': f'Invalid Year "{year_raw}". Expected I Year, II Year, or III Year.'})
            continue
        if not dept:
            errors.append({'row': idx, 'roll_number': roll, 'reason': 'Missing Department.'})
            continue
        if roll in seen_in_file:
            errors.append({'row': idx, 'roll_number': roll, 'reason': 'Duplicate Roll Number inside uploaded file.'})
            continue
        if roll in existing_rolls or roll in existing_usernames:
            errors.append({'row': idx, 'roll_number': roll, 'reason': 'Roll Number already exists in database.'})
            continue

        seen_in_file.add(roll)
        valid_records.append({
            'roll_number': roll,
            'full_name': name,
            'year_of_study': year,
            'department': dept,
            'department_code': dept_code,
            'contact_number': contact,
        })

    created_count = 0
    if valid_records:
        hashed_default = make_password(settings.DEFAULT_STUDENT_PASSWORD)
        with transaction.atomic():
            users_to_create = [
                User(
                    username=rec['roll_number'],
                    password=hashed_default,
                    role=User.Role.STUDENT,
                    must_change_password=True,
                    first_name=rec['full_name'][:150],
                )
                for rec in valid_records
            ]
            created_users = User.objects.bulk_create(users_to_create, batch_size=500)
            # Re-fetch users by username to ensure primary keys are populated on all DB backends
            user_map = dict(
                User.objects.filter(username__in=[r['roll_number'] for r in valid_records]).values_list('username', 'id')
            )
            profiles_to_create = [
                StudentProfile(
                    user_id=user_map[rec['roll_number']],
                    roll_number=rec['roll_number'],
                    full_name=rec['full_name'],
                    department=rec['department'],
                    department_code=rec['department_code'],
                    year_of_study=rec['year_of_study'],
                    contact_number=rec['contact_number'],
                )
                for rec in valid_records
            ]
            StudentProfile.objects.bulk_create(profiles_to_create, batch_size=500)
            created_count = len(profiles_to_create)
            if actor is not None:
                AuditLog.objects.create(
                    actor=actor,
                    action='STUDENTS_BULK_IMPORTED',
                    target_type='StudentProfile',
                    target_id=filename,
                    description=f'Bulk imported {created_count} students from {filename} ({len(errors)} skipped/errors).',
                    metadata={'created_count': created_count, 'error_count': len(errors)},
                )

    return {
        'total_rows': len(raw_rows),
        'created_count': created_count,
        'error_count': len(errors),
        'errors': errors[:100],
    }
