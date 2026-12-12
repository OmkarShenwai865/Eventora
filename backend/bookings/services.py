from decimal import Decimal

from django.db import transaction
from django.http import Http404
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
def cancel_booking(*, booking_id, user):
    event_id = (
        Booking.objects.filter(pk=booking_id)
        .values_list("event_id", flat=True)
        .first()
    )
    if event_id is None:
        raise Http404

    event = get_object_or_404(Event.objects.select_for_update(), pk=event_id)
    booking = get_object_or_404(Booking.objects.select_for_update(), pk=booking_id)

    if booking.user_id != user.pk:
        raise Http404
    if booking.status != Booking.Status.CONFIRMED:
        raise BookingConflict("This booking has already been cancelled.")
    if event.starts_at <= timezone.now():
        raise BookingConflict("Bookings cannot be cancelled after the event has started.")
    if event.available_seats + booking.tickets > 2_147_483_647:
        raise BookingConflict(
            "Cancelling this booking would exceed available inventory limits."
        )

    booking.status = Booking.Status.CANCELLED
    booking.cancelled_at = timezone.now()
    booking.save(update_fields=("status", "cancelled_at"))

    event.available_seats += booking.tickets
    event.save(update_fields=("available_seats", "updated_at"))
    return booking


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
