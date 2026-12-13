from django.conf import settings
from django.db import models


class Guideline(models.Model):
    """Official Tech Thiruvizha 1.0 achievement submission guidelines managed by SRC Admins."""

    title = models.CharField(max_length=200)
    content = models.TextField()
    display_order = models.PositiveIntegerField(default=1)
    is_published = models.BooleanField(default=True, db_index=True)
    effective_date = models.DateField()
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='created_guidelines',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['display_order', 'id']

    def __str__(self) -> str:
        return f'{self.display_order}. {self.title}'
