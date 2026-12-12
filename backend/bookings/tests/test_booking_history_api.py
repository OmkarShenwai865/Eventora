from datetime import timedelta
from decimal import Decimal

import pytest
from django.apps import apps
from django.utils import timezone

HISTORY_URL = "/api/bookings/me"


@pytest.mark.django_db
def test_booking_history_requires_authentication(api_client_for):
    response = api_client_for().get(HISTORY_URL)

    assert response.status_code == 401


@pytest.mark.django_db
def test_user_gets_only_their_confirmed_and_cancelled_bookings_in_stable_order(
    api_client_for,
    booking_factory,
    user_factory,
):
    booking_model = apps.get_model("bookings", "Booking")
    user = user_factory()
    other_user = user_factory(email="history-other@example.com")
    older = booking_factory(user=user, tickets=1)
    same_time_first = booking_factory(user=user, tickets=2, status="cancelled")
    same_time_second = booking_factory(user=user, tickets=3)
    other = booking_factory(user=other_user)
    shared_time = timezone.now() - timedelta(hours=1)
    booking_model.objects.filter(pk__in=[same_time_first.pk, same_time_second.pk]).update(
        booked_at=shared_time
    )
    booking_model.objects.filter(pk=older.pk).update(
        booked_at=shared_time - timedelta(hours=1)
    )

    response = api_client_for(user).get(HISTORY_URL)

    assert response.status_code == 200
    assert isinstance(response.data, list)
    assert [item["id"] for item in response.data] == [
        str(min(same_time_first.pk, same_time_second.pk)),
        str(max(same_time_first.pk, same_time_second.pk)),
        str(older.pk),
    ]
    history_by_id = {item["id"]: item for item in response.data}
    cancelled_item = history_by_id[str(same_time_first.pk)]
    assert {item["status"] for item in response.data} == {"confirmed", "cancelled"}
    assert cancelled_item["event_id"] == str(same_time_first.event_id)
    assert cancelled_item["event_name"]
    assert cancelled_item["event_starts_at"]
    assert cancelled_item["unit_price"] == "25.00"
    assert cancelled_item["total_price"] == "50.00"
    assert cancelled_item["booked_at"]
    assert cancelled_item["cancelled_at"]
    assert cancelled_item["can_cancel"] is False
    assert "user" not in cancelled_item
    assert all(item["id"] != str(other.pk) for item in response.data)
    assert len(response.data) == 3


@pytest.mark.django_db
def test_staff_booking_history_is_still_scoped_to_staff_user(
    api_client_for,
    booking_factory,
    user_factory,
):
    staff = user_factory(email="history-staff@example.com", is_staff=True)
    owner = user_factory(email="history-owner@example.com")
    own_booking = booking_factory(user=staff)
    booking_factory(user=owner)

    response = api_client_for(staff).get(HISTORY_URL)

    assert response.status_code == 200
    assert [item["id"] for item in response.data] == [str(own_booking.pk)]


@pytest.mark.django_db
def test_user_with_no_bookings_gets_an_empty_array(api_client_for, user_factory):
    response = api_client_for(user_factory()).get(HISTORY_URL)

    assert response.status_code == 200
    assert response.data == []
