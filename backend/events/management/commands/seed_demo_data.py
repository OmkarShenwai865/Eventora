import os
import uuid
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model, password_validation
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from bookings.models import Booking
from events.models import Event


DEMO_USERS = (
    ("admin@eventora.demo", "Eventora Admin", "EVENTORA_DEMO_ADMIN_PASSWORD", True),
    (
        "customer1@eventora.demo",
        "Aarav Mehta",
        "EVENTORA_DEMO_CUSTOMER_ONE_PASSWORD",
        False,
    ),
    (
        "customer2@eventora.demo",
        "Anaya Iyer",
        "EVENTORA_DEMO_CUSTOMER_TWO_PASSWORD",
        False,
    ),
)

DEMO_EVENTS = (
    ("EVT-MUM-MUSIC", "Mumbai Indie Nights", "NCPA, Mumbai", "Music", 7, "1200.00", 100),
    (
        "EVT-DEL-THEATRE",
        "Stories on Stage",
        "Kamani Auditorium, New Delhi",
        "Theatre",
        14,
        "850.00",
        45,
    ),
    (
        "EVT-BLR-TECH",
        "Bengaluru Product Forum",
        "Bangalore International Centre, Bengaluru",
        "Technology",
        21,
        "0.00",
        0,
    ),
    (
        "EVT-HYD-COMEDY",
        "Hyderabad Laugh Track",
        "Shilpakala Vedika, Hyderabad",
        "Comedy",
        10,
        "499.00",
        80,
    ),
    (
        "EVT-CHN-FOOD",
        "Chennai Street Food Fair",
        "Island Grounds, Chennai",
        "Food",
        30,
        "199.00",
        240,
    ),
    (
        "EVT-PUN-ARTS",
        "Pune Contemporary Arts Day",
        "Balgandharva Rangmandir, Pune",
        "Culture",
        18,
        "650.00",
        38,
    ),
    (
        "EVT-KOL-BOOKS",
        "Kolkata Readers' Gathering",
        "Biswa Bangla Convention Centre, Kolkata",
        "Culture",
        25,
        "300.00",
        120,
    ),
    (
        "EVT-JAI-CRAFT",
        "Jaipur Handcraft Weekend",
        "Jawahar Kala Kendra, Jaipur",
        "Culture",
        35,
        "350.00",
        30,
    ),
    (
        "EVT-GOA-CULTURE",
        "Panaji Monsoon Arts Evening",
        "Kala Academy, Panaji",
        "Culture",
        45,
        "999.00",
        200,
    ),
    (
        "EVT-AHM-SPORT",
        "Ahmedabad Weekend Football",
        "EKA Arena, Ahmedabad",
        "Sports",
        12,
        "750.00",
        150,
    ),
    (
        "EVT-LKO-FOOD",
        "Lucknow Awadhi Food Walk",
        "Indira Gandhi Pratishthan, Lucknow",
        "Food",
        50,
        "250.00",
        90,
    ),
    (
        "EVT-PUN-ARCHIVE",
        "Pune Archive Film Screening",
        "National Film Archive of India, Pune",
        "Film",
        -2,
        "200.00",
        5,
    ),
)

CONFIRMED_BOOKING_ID = uuid.uuid5(
    uuid.NAMESPACE_URL,
    "https://eventora.demo/seed-booking/confirmed-mumbai-music",
)
CANCELLED_BOOKING_ID = uuid.uuid5(
    uuid.NAMESPACE_URL,
    "https://eventora.demo/seed-booking/cancelled-mumbai-music",
)


class Command(BaseCommand):
    help = "Create or refresh Eventora's repeatable local demonstration data."

    def handle(self, *args, **options):
        with transaction.atomic():
            users = {
                email: self._get_demo_user(email, full_name, password_env, is_staff)
                for email, full_name, password_env, is_staff in DEMO_USERS
            }
            now = timezone.now()
            events = {
                spec[0]: self._get_demo_event(spec, now)
                for spec in DEMO_EVENTS
            }
            self._ensure_sample_bookings(users, events)

        if options.get("verbosity", 1) > 0:
            self.stdout.write(
                self.style.SUCCESS(
                    "Demo data is ready: 3 accounts, 12 events, and 2 sample bookings. "
                    "No passwords were displayed."
                )
            )

    def _get_demo_user(self, email, full_name, password_env, is_staff):
        user_model = get_user_model()
        user = user_model.objects.filter(email__iexact=email).first()
        if user is not None:
            expected_role = user.is_staff is is_staff and user.is_superuser is False
            if not expected_role or not user.is_active:
                raise CommandError(
                    f"Existing demo account {email} has unexpected privileges or is inactive."
                )
            return user

        password = os.environ.get(password_env)
        if not password:
            raise CommandError(
                f"Set {password_env} in backend/.env before creating {email}."
            )

        first_name, _, last_name = full_name.partition(" ")
        candidate = user_model(
            email=email,
            first_name=first_name,
            last_name=last_name,
        )
        try:
            password_validation.validate_password(password, user=candidate)
        except ValidationError as error:
            raise CommandError(
                f"The password in {password_env} does not satisfy Django's validators."
            ) from error

        return user_model.objects.create_user(
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
            is_staff=is_staff,
        )

    def _get_demo_event(self, spec, now):
        code, name, venue, category, day_offset, price, initial_seats = spec
        defaults = {
            "name": name,
            "venue": venue,
            "category": category,
            "starts_at": now + timedelta(days=day_offset),
            "ticket_price": Decimal(price),
            "available_seats": initial_seats,
        }
        event, created = Event.objects.get_or_create(event_code=code, defaults=defaults)
        if not created:
            for field in ("name", "venue", "category", "starts_at", "ticket_price"):
                setattr(event, field, defaults[field])
            event.save(
                update_fields=("name", "venue", "category", "starts_at", "ticket_price", "updated_at")
            )
        return event

    def _ensure_sample_bookings(self, users, events):
        event = events["EVT-MUM-MUSIC"]
        specs = (
            (
                CONFIRMED_BOOKING_ID,
                users["customer1@eventora.demo"],
                2,
                Booking.Status.CONFIRMED,
                None,
            ),
            (
                CANCELLED_BOOKING_ID,
                users["customer2@eventora.demo"],
                1,
                Booking.Status.CANCELLED,
                timezone.now(),
            ),
        )
        for booking_id, user, tickets, status, cancelled_at in specs:
            booking, created = Booking.objects.get_or_create(
                id=booking_id,
                defaults={
                    "user": user,
                    "event": event,
                    "tickets": tickets,
                    "unit_price": event.ticket_price,
                    "total_price": event.ticket_price * Decimal(tickets),
                    "status": status,
                    "cancelled_at": cancelled_at,
                },
            )
            if not created and (booking.user_id != user.pk or booking.event_id != event.pk):
                raise CommandError("A deterministic demo booking ID is already in use.")
            if created and status == Booking.Status.CONFIRMED:
                if event.available_seats < tickets:
                    raise CommandError(
                        "The demo event does not have enough inventory for its sample booking."
                    )
                event.available_seats -= tickets
                event.save(update_fields=("available_seats", "updated_at"))
