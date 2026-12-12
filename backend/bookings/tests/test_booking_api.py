from datetime import timedelta
from decimal import Decimal
from uuid import UUID

import pytest
from django.apps import apps
from django.db import IntegrityError, connection, connections
from django.utils import timezone
from rest_framework.test import APIClient


def booking_url(event_id):
    return f"/api/events/{event_id}/book"


def required_booking_model():
    try:
        return apps.get_model("bookings", "Booking")
    except LookupError:
        pytest.fail(
            "bookings.Booking is not registered; booking persistence is expected to be "
            "missing during Phase 3 RED.",
            pytrace=False,
        )


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("tickets", "starting_seats", "remaining_seats"),
    [(1, 5, 4), (3, 5, 2), (5, 5, 0)],
    ids=["single-ticket", "multiple-tickets", "exact-remaining-inventory"],
)
def test_user_can_book_tickets_and_receives_booking_and_remaining_inventory(
    api_client_for,
    event_factory,
    user_factory,
    tickets,
    starting_seats,
    remaining_seats,
):
    user = user_factory()
    event = event_factory(available_seats=starting_seats)

    response = api_client_for(user).post(
        booking_url(event.pk),
        {"tickets": tickets},
        format="json",
    )

    assert response.status_code == 201
    booking_model = required_booking_model()
    booking = booking_model.objects.get(pk=response.data["id"])
    event.refresh_from_db()
    assert booking.user_id == user.pk
    assert booking.event_id == event.pk
    assert booking.tickets == tickets
    assert booking.unit_price == Decimal("25.00")
    assert booking.total_price == Decimal("25.00") * tickets
    assert booking.status == "confirmed"
    assert booking.cancelled_at is None
    assert set(response.data) == {
        "id",
        "event_id",
        "event_name",
        "event_starts_at",
        "tickets",
        "unit_price",
        "total_price",
        "booked_at",
        "status",
        "cancelled_at",
        "can_cancel",
        "available_seats",
    }
    assert response.data["event_id"] == str(event.pk)
    assert response.data["event_name"] == event.name
    assert response.data["event_starts_at"]
    assert response.data["booked_at"]
    assert response.data["can_cancel"] is True
    assert response.data["unit_price"] == "25.00"
    assert response.data["total_price"] == str(Decimal("25.00") * tickets)
    assert response.data["available_seats"] == remaining_seats
    assert event.available_seats == remaining_seats
    assert isinstance(booking.pk, UUID)


@pytest.mark.django_db
def test_zero_price_event_can_be_booked(api_client_for, event_factory, user_factory):
    user = user_factory()
    event = event_factory(ticket_price=Decimal("0.00"), available_seats=2)

    response = api_client_for(user).post(
        booking_url(event.pk),
        {"tickets": 2},
        format="json",
    )

    assert response.status_code == 201
    booking = required_booking_model().objects.get(pk=response.data["id"])
    assert booking.unit_price == Decimal("0.00")
    assert booking.total_price == Decimal("0.00")
    assert response.data["available_seats"] == 0


@pytest.mark.django_db
def test_digit_only_ticket_string_follows_the_existing_event_integer_convention(
    api_client_for,
    event_factory,
    user_factory,
):
    event = event_factory(available_seats=3)
    response = api_client_for(user_factory()).post(
        booking_url(event.pk),
        {"tickets": "2"},
        format="json",
    )

    assert response.status_code == 201
    booking = required_booking_model().objects.get(pk=response.data["id"])
    assert booking.tickets == 2
    assert response.data["available_seats"] == 1


