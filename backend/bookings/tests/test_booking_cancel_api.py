from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal
from threading import Barrier

import pytest
from django.db import connection, connections
from django.utils import timezone
from rest_framework.test import APIClient


def cancellation_url(booking_id):
    return f"/api/bookings/{booking_id}/cancel"


@pytest.mark.django_db
def test_owner_can_cancel_and_restore_inventory_once(
    api_client_for,
    booking_factory,
    event_factory,
    user_factory,
):
    user = user_factory()
    event = event_factory(available_seats=8)
    booking = booking_factory(
        event=event,
        user=user,
        tickets=2,
        unit_price="12.50",
        total_price="25.00",
    )
    booked_at = booking.booked_at

    response = api_client_for(user).post(cancellation_url(booking.pk))

    assert response.status_code == 200
    booking.refresh_from_db()
    event.refresh_from_db()
    assert booking.status == "cancelled"
    assert booking.cancelled_at is not None
    assert booking.booked_at == booked_at
    assert booking.unit_price == Decimal("12.50")
    assert booking.total_price == Decimal("25.00")
    assert event.available_seats == 10
    assert response.data["status"] == "cancelled"
    assert response.data["cancelled_at"]
    assert response.data["can_cancel"] is False
    assert response.data["available_seats"] == 10
    assert response.data["unit_price"] == "12.50"
    assert response.data["total_price"] == "25.00"


@pytest.mark.django_db
def test_cancellation_requires_authentication(booking_factory, event_factory):
    event = event_factory(available_seats=8)
    booking = booking_factory(event=event, tickets=2)

    response = APIClient().post(cancellation_url(booking.pk))

    assert response.status_code == 401
    booking.refresh_from_db()
    event.refresh_from_db()
    assert booking.status == "confirmed"
    assert booking.cancelled_at is None
    assert event.available_seats == 8


@pytest.mark.parametrize("requester_kind", ["another-user", "staff"])
@pytest.mark.django_db
def test_only_booking_owner_can_cancel_even_when_requester_is_staff(
    api_client_for,
    booking_factory,
    event_factory,
    user_factory,
    requester_kind,
):
    owner = user_factory(email="cancel-owner@example.com")
    event = event_factory(available_seats=8)
    booking = booking_factory(event=event, user=owner, tickets=2)
    requester = (
        user_factory(email="cancel-staff@example.com", is_staff=True)
        if requester_kind == "staff"
        else user_factory(email="cancel-other@example.com")
    )

    response = api_client_for(requester).post(cancellation_url(booking.pk))

    assert response.status_code == 404
    booking.refresh_from_db()
    event.refresh_from_db()
    assert booking.status == "confirmed"
    assert booking.cancelled_at is None
    assert event.available_seats == 8


@pytest.mark.django_db
def test_unknown_booking_cancellation_returns_not_found(api_client_for, user_factory):
    response = api_client_for(user_factory()).post(
        cancellation_url("00000000-0000-0000-0000-000000000001")
    )

    assert response.status_code == 404


@pytest.mark.django_db
def test_already_cancelled_booking_conflicts_without_restoring_seats_again(
    api_client_for,
    booking_factory,
    event_factory,
    user_factory,
):
    user = user_factory()
    event = event_factory(available_seats=10)
    booking = booking_factory(
        event=event,
        user=user,
        tickets=2,
        status="cancelled",
    )
    original_cancelled_at = booking.cancelled_at

    response = api_client_for(user).post(cancellation_url(booking.pk))

    assert response.status_code == 409
    booking.refresh_from_db()
    event.refresh_from_db()
    assert booking.status == "cancelled"
    assert booking.cancelled_at == original_cancelled_at
    assert event.available_seats == 10


@pytest.mark.parametrize("start_mode", ["past", "exactly-now"])
@pytest.mark.django_db
def test_cancellation_at_or_after_event_start_conflicts_without_changes(
    api_client_for,
    booking_factory,
    event_factory,
    user_factory,
    monkeypatch,
    start_mode,
):
    fixed_now = timezone.now()
    starts_at = fixed_now if start_mode == "exactly-now" else fixed_now - timedelta(seconds=1)
    if start_mode == "exactly-now":
        monkeypatch.setattr(timezone, "now", lambda: fixed_now)
    user = user_factory()
    event = event_factory(available_seats=8, starts_at=starts_at)
    booking = booking_factory(event=event, user=user, tickets=2)

    response = api_client_for(user).post(cancellation_url(booking.pk))

    assert response.status_code == 409
    booking.refresh_from_db()
    event.refresh_from_db()
    assert booking.status == "confirmed"
    assert booking.cancelled_at is None
    assert event.available_seats == 8


