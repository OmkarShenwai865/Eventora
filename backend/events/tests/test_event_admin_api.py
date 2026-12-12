from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model

CREATE_URL = "/api/events"
User = get_user_model()


def staff_user():
    return User.objects.create_user(
        "staff@example.com",
        password="correct-horse-battery-staple",
        is_staff=True,
    )


def regular_user():
    return User.objects.create_user(
        "reader@example.com",
        password="correct-horse-battery-staple",
    )


@pytest.mark.django_db
def test_staff_can_create_event_and_event_code_is_normalized(
    api_client_for,
    event_model,
    event_payload_factory,
):
    client = api_client_for(staff_user())
    response = client.post(
        CREATE_URL,
        event_payload_factory(event_code="  evt-2026-001 "),
        format="json",
    )

    assert response.status_code == 201
    event = event_model.objects.get(event_code="EVT-2026-001")
    assert response.data["id"] == str(event.pk)
    assert response.data["event_code"] == "EVT-2026-001"
    assert response.data["ticket_price"] == "25.00"
    assert response.data["available_seats"] == 10


@pytest.mark.django_db
def test_anonymous_user_cannot_create_event(api_client_for, event_payload_factory):
    response = api_client_for().post(
        CREATE_URL,
        event_payload_factory(),
        format="json",
    )

    assert response.status_code == 401


@pytest.mark.django_db
def test_authenticated_regular_user_cannot_create_event(
    api_client_for,
    event_payload_factory,
):
    response = api_client_for(regular_user()).post(
        CREATE_URL,
        event_payload_factory(),
        format="json",
    )

    assert response.status_code == 403


@pytest.mark.parametrize("duplicate_code", ["EVT-BASE", "evt-base"])
@pytest.mark.django_db
def test_duplicate_event_code_is_rejected_without_creating_event(
    api_client_for,
    event_factory,
    event_model,
    event_payload_factory,
    duplicate_code,
):
    event_factory(event_code="EVT-BASE")
    before = event_model.objects.count()
    response = api_client_for(staff_user()).post(
        CREATE_URL,
        event_payload_factory(event_code=duplicate_code),
        format="json",
    )

    assert response.status_code == 400
    assert event_model.objects.count() == before


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("event_code", None),
        ("event_code", " "),
        ("name", None),
        ("name", " "),
        ("venue", None),
        ("venue", " "),
        ("category", None),
        ("category", " "),
    ],
    ids=[
        "missing-event-code",
        "blank-event-code",
        "missing-name",
        "blank-name",
        "missing-venue",
        "blank-venue",
        "missing-category",
        "blank-category",
    ],
)
@pytest.mark.django_db
def test_required_event_text_fields_are_rejected_without_persistence(
    api_client_for,
    event_model,
    event_payload_factory,
    field,
    value,
):
    payload = event_payload_factory()
    if value is None:
        payload.pop(field)
    else:
        payload[field] = value
    before = event_model.objects.count()

    response = api_client_for(staff_user()).post(CREATE_URL, payload, format="json")

    assert response.status_code == 400
    assert event_model.objects.count() == before


@pytest.mark.parametrize("ticket_price", ["-0.01", "not-a-price"])
@pytest.mark.django_db
def test_invalid_ticket_price_is_rejected_without_persistence(
    api_client_for,
    event_model,
    event_payload_factory,
    ticket_price,
):
    before = event_model.objects.count()
    response = api_client_for(staff_user()).post(
        CREATE_URL,
        event_payload_factory(ticket_price=ticket_price),
        format="json",
    )

    assert response.status_code == 400
    assert event_model.objects.count() == before


@pytest.mark.parametrize(
    "available_seats",
    [-1, 1.5, True, "1.5"],
    ids=["negative", "fractional", "boolean", "fractional-string"],
)
@pytest.mark.django_db
def test_invalid_available_seats_are_rejected_without_persistence(
    api_client_for,
    event_model,
    event_payload_factory,
    available_seats,
):
    before = event_model.objects.count()
    response = api_client_for(staff_user()).post(
        CREATE_URL,
        event_payload_factory(available_seats=available_seats),
        format="json",
    )

    assert response.status_code == 400
    assert event_model.objects.count() == before


