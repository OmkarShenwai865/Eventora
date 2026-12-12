from django.db import IntegrityError, transaction
from django.db.models.deletion import ProtectedError
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.exceptions import APIException

from .models import Event
from .serializers import EventSerializer


class EventBookingHistoryConflict(APIException):
    status_code = 409
    default_detail = "Events with booking history cannot be deleted."
    default_code = "event_booking_history_conflict"


class EventInventoryConflict(APIException):
    status_code = 409
    default_detail = "The requested inventory change cannot be applied."
    default_code = "event_inventory_conflict"


def _raise_duplicate_code_if_present(error, event_code, excluding=None):
    if event_code is None:
        raise error
    matches = Event.objects.filter(event_code__iexact=event_code)
    if excluding is not None:
        matches = matches.exclude(pk=excluding)
    if matches.exists():
        raise serializers.ValidationError(
            {"event_code": ["An event with this code already exists."]}
        ) from error
    raise error


def create_event(serializer):
    event_code = serializer.validated_data["event_code"]
    try:
        with transaction.atomic():
            return serializer.save()
    except IntegrityError as error:
        _raise_duplicate_code_if_present(error, event_code)


def update_event(event_id, data):
    serializer = None
    try:
        with transaction.atomic():
            event = get_object_or_404(
                Event.objects.select_for_update(),
                pk=event_id,
            )
            serializer = EventSerializer(event, data=data)
            serializer.is_valid(raise_exception=True)
            return serializer.save()
    except IntegrityError as error:
        event_code = (
            serializer.validated_data.get("event_code") if serializer is not None else None
        )
        _raise_duplicate_code_if_present(error, event_code, excluding=event_id)


def delete_event(event_id):
    try:
        with transaction.atomic():
            event = get_object_or_404(
                Event.objects.select_for_update(),
                pk=event_id,
            )
            event.delete()
    except ProtectedError as error:
        raise EventBookingHistoryConflict() from error


@transaction.atomic
def add_event_seats(*, event_id, seats):
    event = get_object_or_404(Event.objects.select_for_update(), pk=event_id)
    if event.available_seats + seats > 2_147_483_647:
        raise EventInventoryConflict("Adding these seats would exceed inventory limits.")

    event.available_seats += seats
    event.save(update_fields=("available_seats", "updated_at"))
    return event
