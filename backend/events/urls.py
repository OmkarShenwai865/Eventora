from django.urls import path

from .views import EventCollectionView, EventDetailView, EventSearchView

app_name = "events"

urlpatterns = [
    path("api/events", EventCollectionView.as_view(), name="collection"),
    path("api/events/search", EventSearchView.as_view(), name="search"),
    path("api/events/<uuid:event_id>", EventDetailView.as_view(), name="detail"),
]