@pytest.mark.django_db
def test_cancellation_rejects_inventory_overflow_atomically(
    api_client_for,
    booking_factory,
    event_factory,
    user_factory,
):
    user = user_factory()
    event = event_factory(available_seats=2_147_483_647)
    booking = booking_factory(event=event, user=user, tickets=1)

    response = api_client_for(user).post(cancellation_url(booking.pk))

    assert response.status_code == 409
    booking.refresh_from_db()
    event.refresh_from_db()
    assert booking.status == "confirmed"
    assert booking.cancelled_at is None
    assert event.available_seats == 2_147_483_647


@pytest.mark.django_db
def test_cancellation_rolls_back_booking_and_inventory_when_second_write_fails(
    api_client_for,
    booking_factory,
    event_factory,
    user_factory,
):
    class FailAfterFirstCancellationWrite:
        writes = 0

        def __call__(self, execute, sql, params, many, context):
            normalized = sql.lstrip().upper()
            is_booking_write = 'UPDATE "BOOKINGS_BOOKING"' in normalized
            is_inventory_write = 'UPDATE "EVENTS_EVENT"' in normalized
            if is_booking_write or is_inventory_write:
                self.writes += 1
                if self.writes == 2:
                    raise RuntimeError("injected cancellation transaction failure")
            return execute(sql, params, many, context)

    user = user_factory()
    event = event_factory(available_seats=8)
    booking = booking_factory(event=event, user=user, tickets=2)
    wrapper = FailAfterFirstCancellationWrite()

    with connection.execute_wrapper(wrapper):
        with pytest.raises(RuntimeError, match="injected cancellation transaction failure"):
            api_client_for(user).post(cancellation_url(booking.pk))

    assert wrapper.writes == 2
    booking.refresh_from_db()
    event.refresh_from_db()
    assert booking.status == "confirmed"
    assert booking.cancelled_at is None
    assert event.available_seats == 8


@pytest.mark.django_db(transaction=True)
def test_two_concurrent_cancellations_restore_inventory_exactly_once(
    booking_factory,
    event_factory,
    user_factory,
):
    event = event_factory(available_seats=8)
    owner = user_factory(email="concurrent-cancel-owner@example.com")
    booking = booking_factory(event=event, user=owner, tickets=2)
    barrier = Barrier(2)

    def cancel():
        from django.db import close_old_connections

        close_old_connections()
        try:
            assert connection.vendor == "postgresql"
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_backend_pid()")
                backend_pid = cursor.fetchone()[0]
            barrier.wait(timeout=10)
            client = APIClient()
            client.force_authenticate(user=owner)
            response = client.post(cancellation_url(booking.pk))
            return response.status_code, backend_pid
        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=2) as workers:
        futures = [workers.submit(cancel) for _ in range(2)]
        results = [future.result(timeout=20) for future in futures]

    assert len({backend_pid for _, backend_pid in results}) == 2
    assert sorted(code for code, _ in results) == [200, 409]
    booking.refresh_from_db()
    event.refresh_from_db()
    assert booking.status == "cancelled"
    assert event.available_seats == 10


@pytest.mark.django_db(transaction=True)
def test_concurrent_booking_and_cancellation_preserve_inventory(
    booking_factory,
    event_factory,
    user_factory,
):
    event = event_factory(available_seats=3)
    owner = user_factory(email="mixed-inventory-owner@example.com")
    new_buyer = user_factory(email="mixed-inventory-buyer@example.com")
    existing_booking = booking_factory(event=event, user=owner, tickets=2)
    barrier = Barrier(2)

    def request(method, user, url, payload=None):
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
            if method == "cancel":
                response = client.post(url)
            else:
                response = client.post(url, payload, format="json")
            return response.status_code, backend_pid
        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=2) as workers:
        cancel = workers.submit(
            request,
            "cancel",
            owner,
            cancellation_url(existing_booking.pk),
        )
        book = workers.submit(
            request,
            "book",
            new_buyer,
            f"/api/events/{event.pk}/book",
            {"tickets": 3},
        )
        results = [cancel.result(timeout=20), book.result(timeout=20)]

    assert len({backend_pid for _, backend_pid in results}) == 2
    assert sorted(code for code, _ in results) == [200, 201]
    booking_model = existing_booking.__class__
    existing_booking.refresh_from_db()
    event.refresh_from_db()
    new_booking = booking_model.objects.get(event=event, user=new_buyer)
    assert existing_booking.status == "cancelled"
    assert new_booking.tickets == 3
    assert event.available_seats == 2
