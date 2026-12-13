import os
from datetime import date
from pathlib import Path
from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction

from accounts.models import AdminProfile, StudentProfile, User
from accounts.services import bulk_import_students
from guidelines.models import Guideline
from scoring.models import CategoryPointsConfig, EventCategory, PointsRule
from semesters.models import PlatformSetting, Semester

DEFAULT_CATEGORIES = [
    {
        'priority': 1,
        'name': 'Patent',
        'slug': 'patent',
        'participation_label': 'Filed',
        'winning_label': 'Approved',
        'is_patent': True,
        'is_hackathon': False,
        'participation_points': 750,
        'winning_points': 3000,
    },
    {
        'priority': 2,
        'name': 'Hackathon',
        'slug': 'hackathon',
        'participation_label': 'Participation',
        'winning_label': 'Winning',
        'is_patent': False,
        'is_hackathon': True,
        'participation_points': 750,
        'winning_points': 3000,
    },
    {
        'priority': 3,
        'name': 'Conference',
        'slug': 'conference',
        'participation_label': 'Participation',
        'winning_label': 'Winning',
        'is_patent': False,
        'is_hackathon': False,
        'participation_points': 650,
        'winning_points': 2500,
    },
    {
        'priority': 4,
        'name': 'Project Presentation',
        'slug': 'project-presentation',
        'participation_label': 'Participation',
        'winning_label': 'Winning',
        'is_patent': False,
        'is_hackathon': False,
        'participation_points': 550,
        'winning_points': 2000,
    },
    {
        'priority': 5,
        'name': 'Paper Presentation / Idea Pitching',
        'slug': 'paper-presentation-idea-pitching',
        'participation_label': 'Participation',
        'winning_label': 'Winning',
        'is_patent': False,
        'is_hackathon': False,
        'participation_points': 450,
        'winning_points': 1500,
    },
    {
        'priority': 6,
        'name': 'Other Technical Events',
        'slug': 'other-technical-events',
        'participation_label': 'Participation',
        'winning_label': 'Winning',
        'is_patent': False,
        'is_hackathon': False,
        'participation_points': 150,
        'winning_points': 450,
    },
]

INITIAL_GUIDELINES = [
    ('Current Semester Only', 'Students must submit achievements from the current semester only.'),
    ('Genuine Information', 'Every submission must contain genuine and verifiable information.'),
    ('Mandatory Certificate', 'A valid certificate or supporting document is mandatory.'),
    ('Offline Geotagged Photo', 'Offline events require a geotagged event photograph.'),
    ('Online Events Exemption', 'Online events do not require geotagged photographs.'),
    ('Accurate Event Category', 'Students must select the correct event category.'),
    ('Complete Submissions', 'Incorrect or incomplete submissions may be rejected.'),
    ('No Duplicate Points', 'Duplicate submissions are not eligible for additional points.'),
    ('Verification Before Points', 'Points are allocated only after admin verification.'),
    ('SRC Authenticity Review', 'SRC reserves the right to verify the authenticity of submitted achievements.'),
    ('Zero Tolerance for Fabrication', 'Students must not submit fabricated certificates or misleading information.'),
    ('Semester Ranking Basis', 'Final rankings are based on approved points within the configured semester.'),
]


