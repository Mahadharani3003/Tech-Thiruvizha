from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from . import views

urlpatterns = [
    path('auth/student/login/', views.student_login_view, name='student-login'),
    path('auth/admin/login/', views.admin_login_view, name='admin-login'),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('auth/logout/', views.logout_view, name='logout'),
    path('auth/me/', views.me_view, name='auth-me'),
    path('auth/change-password/', views.change_password_view, name='change-password'),
    path('auth/profile/', views.student_profile_view, name='student-profile'),
    path('notifications/', views.notifications_view, name='notifications'),
    path('departments/', views.department_list_view, name='department-list'),
    # Admin Student Management
    path('admin/students/', views.admin_students_list_create_view, name='admin-students-list-create'),
    path('admin/students/bulk-import/', views.admin_students_bulk_import_view, name='admin-students-bulk-import'),
    path('admin/students/export/', views.admin_students_export_view, name='admin-students-export'),
    path('admin/students/<int:pk>/', views.admin_student_detail_view, name='admin-student-detail'),
    path('admin/students/<int:pk>/reset-password/', views.admin_student_reset_password_view, name='admin-student-reset-password'),
]
