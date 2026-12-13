from django.urls import path
from . import views

urlpatterns = [
    path('admin/analytics/', views.admin_analytics_dashboard_view, name='admin-analytics'),
    path('admin/reports/preview/', views.admin_report_preview_view, name='admin-report-preview'),
    path('admin/reports/export/', views.admin_report_export_view, name='admin-report-export'),
]
