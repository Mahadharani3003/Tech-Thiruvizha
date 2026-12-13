import io
import struct
from datetime import date, timedelta
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from django.utils import timezone
from PIL import Image, TiffImagePlugin
from rest_framework.test import APIClient

from accounts.models import AdminProfile, StudentProfile, User
from achievements.models import AchievementSubmission, StudentPoints
from guidelines.models import Guideline
from scoring.models import CategoryPointsConfig, EventCategory, PointsRule
from semesters.models import PlatformSetting, Semester


def _make_png_bytes() -> bytes:
    buf = io.BytesIO()
    img = Image.new('RGB', (40, 40), color=(46, 16, 66))
    img.save(buf, format='PNG')
    return buf.getvalue()


def _make_geotagged_jpeg_bytes(lat_deg=10, lat_min=39, lat_sec=0, lon_deg=77, lon_min=0, lon_sec=0) -> bytes:
    """Create a valid JPEG containing standard EXIF GPSInfo tags via Pillow."""
    buf = io.BytesIO()
    img = Image.new('RGB', (40, 40), color=(229, 161, 36))
    exif = Image.Exif()
    R = TiffImagePlugin.IFDRational
    exif[0x8825] = {
        1: 'N',
        2: (R(lat_deg, 1), R(lat_min, 1), R(lat_sec, 1)),
        3: 'E',
        4: (R(lon_deg, 1), R(lon_min, 1), R(lon_sec, 1)),
    }
    img.save(buf, format='JPEG', exif=exif.tobytes())
    return buf.getvalue()


