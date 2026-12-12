from datetime import timedelta

import pytest
from django.apps import apps
from django.utils import timezone
from rest_framework.test import APIClient


@pytest.fixture
def event_model():
    try:
        return apps.get_model("events", "Event")
    except LookupError as error:
        pytest.fail(
            "events.Event is not registered in Django's application registry; "
            "the Event model is expected to be missing during Phase 2 RED.",
            pytrace=False,
        )


@pytest.fixture
def event_factory(event_model):
    def create_event(**overrides):
        fields = {
            "event_code": "EVT-BASE",
            "name": "Eventora Test Event",
            "venue": "Central Hall",
            "category": "Music",
            "starts_at": timezone.now() + timedelta(days=1),
            "ticket_price": "25.00",
            "available_seats": 10,
        }
        fields.update(overrides)
        return event_model.objects.create(**fields)

    return create_event


@pytest.fixture
def event_payload_factory():
    def build_payload(**overrides):
        payload = {
            "event_code": "EVT-BASE",
            "name": "Eventora Test Event",
            "venue": "Central Hall",
            "category": "Music",
            "starts_at": (timezone.now() + timedelta(days=1)).isoformat(),
            "ticket_price": "25.00",
            "available_seats": 10,
        }
        payload.update(overrides)
        return payload

    return build_payload


@pytest.fixture
def api_client_for():
    def create_client(user=None):
        client = APIClient()
        if user is not None:
            client.force_authenticate(user=user)
        return client

    return create_client
