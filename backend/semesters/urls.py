from django.urls import path
from . import views

urlpatterns = [
    path('semesters/active/', views.active_semester_view, name='active-semester'),
    path('admin/semesters/', views.admin_semesters_view, name='admin-semesters'),
    path('admin/semesters/<int:pk>/', views.admin_semester_detail_view, name='admin-semester-detail'),
    path('admin/semesters/<int:pk>/activate/', views.admin_semester_activate_view, name='admin-semester-activate'),
    path('admin/semesters/<int:pk>/archive/', views.admin_semester_archive_view, name='admin-semester-archive'),
    path('admin/settings/', views.admin_platform_settings_view, name='admin-platform-settings'),
]
