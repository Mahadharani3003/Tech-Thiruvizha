from django.urls import path
from . import views

urlpatterns = [
    path('guidelines/', views.published_guidelines_view, name='published-guidelines'),
    path('admin/guidelines/', views.admin_guidelines_list_create_view, name='admin-guidelines'),
    path('admin/guidelines/<int:pk>/', views.admin_guideline_detail_view, name='admin-guideline-detail'),
]
