import re
from decimal import Decimal

from django.utils import timezone
from rest_framework import serializers

from .models import Event


class OffsetAwareDateTimeField(serializers.DateTimeField):
    offset_suffix = re.compile(r"(?:Z|[+-]\d{2}:\d{2})$", re.IGNORECASE)

    def to_internal_value(self, value):
        if not isinstance(value, str) or not self.offset_suffix.search(value.strip()):
            raise serializers.ValidationError(
                "Use an ISO-8601 timestamp with an explicit UTC offset."
            )
        return super().to_internal_value(value)


class StrictIntegerField(serializers.IntegerField):
    integer_string = re.compile(r"^-?\d+$")

    def to_internal_value(self, value):
        if isinstance(value, bool) or isinstance(value, float):
            self.fail("invalid")
        if isinstance(value, str) and not self.integer_string.fullmatch(value.strip()):
            self.fail("invalid")
        if not isinstance(value, (str, int)):
            self.fail("invalid")
        return super().to_internal_value(value)


class EventSerializer(serializers.ModelSerializer):
    starts_at = OffsetAwareDateTimeField()
    ticket_price = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        min_value=Decimal("0"),
    )
    available_seats = StrictIntegerField(min_value=0)

    class Meta:
        model = Event
        fields = (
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
        )
        read_only_fields = ("id", "created_at", "updated_at")

    def validate_event_code(self, value):
        value = Event.normalize_event_code(value)
        events = Event.objects.filter(event_code__iexact=value)
        if self.instance is not None:
            events = events.exclude(pk=self.instance.pk)
        if events.exists():
            raise serializers.ValidationError("An event with this code already exists.")
        return value


class AddSeatsRequestSerializer(serializers.Serializer):
    seats = StrictIntegerField(min_value=1, max_value=2_147_483_647)


class EventSearchSerializer(serializers.Serializer):
    name = serializers.CharField(required=False, allow_blank=True, trim_whitespace=True)
    venue = serializers.CharField(required=False, allow_blank=True, trim_whitespace=True)
    category = serializers.CharField(
        required=False,
        allow_blank=True,
        trim_whitespace=True,
    )
    date_from = OffsetAwareDateTimeField(required=False)
    date_to = OffsetAwareDateTimeField(required=False)
    min_price = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        min_value=Decimal("0"),
        required=False,
    )
    max_price = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        min_value=Decimal("0"),
        required=False,
    )

    def validate(self, attrs):
        date_from = attrs.get("date_from")
        date_to = attrs.get("date_to")
        if date_from is not None and date_to is not None and date_from > date_to:
            raise serializers.ValidationError(
                {"date_to": ["Must be greater than or equal to date_from."]}
            )

        min_price = attrs.get("min_price")
        max_price = attrs.get("max_price")
        if min_price is not None and max_price is not None and min_price > max_price:
            raise serializers.ValidationError(
                {"max_price": ["Must be greater than or equal to min_price."]}
            )
        return attrs


def upcoming_events():
    return Event.objects.filter(starts_at__gt=timezone.now()).order_by(
        "starts_at", "event_code"
    )


def search_events(filters):
    events = upcoming_events()
    if filters.get("name"):
        events = events.filter(name__icontains=filters["name"])
    if filters.get("venue"):
        events = events.filter(venue__icontains=filters["venue"])
    if filters.get("category"):
        events = events.filter(category__iexact=filters["category"])
    if filters.get("date_from") is not None:
        events = events.filter(starts_at__gte=filters["date_from"])
    if filters.get("date_to") is not None:
        events = events.filter(starts_at__lte=filters["date_to"])
    if filters.get("min_price") is not None:
        events = events.filter(ticket_price__gte=filters["min_price"])
    if filters.get("max_price") is not None:
        events = events.filter(ticket_price__lte=filters["max_price"])
    return events