class Command(BaseCommand):
    help = 'Safely seed initial Tech Thiruvizha 1.0 data (admin, semester, scoring rules, guidelines, and students CSV).'

    def add_arguments(self, parser):
        parser.add_argument(
            '--csv-path',
            type=str,
            default='',
            help='Optional custom path to student CSV dataset.',
        )

    @transaction.atomic
    def _seed_core(self):
        PlatformSetting.get_solo()

        admin_username = os.getenv('SEED_ADMIN_USERNAME', 'srcadmin')
        admin_password = os.getenv('SEED_ADMIN_PASSWORD', 'SrcAdmin@2026')
        admin_email = os.getenv('SEED_ADMIN_EMAIL', 'src@drmcet.ac.in')
        admin_name = os.getenv('SEED_ADMIN_NAME', 'SRC Chief Coordinator')

        admin_user, created = User.objects.get_or_create(
            username=admin_username,
            defaults={
                'email': admin_email,
                'role': User.Role.ADMIN,
                'must_change_password': False,
                'is_staff': True,
                'is_superuser': True,
            },
        )
        if created:
            admin_user.set_password(admin_password)
            admin_user.save()
            AdminProfile.objects.create(
                user=admin_user,
                full_name=admin_name,
                designation='SRC Coordinator',
                department='Student Research Council',
            )
            self.stdout.write(self.style.SUCCESS(f'Created admin user "{admin_username}".'))
        else:
            AdminProfile.objects.get_or_create(
                user=admin_user,
                defaults={'full_name': admin_name, 'designation': 'SRC Coordinator'},
            )

        if not Semester.objects.exists():
            Semester.objects.create(
                name='Academic Semester 2026–2027 (Odd)',
                code='SEM-2026-ODD',
                start_date=date(2026, 8, 1),
                end_date=date(2027, 1, 31),
                submission_deadline=date(2027, 1, 25),
                is_active=True,
                is_archived=False,
            )
            self.stdout.write(self.style.SUCCESS('Created default active semester.'))

        categories = {}
        for item in DEFAULT_CATEGORIES:
            cat, _ = EventCategory.objects.get_or_create(
                slug=item['slug'],
                defaults={
                    'name': item['name'],
                    'priority': item['priority'],
                    'participation_label': item['participation_label'],
                    'winning_label': item['winning_label'],
                    'is_patent': item['is_patent'],
                    'is_hackathon': item['is_hackathon'],
                    'is_active': True,
                },
            )
            categories[item['slug']] = (cat, item['participation_points'], item['winning_points'])

        if not PointsRule.objects.exists():
            rule = PointsRule.objects.create(
                version=1,
                is_active=True,
                notes='Initial Tech Thiruvizha 1.0 SRC official scoring matrix.',
                created_by=admin_user,
            )
            for slug, (cat, p_pts, w_pts) in categories.items():
                CategoryPointsConfig.objects.create(
                    points_rule=rule,
                    category=cat,
                    participation_points=p_pts,
                    winning_points=w_pts,
                )
            self.stdout.write(self.style.SUCCESS('Seeded initial PointsRule v1.'))

        if not Guideline.objects.exists():
            for idx, (title, content) in enumerate(INITIAL_GUIDELINES, start=1):
                Guideline.objects.create(
                    title=title,
                    content=content,
                    display_order=idx,
                    is_published=True,
                    effective_date=date(2026, 8, 1),
                    created_by=admin_user,
                )
            self.stdout.write(self.style.SUCCESS('Seeded 12 official Tech Thiruvizha guidelines.'))

        return admin_user

    def handle(self, *args, **options):
        admin_user = self._seed_core()

        csv_arg = options.get('csv_path')
        csv_path = Path(csv_arg) if csv_arg else (Path(settings.BASE_DIR).parent / 'DrMCET_Synthetic_Student_Dataset.csv')

        if csv_path.exists():
            if StudentProfile.objects.exists():
                self.stdout.write(
                    self.style.WARNING(
                        f'Students already present ({StudentProfile.objects.count()}). Running idempotent import for any new rows...'
                    )
                )
            with open(csv_path, 'rb') as f:
                result = bulk_import_students(f, csv_path.name, actor=admin_user)
            self.stdout.write(
                self.style.SUCCESS(
                    f"CSV import complete: created={result['created_count']}, skipped/existing={result['error_count']}, total_students={StudentProfile.objects.count()}"
                )
            )
        else:
            self.stdout.write(self.style.WARNING(f'Student CSV not found at {csv_path}. Skipping student bulk seed.'))
