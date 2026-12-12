import uuid

from django.conf import settings
from django.db import models
from django.db.models import Q

from events.models import Event


class Booking(models.Model):
    class Status(models.TextChoices):
        CONFIRMED = "confirmed", "Confirmed"
        CANCELLED = "cancelled", "Cancelled"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="bookings",
    )
    event = models.ForeignKey(
        Event,
        on_delete=models.PROTECT,
        related_name="bookings",
    )
    tickets = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    total_price = models.DecimalField(max_digits=20, decimal_places=2)
    booked_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(
        max_length=9,
        choices=Status.choices,
        default=Status.CONFIRMED,
    )
    cancelled_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ("-booked_at", "id")
        constraints = [
            models.CheckConstraint(
                condition=Q(tickets__gte=1),
                name="bookings_tickets_positive",
            ),
            models.CheckConstraint(
                condition=Q(unit_price__gte=0),
                name="bookings_unit_price_nonnegative",
            ),
            models.CheckConstraint(
                condition=Q(total_price__gte=0),
                name="bookings_total_price_nonnegative",
            ),
            models.CheckConstraint(
                condition=Q(status__in=("confirmed", "cancelled")),
                name="bookings_status_supported",
            ),
        ]

    def __str__(self):
        return f"{self.tickets} tickets for {self.event.event_code}"
