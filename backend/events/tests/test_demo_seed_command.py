import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError
from django.utils import timezone

from bookings.models import Booking
from events.models import Event


PASSWORD_ENV = {
    "EVENTORA_DEMO_ADMIN_PASSWORD": "Quartz!River-Saffron-2026",
    "EVENTORA_DEMO_CUSTOMER_ONE_PASSWORD": "Meadow!Lantern-Copper-2026",
    "EVENTORA_DEMO_CUSTOMER_TWO_PASSWORD": "Harbor!Cedar-Paper-2026",
}


@pytest.mark.django_db
def test_seed_command_is_repeatable_and_does_not_reset_existing_inventory_or_passwords(
    monkeypatch,
):
    for key, value in PASSWORD_ENV.items():
        monkeypatch.setenv(key, value)

    call_command("seed_demo_data", verbosity=0)

    user_model = get_user_model()
    admin = user_model.objects.get(email="admin@eventora.demo")
    customer_one = user_model.objects.get(email="customer1@eventora.demo")
    customer_two = user_model.objects.get(email="customer2@eventora.demo")
    assert admin.is_staff is True and admin.is_superuser is False
    assert customer_one.is_staff is False and customer_two.is_staff is False
    assert admin.check_password(PASSWORD_ENV["EVENTORA_DEMO_ADMIN_PASSWORD"])

    event = Event.objects.get(event_code="EVT-MUM-MUSIC")
    sold_out = Event.objects.get(event_code="EVT-BLR-TECH")
    past_event = Event.objects.get(event_code="EVT-PUN-ARCHIVE")
    assert Event.objects.count() == 12
    assert event.available_seats == 98
    assert sold_out.available_seats == 0
    assert past_event.starts_at < timezone.now()
    assert Event.objects.get(event_code="EVT-DEL-THEATRE").starts_at > timezone.now()
    assert Booking.objects.count() == 2
    assert Booking.objects.filter(status=Booking.Status.CONFIRMED).count() == 1
    assert Booking.objects.filter(status=Booking.Status.CANCELLED).count() == 1

    event.available_seats = 37
    event.save(update_fields=("available_seats", "updated_at"))
    monkeypatch.setenv("EVENTORA_DEMO_ADMIN_PASSWORD", "Changed!But-Should-Not-Reset-2026")

    call_command("seed_demo_data", verbosity=0)

    event.refresh_from_db()
    admin.refresh_from_db()
    assert Event.objects.count() == 12
    assert Booking.objects.count() == 2
    assert event.available_seats == 37
    assert admin.check_password(PASSWORD_ENV["EVENTORA_DEMO_ADMIN_PASSWORD"])


@pytest.mark.django_db
def test_seed_command_requires_passwords_for_new_accounts_without_partial_data(monkeypatch):
    for key in PASSWORD_ENV:
        monkeypatch.delenv(key, raising=False)

    with pytest.raises(CommandError, match="EVENTORA_DEMO_ADMIN_PASSWORD"):
        call_command("seed_demo_data", verbosity=0)

    assert get_user_model().objects.count() == 0
    assert Event.objects.count() == 0
    assert Booking.objects.count() == 0
