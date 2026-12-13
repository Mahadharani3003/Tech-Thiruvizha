from django.urls import path
from . import views

urlpatterns = [
    # Student Portal
    path('student/home-summary/', views.student_home_summary_view, name='student-home-summary'),
    path('student/submissions/', views.student_submissions_view, name='student-submissions'),
    path('student/submissions/<int:pk>/', views.student_submission_detail_view, name='student-submission-detail'),
    # Leaderboards
    path('leaderboards/weekly/', views.weekly_leaderboard_view, name='weekly-leaderboard'),
    path('leaderboards/semester/', views.semester_leaderboard_view, name='semester-leaderboard'),
    path('admin/leaderboards/recognition/', views.admin_final_recognition_view, name='admin-final-recognition'),
    path('admin/leaderboards/resolve-tie/', views.admin_resolve_tie_view, name='admin-resolve-tie'),
    # Admin Verification
    path('admin/submissions/', views.admin_submissions_list_view, name='admin-submissions'),
    path('admin/submissions/<int:pk>/', views.admin_submission_detail_view, name='admin-submission-detail'),
    path('admin/submissions/<int:pk>/approve/', views.admin_approve_submission_view, name='admin-approve-submission'),
    path('admin/submissions/<int:pk>/reject/', views.admin_reject_submission_view, name='admin-reject-submission'),
    path('admin/submissions/<int:pk>/request-resubmission/', views.admin_request_resubmission_view, name='admin-request-resubmission'),
    path('admin/audit-logs/', views.admin_audit_logs_view, name='admin-audit-logs'),
]