class TechThiruvizhaWorkflowTests(TestCase):
    def setUp(self):
        PlatformSetting.get_solo()
        self.admin_user = User.objects.create_user(
            username='admin_test',
            password='AdminPass@2026',
            role=User.Role.ADMIN,
            must_change_password=False,
        )
        AdminProfile.objects.create(user=self.admin_user, full_name='Test SRC Admin')

        today = timezone.localdate()
        self.semester = Semester.objects.create(
            name='Test Semester 2026',
            code='TEST-2026',
            start_date=today - timedelta(days=30),
            end_date=today + timedelta(days=30),
            submission_deadline=today + timedelta(days=25),
            is_active=True,
        )

        # Seed categories & rule
        cats_spec = [
            (1, 'Patent', 'patent', True, False, 750, 3000),
            (2, 'Hackathon', 'hackathon', False, True, 750, 3000),
            (3, 'Conference', 'conference', False, False, 650, 2500),
            (4, 'Project Presentation', 'project-presentation', False, False, 550, 2000),
            (5, 'Paper Presentation / Idea Pitching', 'paper-presentation', False, False, 450, 1500),
            (6, 'Other Technical Events', 'other-technical', False, False, 150, 450),
        ]
        self.rule = PointsRule.objects.create(version=1, is_active=True, created_by=self.admin_user)
        self.categories = {}
        for prio, name, slug, is_pat, is_hack, p_pts, w_pts in cats_spec:
            cat = EventCategory.objects.create(
                priority=prio,
                name=name,
                slug=slug,
                is_patent=is_pat,
                is_hackathon=is_hack,
            )
            CategoryPointsConfig.objects.create(
                points_rule=self.rule,
                category=cat,
                participation_points=p_pts,
                winning_points=w_pts,
            )
            self.categories[slug] = cat

        # Seed two students
        self.u1 = User.objects.create_user(
            username='727624BIT001',
            password='Src@12345',
            role=User.Role.STUDENT,
            must_change_password=True,
        )
        self.s1 = StudentProfile.objects.create(
            user=self.u1,
            roll_number='727624BIT001',
            full_name='Student One',
            department='Information Technology',
            department_code='BIT',
            year_of_study='II Year',
            contact_number='9876543210',
        )

        self.u2 = User.objects.create_user(
            username='727624BIT002',
            password='Src@12345',
            role=User.Role.STUDENT,
            must_change_password=False,
        )
        self.s2 = StudentProfile.objects.create(
            user=self.u2,
            roll_number='727624BIT002',
            full_name='Student Two',
            department='Information Technology',
            department_code='BIT',
            year_of_study='II Year',
            contact_number='9876543211',
        )

        Guideline.objects.create(
            title='Genuine Info',
            content='Must be genuine.',
            display_order=1,
            is_published=True,
            effective_date=today,
        )

        self.client = APIClient()

    def _auth_student(self, username='727624BIT002', password='Src@12345'):
        res = self.client.post('/api/auth/student/login/', {'username': username, 'password': password})
        self.assertEqual(res.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        return res.data

    def _auth_admin(self):
        res = self.client.post('/api/auth/admin/login/', {'username': 'admin_test', 'password': 'AdminPass@2026'})
        self.assertEqual(res.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        return res.data

    def test_auth_roles_and_forced_password_change(self):
        # Student cannot log into admin endpoint
        bad = self.client.post('/api/auth/admin/login/', {'username': '727624BIT001', 'password': 'Src@12345'})
        self.assertEqual(bad.status_code, 403)

        # Student logs in and sees must_change_password=True
        data = self._auth_student('727624BIT001', 'Src@12345')
        self.assertTrue(data['user']['must_change_password'])

        # Student with must_change_password=True is blocked from Student Portal endpoints until changed
        blocked_sub = self.client.get('/api/student/submissions/')
        self.assertEqual(blocked_sub.status_code, 403)

        # Cannot access admin endpoint as student
        forbidden = self.client.get('/api/admin/students/')
        self.assertEqual(forbidden.status_code, 403)

        # Change password clears must_change_password
        chg = self.client.post('/api/auth/change-password/', {
            'old_password': 'Src@12345',
            'new_password': 'MyStrongPassword@99',
        })
        self.assertEqual(chg.status_code, 200)
        self.assertFalse(chg.data['must_change_password'])

        # Now Student Portal endpoint is allowed
        allowed_sub = self.client.get('/api/student/submissions/')
        self.assertEqual(allowed_sub.status_code, 200)

    def test_submission_geotag_validation_and_points_engine(self):
        self._auth_student('727624BIT002')
        today_str = timezone.localdate().isoformat()

        # 1. Offline without geotag EXIF GPS must fail
        no_gps_cert = SimpleUploadedFile('cert.png', _make_png_bytes(), content_type='image/png')
        no_gps_geo = SimpleUploadedFile('geo.png', _make_png_bytes(), content_type='image/png')
        bad_sub = self.client.post('/api/student/submissions/', {
            'contact_number_at_submission': '9876543211',
            'event_name': 'National AI Hackathon',
            'conducted_by_type': 'COMPANY',
            'organizer_name': 'TechCorp',
            'event_date': today_str,
            'event_category': self.categories['hackathon'].id,
            'achievement_type': 'WINNING',
            'place': 'SECOND',
            'event_mode': 'OFFLINE',
            'has_preliminary_rounds': 'false',
            'location_scope': 'OUTSIDE_TN',
            'exact_location': 'Bengaluru, Karnataka',
            'certificate_file': no_gps_cert,
            'geotag_photo': no_gps_geo,
            'declaration_accepted': 'true',
        }, format='multipart')
        self.assertEqual(bad_sub.status_code, 400)
        self.assertIn('geotag_photo', bad_sub.data)

        # 2. Offline with real EXIF GPS photo succeeds (2nd prize Hackathon: 3000 * 0.85 = 2550; +30% bonus = 3315 -> capped at 3000)
        cert1 = SimpleUploadedFile('cert1.png', _make_png_bytes(), content_type='image/png')
        geo1 = SimpleUploadedFile('geo1.jpg', _make_geotagged_jpeg_bytes(), content_type='image/jpeg')
        ok_sub = self.client.post('/api/student/submissions/', {
            'contact_number_at_submission': '9876543211',
            'event_name': 'National AI Hackathon',
            'conducted_by_type': 'COMPANY',
            'organizer_name': 'TechCorp',
            'event_date': today_str,
            'event_category': self.categories['hackathon'].id,
            'achievement_type': 'WINNING',
            'place': 'SECOND',
            'event_mode': 'OFFLINE',
            'has_preliminary_rounds': 'true',
            'preliminary_rounds_count': '2',
            'preliminary_rounds_description': 'Idea screening and prototype round.',
            'location_scope': 'OUTSIDE_TN',
            'exact_location': 'Bengaluru, Karnataka',
            'certificate_file': cert1,
            'geotag_photo': geo1,
            'declaration_accepted': 'true',
        }, format='multipart')
        self.assertEqual(ok_sub.status_code, 201)
        self.assertTrue(ok_sub.data['geotag_exif_verified'])
        self.assertEqual(ok_sub.data['points_awarded'], 0)
        sub1_id = ok_sub.data['id']

        # 3. Duplicate submission blocked for same student, event, date, category
        cert_dup = SimpleUploadedFile('cert_dup.png', _make_png_bytes(), content_type='image/png')
        geo_dup = SimpleUploadedFile('geo_dup.jpg', _make_geotagged_jpeg_bytes(), content_type='image/jpeg')
        dup_sub = self.client.post('/api/student/submissions/', {
            'contact_number_at_submission': '9876543211',
            'event_name': 'National AI Hackathon',
            'conducted_by_type': 'COMPANY',
            'organizer_name': 'TechCorp',
            'event_date': today_str,
            'event_category': self.categories['hackathon'].id,
            'achievement_type': 'WINNING',
            'place': 'SECOND',
            'event_mode': 'OFFLINE',
            'has_preliminary_rounds': 'false',
            'location_scope': 'OUTSIDE_TN',
            'exact_location': 'Bengaluru, Karnataka',
            'certificate_file': cert_dup,
            'geotag_photo': geo_dup,
            'declaration_accepted': 'true',
        }, format='multipart')
        self.assertEqual(dup_sub.status_code, 400)

        # 4. Online Patent Approved is exempt from online deduction (3000 pts)
        cert_pat = SimpleUploadedFile('pat.png', _make_png_bytes(), content_type='image/png')
        pat_sub = self.client.post('/api/student/submissions/', {
            'contact_number_at_submission': '9876543211',
            'event_name': 'Smart IoT Patent',
            'conducted_by_type': 'COLLEGE',
            'organizer_name': 'IPO India',
            'event_date': today_str,
            'event_category': self.categories['patent'].id,
            'achievement_type': 'WINNING',
            'place': 'NA',
            'event_mode': 'ONLINE',
            'has_preliminary_rounds': 'false',
            'location_scope': 'WITHIN_TN',
            'exact_location': 'Chennai, Tamil Nadu',
            'certificate_file': cert_pat,
            'declaration_accepted': 'true',
        }, format='multipart')
        self.assertEqual(pat_sub.status_code, 201)
        sub2_id = pat_sub.data['id']

        # 5. Public points rule hides percentages
        pub_rules = self.client.get('/api/scoring/public/')
        self.assertEqual(pub_rules.status_code, 200)
        self.assertNotIn('online_deduction_pct', pub_rules.data)

        # 6. Admin approves both submissions -> points allocated, leaderboards updated, double-approve blocked
        self._auth_admin()
        app1 = self.client.post(f'/api/admin/submissions/{sub1_id}/approve/', {'remarks': 'Verified GPS & cert'})
        self.assertEqual(app1.status_code, 200)
        self.assertEqual(app1.data['points_awarded'], 3000)

        # Double approve blocked
        double_app = self.client.post(f'/api/admin/submissions/{sub1_id}/approve/', {})
        self.assertEqual(double_app.status_code, 400)

        app2 = self.client.post(f'/api/admin/submissions/{sub2_id}/approve/', {})
        self.assertEqual(app2.status_code, 200)
        self.assertEqual(app2.data['points_awarded'], 3000)

        # Verify weekly & semester leaderboards reflect 6000 pts for Student Two
        weekly = self.client.get('/api/leaderboards/weekly/')
        self.assertEqual(weekly.status_code, 200)
        ii_year_weekly = weekly.data['leaderboards']['II Year']
        self.assertEqual(len(ii_year_weekly), 1)
        self.assertEqual(ii_year_weekly[0]['points'], 6000)

        # 7. Verify Excel and PDF report exports work cleanly
        for fmt in ('xlsx', 'pdf'):
            rep = self.client.get('/api/admin/reports/export/', {'report_type': 'final_top_three', 'format': fmt})
            self.assertEqual(rep.status_code, 200)
            self.assertGreater(len(rep.content), 200)

    def test_rejection_and_resubmission_workflow(self):
        self._auth_student('727624BIT002')
        today_str = timezone.localdate().isoformat()
        cert = SimpleUploadedFile('conf.png', _make_png_bytes(), content_type='image/png')
        created = self.client.post('/api/student/submissions/', {
            'contact_number_at_submission': '9876543211',
            'event_name': 'IEEE Conference 2026',
            'conducted_by_type': 'COLLEGE',
            'organizer_name': 'Dr. MCET',
            'event_date': today_str,
            'event_category': self.categories['conference'].id,
            'achievement_type': 'PARTICIPATION',
            'event_mode': 'ONLINE',
            'has_preliminary_rounds': 'false',
            'location_scope': 'WITHIN_TN',
            'exact_location': 'Pollachi, Tamil Nadu',
            'certificate_file': cert,
            'declaration_accepted': 'true',
        }, format='multipart')
        self.assertEqual(created.status_code, 201)
        sub_id = created.data['id']

        self._auth_admin()
        # Reject without remarks fails
        bad_rej = self.client.post(f'/api/admin/submissions/{sub_id}/reject/', {'remarks': ''})
        self.assertEqual(bad_rej.status_code, 400)

        # Request resubmission with remarks succeeds
        resub = self.client.post(f'/api/admin/submissions/{sub_id}/request-resubmission/', {
            'remarks': 'Please specify exact paper track in event name.',
        })
        self.assertEqual(resub.status_code, 200)
        self.assertEqual(resub.data['status'], 'RESUBMISSION_REQUIRED')

        # Student updates & resubmits -> status returns to PENDING
        self._auth_student('727624BIT002')
        upd = self.client.patch(f'/api/student/submissions/{sub_id}/', {
            'event_name': 'IEEE Conference 2026 - AI Track',
        })
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.data['status'], 'PENDING')

        # Admin approves -> 650 * 0.85 (Online) = 552.5 -> 553
        self._auth_admin()
        app = self.client.post(f'/api/admin/submissions/{sub_id}/approve/', {})
        self.assertEqual(app.status_code, 200)
        self.assertEqual(app.data['points_awarded'], 553)
