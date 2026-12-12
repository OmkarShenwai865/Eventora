from collections.abc import Mapping

from django.utils import timezone
from rest_framework import serializers

from events.serializers import StrictIntegerField

from .models import Booking


class BookingRequestSerializer(serializers.Serializer):
    tickets = StrictIntegerField(min_value=1, max_value=2_147_483_647)

    def to_internal_value(self, data):
        if isinstance(data, Mapping):
            unexpected_fields = set(data) - set(self.fields)
            if unexpected_fields:
                raise serializers.ValidationError(
                    {
                        field: ["This field is controlled by the server."]
                        for field in sorted(unexpected_fields)
                    }
                )
        return super().to_internal_value(data)


class BookingResponseSerializer(serializers.ModelSerializer):
    event_id = serializers.UUIDField(read_only=True)
    event_name = serializers.CharField(source="event.name", read_only=True)
    event_starts_at = serializers.DateTimeField(source="event.starts_at", read_only=True)
    can_cancel = serializers.SerializerMethodField()
    available_seats = serializers.IntegerField(source="event.available_seats", read_only=True)

    class Meta:
        model = Booking
        fields = (
            "id",
            "event_id",
            "event_name",
            "event_starts_at",
            "tickets",
            "unit_price",
            "total_price",
            "booked_at",
            "status",
            "cancelled_at",
            "can_cancel",
            "available_seats",
        )
        read_only_fields = fields

    def get_can_cancel(self, booking):
        return (
            booking.status == Booking.Status.CONFIRMED
            and timezone.now() < booking.event.starts_at
        )