@pytest.mark.django_db
def test_booking_is_owned_by_authenticated_user_and_rejects_client_controlled_fields(
    api_client_for,
    event_factory,
    user_factory,
):
    user = user_factory()
    other_user = user_factory(email="other-booking-user@example.com")
    event = event_factory()
    response = api_client_for(user).post(
        booking_url(event.pk),
        {
            "tickets": 1,
            "user": other_user.pk,
            "status": "cancelled",
            "unit_price": "0.00",
            "total_price": "0.00",
        },
        format="json",
    )

    assert response.status_code == 400
    event.refresh_from_db()
    assert event.available_seats == 10
    assert required_booking_model().objects.count() == 0


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"tickets": None},
        {"tickets": 0},
        {"tickets": -1},
        {"tickets": 1.5},
        {"tickets": True},
        {"tickets": "not-an-integer"},
        {"tickets": 2147483648},
    ],
    ids=[
        "missing",
        "null",
        "zero",
        "negative",
        "fractional",
        "boolean",
        "invalid-string",
        "above-positive-integer-range",
    ],
)
@pytest.mark.django_db
def test_invalid_ticket_quantities_return_400_without_partial_booking(
    api_client_for,
    event_factory,
    user_factory,
    payload,
):
    user = user_factory()
    event = event_factory()
    response = api_client_for(user).post(booking_url(event.pk), payload, format="json")

    event.refresh_from_db()
    assert event.available_seats == 10
    assert response.status_code == 400
    assert required_booking_model().objects.count() == 0


@pytest.mark.parametrize(
    ("starting_seats", "tickets"),
    [(1, 2), (0, 1)],
    ids=["insufficient-inventory", "sold-out"],
)
@pytest.mark.django_db
def test_insufficient_or_sold_out_inventory_returns_409_without_changes(
    api_client_for,
    event_factory,
    user_factory,
    starting_seats,
    tickets,
):
    event = event_factory(available_seats=starting_seats)
    response = api_client_for(user_factory()).post(
        booking_url(event.pk),
        {"tickets": tickets},
        format="json",
    )

    event.refresh_from_db()
    assert event.available_seats == starting_seats
    assert response.status_code == 409
    assert required_booking_model().objects.count() == 0


@pytest.mark.parametrize("offset", [timedelta(days=-1), timedelta(seconds=-1)])
@pytest.mark.django_db
def test_past_or_already_started_event_returns_409(
    api_client_for,
    event_factory,
    user_factory,
    offset,
):
    event = event_factory(starts_at=timezone.now() + offset)
    response = api_client_for(user_factory()).post(
        booking_url(event.pk),
        {"tickets": 1},
        format="json",
    )

    event.refresh_from_db()
    assert response.status_code == 409
    assert event.available_seats == 10
    assert required_booking_model().objects.count() == 0


@pytest.mark.django_db
def test_nonexistent_event_returns_404(api_client_for, user_factory):
    response = api_client_for(user_factory()).post(
        booking_url("00000000-0000-0000-0000-000000000001"),
        {"tickets": 1},
        format="json",
    )

    assert response.status_code == 404


@pytest.mark.django_db
def test_booking_requires_authentication(event_factory, api_client_for):
    event = event_factory()
    response = api_client_for().post(
        booking_url(event.pk),
        {"tickets": 1},
        format="json",
    )

    assert response.status_code == 401


@pytest.mark.django_db
def test_existing_bookings_keep_price_snapshot_and_new_booking_uses_current_price(
    api_client_for,
    event_factory,
    user_factory,
):
    user = user_factory()
    event = event_factory(ticket_price=Decimal("25.00"), available_seats=5)
    client = api_client_for(user)

    first_response = client.post(booking_url(event.pk), {"tickets": 1}, format="json")
    assert first_response.status_code == 201
    booking_model = required_booking_model()
    first = booking_model.objects.get(pk=first_response.data["id"])

    event.ticket_price = Decimal("40.00")
    event.save(update_fields=("ticket_price", "updated_at"))
    second_response = client.post(booking_url(event.pk), {"tickets": 2}, format="json")

    assert second_response.status_code == 201
    first.refresh_from_db()
    second = booking_model.objects.get(pk=second_response.data["id"])
    assert first.unit_price == Decimal("25.00")
    assert first.total_price == Decimal("25.00")
    assert second.unit_price == Decimal("40.00")
    assert second.total_price == Decimal("80.00")


