from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier
from uuid import uuid4

import pytest
from django.contrib.auth import get_user_model
from django.db import connection, connections
from django.utils import timezone
from rest_framework.test import APIClient

from events.models import Event


def create_event(**overrides):
    values = {
        "event_code": f"SEAT-{uuid4().hex[:10].upper()}",
        "name": "Seat Addition Test",
        "venue": "Central Hall",
        "category": "Music",
        "starts_at": timezone.now() + timedelta(days=1),
        "ticket_price": "25.00",
        "available_seats": 10,
    }
    values.update(overrides)
    return Event.objects.create(**values)


def create_user(email, *, is_staff=False):
    return get_user_model().objects.create_user(
        email=email,
        password="correct-horse-battery-staple",
        is_staff=is_staff,
    )


def add_seats_url(event_id):
    return f"/api/events/{event_id}/add-seats"


@pytest.mark.django_db
def test_staff_can_add_seats_and_receives_updated_event():
    event = create_event(available_seats=12)
    client = APIClient()
    client.force_authenticate(create_user("seat-admin@example.com", is_staff=True))

    response = client.post(add_seats_url(event.pk), {"seats": 5}, format="json")

    assert response.status_code == 200
    event.refresh_from_db()
    assert event.available_seats == 17
    assert response.data["id"] == str(event.pk)
    assert response.data["available_seats"] == 17
    assert response.data["event_code"] == event.event_code


@pytest.mark.django_db
def test_staff_can_reopen_sold_out_event_and_add_seats_repeatedly():
    event = create_event(available_seats=0)
    client = APIClient()
    client.force_authenticate(create_user("seat-repeat-admin@example.com", is_staff=True))

    first = client.post(add_seats_url(event.pk), {"seats": 3}, format="json")
    second = client.post(add_seats_url(event.pk), {"seats": 4}, format="json")

    assert first.status_code == second.status_code == 200
    event.refresh_from_db()
    assert event.available_seats == 7


@pytest.mark.parametrize("role,expected", [("anonymous", 401), ("regular", 403)])
@pytest.mark.django_db
def test_add_seats_requires_staff_role(role, expected):
    event = create_event()
    client = APIClient()
    if role == "regular":
        client.force_authenticate(create_user("seat-user@example.com"))

    response = client.post(add_seats_url(event.pk), {"seats": 5}, format="json")

    assert response.status_code == expected
    event.refresh_from_db()
    assert event.available_seats == 10


@pytest.mark.django_db
def test_add_seats_unknown_event_returns_404():
    client = APIClient()
    client.force_authenticate(create_user("seat-missing-admin@example.com", is_staff=True))

    response = client.post(
        add_seats_url("00000000-0000-0000-0000-000000000001"),
        {"seats": 5},
        format="json",
    )

    assert response.status_code == 404


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"seats": None},
        {"seats": 0},
        {"seats": -1},
        {"seats": 1.5},
        {"seats": True},
        {"seats": "five"},
        {"seats": 2_147_483_648},
    ],
    ids=["missing", "null", "zero", "negative", "fraction", "boolean", "malformed", "too-large"],
)
@pytest.mark.django_db
def test_invalid_seat_additions_return_400_without_changing_inventory(payload):
    event = create_event(available_seats=10)
    client = APIClient()
    client.force_authenticate(create_user("seat-invalid-admin@example.com", is_staff=True))

    response = client.post(add_seats_url(event.pk), payload, format="json")

    assert response.status_code == 400
    event.refresh_from_db()
    assert event.available_seats == 10


@pytest.mark.django_db
def test_digit_only_string_is_accepted_for_seat_addition():
    event = create_event(available_seats=10)
    client = APIClient()
    client.force_authenticate(create_user("seat-string-admin@example.com", is_staff=True))

    response = client.post(add_seats_url(event.pk), {"seats": "5"}, format="json")

    assert response.status_code == 200
    event.refresh_from_db()
    assert event.available_seats == 15


@pytest.mark.django_db
def test_addition_that_overflows_available_seats_conflicts_without_changes():
    event = create_event(available_seats=2_147_483_647)
    client = APIClient()
    client.force_authenticate(create_user("seat-overflow-admin@example.com", is_staff=True))

    response = client.post(add_seats_url(event.pk), {"seats": 1}, format="json")

    assert response.status_code == 409
    event.refresh_from_db()
    assert event.available_seats == 2_147_483_647


@pytest.mark.django_db
def test_seat_addition_does_not_change_historical_booking_snapshots():
    from bookings.models import Booking

    event = create_event(available_seats=10)
    user = create_user("seat-history-user@example.com")
    booking = Booking.objects.create(
        user=user,
        event=event,
        tickets=2,
        unit_price="25.00",
        total_price="50.00",
    )
    booking.refresh_from_db()
    original = (booking.tickets, booking.unit_price, booking.total_price, booking.booked_at)
    client = APIClient()
    client.force_authenticate(create_user("seat-history-admin@example.com", is_staff=True))

    response = client.post(add_seats_url(event.pk), {"seats": 5}, format="json")

    assert response.status_code == 200
    booking.refresh_from_db()
    assert (booking.tickets, booking.unit_price, booking.total_price, booking.booked_at) == original


@pytest.mark.django_db(transaction=True)
def test_concurrent_seat_additions_do_not_lose_inventory_updates():
    event = create_event(available_seats=10)
    admin = create_user("seat-concurrent-admin@example.com", is_staff=True)
    barrier = Barrier(2)

    def add(quantity):
        from django.db import close_old_connections

        close_old_connections()
        try:
            assert connection.vendor == "postgresql"
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_backend_pid()")
                backend_pid = cursor.fetchone()[0]
            barrier.wait(timeout=10)
            client = APIClient()
            client.force_authenticate(user=admin)
            response = client.post(add_seats_url(event.pk), {"seats": quantity}, format="json")
            return response.status_code, backend_pid
        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=2) as workers:
        futures = [workers.submit(add, 7), workers.submit(add, 8)]
        results = [future.result(timeout=20) for future in futures]

    assert len({backend_pid for _, backend_pid in results}) == 2
    assert [code for code, _ in results] == [200, 200]
    event.refresh_from_db()
    assert event.available_seats == 25
