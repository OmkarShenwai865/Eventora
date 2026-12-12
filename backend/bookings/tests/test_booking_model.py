from decimal import Decimal
from uuid import UUID

import pytest
from django.apps import apps
from django.contrib.auth import get_user_model
from django.db import IntegrityError, models, transaction
from django.db.models.deletion import ProtectedError
from django.utils import timezone
from django.utils.timezone import is_aware


def required_booking_model():
    try:
        return apps.get_model("bookings", "Booking")
    except LookupError as error:
        pytest.fail(
            "bookings.Booking is not registered; the Booking model is expected to be "
            "missing during Phase 3 RED.",
            pytrace=False,
        )


def test_booking_model_fields_relationships_choices_and_constraints():
    booking_model = required_booking_model()
    fields = {field.name: field for field in booking_model._meta.get_fields()}

    assert fields["id"].get_internal_type() == "UUIDField"
    assert fields["id"].primary_key is True
    assert fields["user"].remote_field.model is get_user_model()
    assert fields["event"].remote_field.model is apps.get_model("events", "Event")
    assert fields["tickets"].get_internal_type() == "PositiveIntegerField"
    assert fields["unit_price"].get_internal_type() == "DecimalField"
    assert fields["total_price"].get_internal_type() == "DecimalField"
    assert fields["unit_price"].max_digits == 10
    assert fields["unit_price"].decimal_places == 2
    assert fields["total_price"].max_digits >= 20
    assert fields["total_price"].decimal_places == 2
    assert fields["booked_at"].get_internal_type() == "DateTimeField"
    assert fields["cancelled_at"].null is True
    assert {choice[0] for choice in fields["status"].choices} == {
        "confirmed",
        "cancelled",
    }

    constraints = {constraint.name for constraint in booking_model._meta.constraints}
    assert {
        "bookings_tickets_positive",
        "bookings_unit_price_nonnegative",
        "bookings_total_price_nonnegative",
        "bookings_status_supported",
    } <= constraints
    assert fields["event"].remote_field.on_delete in {models.PROTECT, models.RESTRICT}


@pytest.mark.django_db
def test_booking_defaults_and_multiple_bookings_for_one_user_are_supported(
    event_factory,
    user_factory,
):
    booking_model = required_booking_model()
    user = user_factory()
    event = event_factory()

    first = booking_model.objects.create(
        user=user,
        event=event,
        tickets=1,
        unit_price=Decimal("25.00"),
        total_price=Decimal("25.00"),
    )
    second = booking_model.objects.create(
        user=user,
        event=event,
        tickets=2,
        unit_price=Decimal("25.00"),
        total_price=Decimal("50.00"),
    )

    assert first.status == second.status == "confirmed"
    assert first.cancelled_at is None and second.cancelled_at is None
    assert is_aware(first.booked_at)
    assert isinstance(first.pk, UUID)
    assert booking_model.objects.filter(user=user, event=event).count() == 2
    assert first.booked_at <= timezone.now()


@pytest.mark.django_db
def test_database_constraints_reject_invalid_quantity_money_and_status(
    event_factory,
    user_factory,
):
    booking_model = required_booking_model()
    user = user_factory()
    event = event_factory()
    valid = {
        "user": user,
        "event": event,
        "tickets": 1,
        "unit_price": Decimal("1.00"),
        "total_price": Decimal("1.00"),
    }

    invalid_values = (
        {"tickets": 0},
        {"unit_price": Decimal("-0.01")},
        {"total_price": Decimal("-0.01")},
        {"status": "pending"},
    )
    for invalid in invalid_values:
        with pytest.raises(IntegrityError):
            with transaction.atomic():
                booking_model.objects.create(**(valid | invalid))


@pytest.mark.django_db
def test_booking_foreign_key_protects_event_history(event_factory, user_factory):
    booking_model = required_booking_model()
    event = event_factory()
    booking_model.objects.create(
        user=user_factory(),
        event=event,
        tickets=1,
        unit_price=Decimal("25.00"),
        total_price=Decimal("25.00"),
    )

    with pytest.raises(ProtectedError):
        event.delete()

    assert event.__class__.objects.filter(pk=event.pk).exists()
    assert booking_model.objects.filter(event_id=event.pk).count() == 1
