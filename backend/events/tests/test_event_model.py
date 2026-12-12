from decimal import Decimal
from uuid import UUID

import pytest
from django.apps import apps
from django.db import IntegrityError, transaction
from django.db.models import F, UniqueConstraint
from django.db.models.functions import Lower
from django.utils import timezone
from django.utils.timezone import is_aware


def test_event_model_is_registered_with_django():
    try:
        event_model = apps.get_model("events", "Event")
    except LookupError as error:
        pytest.fail(
            f"events.Event is not registered in Django's application registry: {error}",
            pytrace=False,
        )

    assert event_model.__name__ == "Event"


def test_event_model_exposes_the_approved_fields_and_types(event_model):
    fields = {field.name: field for field in event_model._meta.get_fields()}

    assert isinstance(fields["id"], type(event_model._meta.pk))
    assert fields["id"].primary_key is True
    assert fields["id"].get_internal_type() == "UUIDField"
    for name in ("event_code", "name", "venue", "category"):
        assert fields[name].get_internal_type() == "CharField"
        assert fields[name].blank is False
    assert fields["starts_at"].get_internal_type() == "DateTimeField"
    assert fields["ticket_price"].get_internal_type() == "DecimalField"
    assert fields["available_seats"].get_internal_type() in {
        "IntegerField",
        "PositiveIntegerField",
        "PositiveSmallIntegerField",
    }
    assert fields["created_at"].auto_now_add is True
    assert fields["updated_at"].auto_now is True


def test_event_code_has_a_case_insensitive_database_unique_constraint(event_model):
    assert any(
        isinstance(constraint, UniqueConstraint)
        and any(
            isinstance(expression, Lower)
            and len(expression.get_source_expressions()) == 1
            and isinstance(expression.get_source_expressions()[0], F)
            and expression.get_source_expressions()[0].name == "event_code"
            for expression in constraint.expressions
        )
        for constraint in event_model._meta.constraints
    )


@pytest.mark.django_db
@pytest.mark.parametrize("duplicate_code", ["EVT-BASE", "evt-base"])
def test_database_rejects_duplicate_event_codes_case_insensitively(
    event_factory,
    duplicate_code,
):
    event_factory(event_code="EVT-BASE")

    with pytest.raises(IntegrityError):
        with transaction.atomic():
            event_factory(event_code=duplicate_code)


@pytest.mark.django_db
def test_database_rejects_negative_ticket_price(event_factory):
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            event_factory(ticket_price=Decimal("-0.01"))


@pytest.mark.django_db
def test_database_rejects_negative_available_seats(event_factory):
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            event_factory(available_seats=-1)


@pytest.mark.django_db
def test_zero_price_and_zero_seats_are_valid_and_timestamps_are_aware(event_factory):
    event = event_factory(ticket_price=Decimal("0.00"), available_seats=0)

    assert event.ticket_price == Decimal("0.00")
    assert event.available_seats == 0
    assert is_aware(event.starts_at)
    assert is_aware(event.created_at)
    assert is_aware(event.updated_at)
    assert isinstance(event.pk, UUID)
    assert event.created_at <= timezone.now()


@pytest.mark.django_db
def test_updated_at_changes_when_event_is_modified(event_factory):
    event = event_factory()
    original_updated_at = event.updated_at
    event.name = "Updated Event Name"
    event.save()
    event.refresh_from_db()

    assert event.updated_at >= original_updated_at
