from django.urls import path
from . import views

urlpatterns = [
    path('categories/', views.categories_list_view, name='event-categories'),
    path('public/', views.public_points_rules_view, name='public-points-rules'),
    path('admin/rules/', views.admin_points_rules_view, name='admin-points-rules'),
]
