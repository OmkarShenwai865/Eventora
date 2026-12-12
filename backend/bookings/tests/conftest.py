from datetime import timedelta

import pytest
from django.apps import apps
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APIClient


@pytest.fixture
def event_factory():
    event_model = apps.get_model("events", "Event")

    def create_event(**overrides):
        fields = {
            "event_code": "EVT-BOOKING",
            "name": "Booking Test Event",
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
def user_factory():
    user_model = get_user_model()

    def create_user(email="booking-user@example.com", **overrides):
        fields = {"password": "correct-horse-battery-staple"}
        fields.update(overrides)
        return user_model.objects.create_user(email, **fields)

    return create_user


@pytest.fixture
def api_client_for():
    def create_client(user=None):
        client = APIClient()
        if user is not None:
            client.force_authenticate(user=user)
        return client

    return create_client