@pytest.mark.django_db
def test_zero_ticket_price_and_zero_seats_are_accepted(
    api_client_for,
    event_model,
    event_payload_factory,
):
    response = api_client_for(staff_user()).post(
        CREATE_URL,
        event_payload_factory(ticket_price="0.00", available_seats=0),
        format="json",
    )

    assert response.status_code == 201
    event = event_model.objects.get(pk=response.data["id"])
    assert event.ticket_price == Decimal("0.00")
    assert event.available_seats == 0


@pytest.mark.django_db
def test_invalid_event_timestamp_is_rejected_without_persistence(
    api_client_for,
    event_model,
    event_payload_factory,
):
    before = event_model.objects.count()
    response = api_client_for(staff_user()).post(
        CREATE_URL,
        event_payload_factory(starts_at="not-a-timestamp"),
        format="json",
    )

    assert response.status_code == 400
    assert event_model.objects.count() == before


@pytest.mark.django_db
def test_staff_can_update_event_and_retain_its_own_normalized_code(
    api_client_for,
    event_factory,
    event_payload_factory,
):
    event = event_factory(event_code="EVT-BASE")
    payload = event_payload_factory(event_code=" evt-base ", name="Revised Event")

    response = api_client_for(staff_user()).put(
        f"{CREATE_URL}/{event.pk}",
        payload,
        format="json",
    )

    assert response.status_code == 200
    event.refresh_from_db()
    assert event.event_code == "EVT-BASE"
    assert event.name == "Revised Event"


@pytest.mark.parametrize("user_kind", ["anonymous", "regular"])
@pytest.mark.django_db
def test_non_staff_cannot_update_event(
    api_client_for,
    event_factory,
    event_payload_factory,
    user_kind,
):
    event = event_factory()
    user = None if user_kind == "anonymous" else regular_user()

    response = api_client_for(user).put(
        f"{CREATE_URL}/{event.pk}",
        event_payload_factory(name="Unauthorized Change"),
        format="json",
    )

    assert response.status_code == (401 if user is None else 403)


@pytest.mark.django_db
def test_update_rejects_an_event_code_owned_by_another_event(
    api_client_for,
    event_factory,
    event_payload_factory,
):
    event = event_factory(event_code="EVT-ONE")
    event_factory(event_code="EVT-TWO", name="Second Event")

    response = api_client_for(staff_user()).put(
        f"{CREATE_URL}/{event.pk}",
        event_payload_factory(event_code="evt-two"),
        format="json",
    )

    assert response.status_code == 400


@pytest.mark.django_db
def test_invalid_update_does_not_partially_modify_event(
    api_client_for,
    event_factory,
    event_payload_factory,
):
    event = event_factory(name="Original Event")
    payload = event_payload_factory(name="Should Not Persist", ticket_price="-1.00")

    response = api_client_for(staff_user()).put(
        f"{CREATE_URL}/{event.pk}",
        payload,
        format="json",
    )

    assert response.status_code == 400
    event.refresh_from_db()
    assert event.name == "Original Event"


@pytest.mark.django_db
def test_update_of_unknown_event_returns_not_found(api_client_for, event_payload_factory):
    response = api_client_for(staff_user()).put(
        f"{CREATE_URL}/00000000-0000-0000-0000-000000000001",
        event_payload_factory(),
        format="json",
    )

    assert response.status_code == 404


@pytest.mark.parametrize("user_kind", ["anonymous", "regular"])
@pytest.mark.django_db
def test_non_staff_cannot_delete_event(api_client_for, event_factory, user_kind):
    event = event_factory()
    user = None if user_kind == "anonymous" else regular_user()

    response = api_client_for(user).delete(f"{CREATE_URL}/{event.pk}")

    assert response.status_code == (401 if user is None else 403)


@pytest.mark.django_db
def test_staff_can_delete_event_and_it_is_removed(api_client_for, event_factory, event_model):
    event = event_factory()
    event_id = event.pk

    response = api_client_for(staff_user()).delete(f"{CREATE_URL}/{event_id}")

    assert response.status_code == 204
    assert not event_model.objects.filter(pk=event_id).exists()


@pytest.mark.django_db
def test_delete_of_unknown_event_returns_not_found(api_client_for):
    response = api_client_for(staff_user()).delete(
        f"{CREATE_URL}/00000000-0000-0000-0000-000000000001"
    )

    assert response.status_code == 404
