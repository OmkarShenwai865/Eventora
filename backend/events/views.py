from rest_framework import status
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import (
    AddSeatsRequestSerializer,
    EventSearchSerializer,
    EventSerializer,
    search_events,
    upcoming_events,
)
from .services import add_event_seats, create_event, delete_event, update_event


class EventCollectionView(APIView):
    permission_classes = (IsAuthenticated,)

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdminUser()]
        return super().get_permissions()

    def get(self, request):
        return Response(EventSerializer(upcoming_events(), many=True).data)

    def post(self, request):
        serializer = EventSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        event = create_event(serializer)
        return Response(EventSerializer(event).data, status=status.HTTP_201_CREATED)


class EventSearchView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        filters = EventSearchSerializer(data=request.query_params)
        filters.is_valid(raise_exception=True)
        events = search_events(filters.validated_data)
        return Response(EventSerializer(events, many=True).data)


class EventDetailView(APIView):
    permission_classes = (IsAdminUser,)

    def put(self, request, event_id):
        event = update_event(event_id, request.data)
        return Response(EventSerializer(event).data, status=status.HTTP_200_OK)

    def delete(self, request, event_id):
        delete_event(event_id)
        return Response(status=status.HTTP_204_NO_CONTENT)


class EventSeatAdditionView(APIView):
    permission_classes = (IsAdminUser,)

    def post(self, request, event_id):
        request_serializer = AddSeatsRequestSerializer(data=request.data)
        request_serializer.is_valid(raise_exception=True)
        event = add_event_seats(
            event_id=event_id,
            seats=request_serializer.validated_data["seats"],
        )
        return Response(EventSerializer(event).data, status=status.HTTP_200_OK)
