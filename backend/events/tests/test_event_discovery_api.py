from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone

EVENTS_URL = "/api/events"
SEARCH_URL = "/api/events/search"
User = get_user_model()


def regular_user():
    return User.objects.create_user(
        "reader@example.com",
        password="correct-horse-battery-staple",
    )


def staff_user():
    return User.objects.create_user(
        "staff@example.com",
        password="correct-horse-battery-staple",
        is_staff=True,
    )


@pytest.mark.django_db
def test_event_list_requires_authentication(api_client_for):
    response = api_client_for().get(EVENTS_URL)

    assert response.status_code == 401


@pytest.mark.parametrize("user_kind", ["regular", "staff"])
@pytest.mark.django_db
def test_authenticated_regular_and_staff_users_can_list_events(
    api_client_for,
    event_model,
    user_kind,
):
    user = regular_user() if user_kind == "regular" else staff_user()

    response = api_client_for(user).get(EVENTS_URL)

    assert response.status_code == 200
    assert isinstance(response.data, list)
    assert response.data == []


@pytest.mark.django_db
def test_listing_excludes_past_and_already_started_events(
    api_client_for,
    event_factory,
    event_payload_factory,
):
    now = timezone.now()
    event_factory(event_code="EVT-PAST", starts_at=now - timedelta(days=1))
    event_factory(event_code="EVT-STARTED", starts_at=now - timedelta(seconds=1))
    upcoming = event_factory(event_code="EVT-FUTURE", starts_at=now + timedelta(days=1))

    response = api_client_for(regular_user()).get(EVENTS_URL)

    assert response.status_code == 200
    assert [item["id"] for item in response.data] == [str(upcoming.pk)]


@pytest.mark.django_db
def test_sold_out_events_remain_visible_and_results_have_deterministic_order(
    api_client_for,
    event_factory,
):
    shared_start = timezone.now() + timedelta(days=2)
    second = event_factory(
        event_code="EVT-B",
        name="Second Event",
        starts_at=shared_start,
        available_seats=10,
    )
    sold_out = event_factory(
        event_code="EVT-A",
        name="Sold Out Event",
        starts_at=shared_start,
        available_seats=0,
    )

    response = api_client_for(regular_user()).get(EVENTS_URL)

    assert response.status_code == 200
    assert [item["id"] for item in response.data] == [str(sold_out.pk), str(second.pk)]
    assert response.data[0]["available_seats"] == 0
    assert set(response.data[0]) == {
        "id",
        "event_code",
        "name",
        "venue",
        "category",
        "starts_at",
        "ticket_price",
        "available_seats",
        "created_at",
        "updated_at",
    }


@pytest.mark.django_db
def test_event_search_requires_authentication(api_client_for):
    response = api_client_for().get(SEARCH_URL)

    assert response.status_code == 401


@pytest.mark.django_db
def test_name_venue_and_category_filters_use_documented_case_insensitive_matching(
    api_client_for,
    event_factory,
):
    match = event_factory(
        event_code="EVT-MATCH",
        name="Summer Jazz Festival",
        venue="Harbor Hall",
        category="Music",
    )
    other_match = event_factory(
        event_code="EVT-CATEGORY",
        name="Summer Jazz Festival",
        venue="Harbor Hall",
        category="Comedy",
    )

    client = api_client_for(regular_user())
    name_response = client.get(SEARCH_URL, {"name": "jAzZ"})
    venue_response = client.get(SEARCH_URL, {"venue": "hArBoR"})
    category_response = client.get(SEARCH_URL, {"category": "mUsIc"})

    assert name_response.status_code == venue_response.status_code == 200
    assert category_response.status_code == 200
    expected_ids = {str(match.pk), str(other_match.pk)}
    assert {item["id"] for item in name_response.data} == expected_ids
    assert {item["id"] for item in venue_response.data} == expected_ids
    assert [item["id"] for item in category_response.data] == [str(match.pk)]


