import uuid

from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower


class Event(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    event_code = models.CharField(max_length=50)
    name = models.CharField(max_length=200)
    venue = models.CharField(max_length=200)
    category = models.CharField(max_length=100)
    starts_at = models.DateTimeField()
    ticket_price = models.DecimalField(max_digits=10, decimal_places=2)
    available_seats = models.IntegerField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("starts_at", "event_code")
        constraints = [
            models.UniqueConstraint(
                Lower("event_code"),
                name="events_event_code_ci_unique",
            ),
            models.CheckConstraint(
                condition=Q(ticket_price__gte=0),
                name="events_ticket_price_nonnegative",
            ),
            models.CheckConstraint(
                condition=Q(available_seats__gte=0),
                name="events_available_seats_nonnegative",
            ),
        ]

    def save(self, *args, **kwargs):
        self.event_code = self.normalize_event_code(self.event_code)
        return super().save(*args, **kwargs)

    @staticmethod
    def normalize_event_code(value):
        return value.strip().upper()

    def __str__(self):
        return f"{self.event_code}: {self.name}"
