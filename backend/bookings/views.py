from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Booking
from .serializers import BookingRequestSerializer, BookingResponseSerializer
from .services import cancel_booking, create_booking


class EventBookingView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request, event_id):
        request_serializer = BookingRequestSerializer(data=request.data)
        request_serializer.is_valid(raise_exception=True)
        booking = create_booking(
            event_id=event_id,
            user=request.user,
            tickets=request_serializer.validated_data["tickets"],
        )
        return Response(
            BookingResponseSerializer(booking).data,
            status=status.HTTP_201_CREATED,
        )


class PersonalBookingListView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        bookings = (
            Booking.objects.filter(user=request.user)
            .select_related("event")
            .order_by("-booked_at", "id")
        )
        return Response(BookingResponseSerializer(bookings, many=True).data)


class BookingCancellationView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request, booking_id):
        booking = cancel_booking(booking_id=booking_id, user=request.user)
        return Response(
            BookingResponseSerializer(booking).data,
            status=status.HTTP_200_OK,
        )
