from django.urls import path

from .views import BookingCancellationView, PersonalBookingListView

app_name = "bookings"

urlpatterns = [
    path("api/bookings/me", PersonalBookingListView.as_view(), name="personal-list"),
    path(
        "api/bookings/<uuid:booking_id>/cancel",
        BookingCancellationView.as_view(),
        name="cancel",
    ),
]