@pytest.mark.django_db
def test_date_search_includes_both_timezone_aware_boundaries(
    api_client_for,
    event_factory,
):
    start = timezone.now() + timedelta(days=3)
    end = start + timedelta(days=1)
    lower = event_factory(event_code="EVT-LOWER", starts_at=start)
    upper = event_factory(event_code="EVT-UPPER", starts_at=end)
    event_factory(event_code="EVT-OUTSIDE", starts_at=end + timedelta(seconds=1))

    response = api_client_for(regular_user()).get(
        SEARCH_URL,
        {"date_from": start.isoformat(), "date_to": end.isoformat()},
    )

    assert response.status_code == 200
    assert {item["id"] for item in response.data} == {str(lower.pk), str(upper.pk)}


@pytest.mark.django_db
def test_price_search_includes_both_decimal_boundaries(api_client_for, event_factory):
    lower = event_factory(event_code="EVT-LOWER", ticket_price=Decimal("10.00"))
    upper = event_factory(event_code="EVT-UPPER", ticket_price=Decimal("20.00"))
    event_factory(event_code="EVT-OUTSIDE", ticket_price=Decimal("20.01"))

    response = api_client_for(regular_user()).get(
        SEARCH_URL,
        {"min_price": "10.00", "max_price": "20.00"},
    )

    assert response.status_code == 200
    assert {item["id"] for item in response.data} == {str(lower.pk), str(upper.pk)}


@pytest.mark.django_db
def test_combined_search_filters_are_applied_with_and_semantics(
    api_client_for,
    event_factory,
):
    match = event_factory(
        event_code="EVT-MATCH",
        name="Jazz Evening",
        venue="North Hall",
        category="Music",
        ticket_price=Decimal("15.00"),
    )
    event_factory(
        event_code="EVT-WRONG-PRICE",
        name="Jazz Evening",
        venue="North Hall",
        category="Music",
        ticket_price=Decimal("50.00"),
    )

    response = api_client_for(regular_user()).get(
        SEARCH_URL,
        {"name": "jazz", "venue": "hall", "category": "music", "max_price": "20"},
    )

    assert response.status_code == 200
    assert [item["id"] for item in response.data] == [str(match.pk)]


@pytest.mark.parametrize(
    ("parameter", "value"),
    [
        ("date_from", "not-a-date"),
        ("date_to", "2026-06-01T10:00:00"),
        ("min_price", "not-a-price"),
        ("max_price", "NaN"),
    ],
    ids=["invalid-date-from", "naive-date-to", "invalid-min-price", "invalid-max-price"],
)
@pytest.mark.django_db
def test_search_rejects_invalid_date_and_price_formats(
    api_client_for,
    parameter,
    value,
):
    response = api_client_for(regular_user()).get(SEARCH_URL, {parameter: value})

    assert response.status_code == 400


@pytest.mark.parametrize(
    "query",
    [
        {"date_from": "2026-06-02T00:00:00Z", "date_to": "2026-06-01T00:00:00Z"},
        {"min_price": "20.00", "max_price": "10.00"},
    ],
    ids=["inverted-date-range", "inverted-price-range"],
)
@pytest.mark.django_db
def test_search_rejects_inverted_ranges(api_client_for, query):
    response = api_client_for(regular_user()).get(SEARCH_URL, query)

    assert response.status_code == 400


@pytest.mark.django_db
def test_search_returns_empty_collection_when_no_events_match(api_client_for, event_model):
    response = api_client_for(regular_user()).get(SEARCH_URL, {"name": "no such event"})

    assert response.status_code == 200
    assert response.data == []


@pytest.mark.django_db
def test_search_excludes_events_that_have_already_started(api_client_for, event_factory):
    event_factory(
        event_code="EVT-PAST",
        name="Past Jazz Show",
        starts_at=timezone.now() - timedelta(seconds=1),
    )

    response = api_client_for(regular_user()).get(SEARCH_URL, {"name": "jazz"})

    assert response.status_code == 200
    assert response.data == []
