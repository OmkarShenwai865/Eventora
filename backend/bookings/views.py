from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import BookingRequestSerializer, BookingResponseSerializer
from .services import create_booking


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
