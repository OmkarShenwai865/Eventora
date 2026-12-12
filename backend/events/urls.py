from django.urls import path

from bookings.views import EventBookingView

from .views import (
    EventCollectionView,
    EventDetailView,
    EventSearchView,
    EventSeatAdditionView,
)

app_name = "events"

urlpatterns = [
    path("api/events", EventCollectionView.as_view(), name="collection"),
    path("api/events/search", EventSearchView.as_view(), name="search"),
    path("api/events/<uuid:event_id>/book", EventBookingView.as_view(), name="book"),
    path(
        "api/events/<uuid:event_id>/add-seats",
        EventSeatAdditionView.as_view(),
        name="add-seats",
    ),
    path("api/events/<uuid:event_id>", EventDetailView.as_view(), name="detail"),
]