@pytest.mark.django_db(transaction=True)
def test_concurrent_bookings_serialize_inventory_updates_on_postgresql(
    event_factory,
    user_factory,
):
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier

    event = event_factory(available_seats=5)
    users = [
        user_factory(email="concurrent-one@example.com"),
        user_factory(email="concurrent-two@example.com"),
    ]
    barrier = Barrier(2)

    def attempt_booking(user):
        from django.db import close_old_connections

        close_old_connections()
        try:
            assert connection.vendor == "postgresql"
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_backend_pid()")
                backend_pid = cursor.fetchone()[0]
            barrier.wait(timeout=10)
            client = APIClient()
            client.force_authenticate(user=user)
            response = client.post(
                booking_url(event.pk),
                {"tickets": 4},
                format="json",
            )
            return response.status_code, backend_pid
        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=2) as workers:
        futures = [workers.submit(attempt_booking, user) for user in users]
        results = [future.result(timeout=20) for future in futures]

    assert len({backend_pid for _, backend_pid in results}) == 2
    assert sorted(code for code, _ in results) == [201, 409]
    event.refresh_from_db()
    assert event.available_seats == 1
    bookings = required_booking_model().objects.filter(event=event)
    assert bookings.count() == 1
    assert sum(bookings.values_list("tickets", flat=True)) == 4


@pytest.mark.django_db
def test_booking_transaction_rolls_back_both_booking_and_inventory_on_write_failure(
    api_client_for,
    event_factory,
    user_factory,
):
    class FailAfterFirstBookingWrite:
        writes = 0

        def __call__(self, execute, sql, params, many, context):
            normalized = sql.lstrip().upper()
            is_booking_write = 'INSERT INTO "BOOKINGS_BOOKING"' in normalized
            is_inventory_write = 'UPDATE "EVENTS_EVENT"' in normalized
            if is_booking_write or is_inventory_write:
                self.writes += 1
                if self.writes == 2:
                    raise RuntimeError("injected booking transaction failure")
            return execute(sql, params, many, context)

    event = event_factory()
    connection_wrapper = FailAfterFirstBookingWrite()
    client = api_client_for(user_factory())

    with connection.execute_wrapper(connection_wrapper):
        with pytest.raises(RuntimeError, match="injected booking transaction failure"):
            client.post(booking_url(event.pk), {"tickets": 2}, format="json")

    assert connection_wrapper.writes == 2
    event.refresh_from_db()
    assert event.available_seats == 10
    assert required_booking_model().objects.count() == 0


@pytest.mark.django_db
@pytest.mark.parametrize("booking_status", ["confirmed", "cancelled"])
def test_event_with_booking_history_cannot_be_deleted(
    api_client_for,
    event_factory,
    user_factory,
    booking_status,
):
    booking_model = required_booking_model()
    event = event_factory()
    user = user_factory()
    booking_values = {
        "user": user,
        "event": event,
        "tickets": 1,
        "unit_price": Decimal("25.00"),
        "total_price": Decimal("25.00"),
        "status": booking_status,
    }
    if booking_status == "cancelled":
        booking_values["cancelled_at"] = timezone.now()
    booking = booking_model.objects.create(**booking_values)
    admin = user_factory(email="booking-admin@example.com", is_staff=True)

    response = api_client_for(admin).delete(f"/api/events/{event.pk}")

    assert response.status_code == 409
    assert event.__class__.objects.filter(pk=event.pk).exists()
    assert booking_model.objects.filter(pk=booking.pk, event_id=event.pk).exists()


@pytest.mark.django_db
def test_event_without_booking_history_remains_deletable(api_client_for, event_factory, user_factory):
    event_model = apps.get_model("events", "Event")
    event = event_factory()
    admin = user_factory(is_staff=True)

    response = api_client_for(admin).delete(f"/api/events/{event.pk}")

    assert response.status_code == 204
    assert not event_model.objects.filter(pk=event.pk).exists()
