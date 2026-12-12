"""RED-phase tests for JWT-protected and staff-protected DRF behavior."""

from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.test import APIRequestFactory
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

User = get_user_model()


class ProtectedProbeView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        return Response({"user_id": request.user.pk})


class StaffProbeView(APIView):
    permission_classes = (IsAdminUser,)

    def get(self, request):
        return Response({"is_staff": request.user.is_staff})

    def post(self, request):
        return Response({"is_staff": request.user.is_staff})


def call_probe(view_class, token=None, method="get", data=None):
    factory = APIRequestFactory()
    headers = {}
    if token is not None:
        headers["HTTP_AUTHORIZATION"] = f"Bearer {token}"
    if method == "post":
        request = factory.post("/test-only/probe", data or {}, format="json", **headers)
    else:
        request = factory.get("/test-only/probe", **headers)
    return view_class.as_view()(request)


def access_token_for(user):
    return str(RefreshToken.for_user(user).access_token)


@pytest.mark.django_db
def test_protected_view_rejects_requests_without_access_token():
    response = call_probe(ProtectedProbeView)

    assert response.status_code == 401


def test_protected_view_rejects_invalid_access_token():
    response = call_probe(ProtectedProbeView, token="not-a-valid-token")

    assert response.status_code == 401


@pytest.mark.django_db
def test_protected_view_rejects_expired_access_token():
    user = User.objects.create_user(
        "reader@example.com",
        password="correct-horse-battery-staple",
    )
    access = RefreshToken.for_user(user).access_token
    access.set_exp(lifetime=timedelta(seconds=-1))

    response = call_probe(ProtectedProbeView, token=str(access))

    assert response.status_code == 401


@pytest.mark.django_db
def test_valid_access_token_authenticates_the_matching_user():
    user = User.objects.create_user(
        "reader@example.com",
        password="correct-horse-battery-staple",
    )

    response = call_probe(ProtectedProbeView, token=access_token_for(user))

    assert response.status_code == 200
    assert response.data == {"user_id": user.pk}


@pytest.mark.django_db
def test_refresh_token_cannot_be_used_as_an_access_token():
    user = User.objects.create_user(
        "reader@example.com",
        password="correct-horse-battery-staple",
    )

    response = call_probe(ProtectedProbeView, token=str(RefreshToken.for_user(user)))

    assert response.status_code == 401


@pytest.mark.django_db
def test_inactive_account_cannot_use_a_previously_issued_access_token():
    user = User.objects.create_user(
        "reader@example.com",
        password="correct-horse-battery-staple",
    )
    access = access_token_for(user)
    User.objects.filter(pk=user.pk).update(is_active=False)

    response = call_probe(ProtectedProbeView, token=access)

    assert response.status_code == 401


@pytest.mark.django_db
def test_staff_view_rejects_unauthenticated_users():
    response = call_probe(StaffProbeView)

    assert response.status_code == 401


@pytest.mark.django_db
def test_staff_view_rejects_authenticated_regular_users():
    user = User.objects.create_user(
        "reader@example.com",
        password="correct-horse-battery-staple",
    )

    response = call_probe(StaffProbeView, token=access_token_for(user))

    assert response.status_code == 403


@pytest.mark.django_db
def test_staff_view_allows_staff_users():
    user = User.objects.create_user(
        "staff@example.com",
        password="correct-horse-battery-staple",
        is_staff=True,
    )

    response = call_probe(StaffProbeView, token=access_token_for(user))

    assert response.status_code == 200
    assert response.data == {"is_staff": True}


@pytest.mark.django_db
def test_request_role_fields_cannot_grant_staff_access():
    user = User.objects.create_user(
        "reader@example.com",
        password="correct-horse-battery-staple",
    )

    response = call_probe(
        StaffProbeView,
        token=access_token_for(user),
        method="post",
        data={"is_staff": True, "is_superuser": True, "role": "admin"},
    )

    assert response.status_code == 403
