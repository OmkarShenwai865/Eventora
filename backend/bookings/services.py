from decimal import Decimal

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import APIException

from events.models import Event

from .models import Booking


class BookingConflict(APIException):
    status_code = 409
    default_detail = "The event can no longer accept this booking."
    default_code = "booking_conflict"


@transaction.atomic
def create_booking(*, event_id, user, tickets):
    event = get_object_or_404(Event.objects.select_for_update(), pk=event_id)
    if event.starts_at <= timezone.now():
        raise BookingConflict("This event has already started.")
    if tickets > event.available_seats:
        raise BookingConflict("There are not enough available seats.")

    unit_price = event.ticket_price
    total_price = unit_price * Decimal(tickets)
    booking = Booking.objects.create(
        user=user,
        event=event,
        tickets=tickets,
        unit_price=unit_price,
        total_price=total_price,
    )
    event.available_seats -= tickets
    event.save(update_fields=("available_seats", "updated_at"))
    return booking
