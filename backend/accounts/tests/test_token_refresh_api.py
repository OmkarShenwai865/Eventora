"""RED-phase API contract tests for SimpleJWT refresh behavior."""

from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

REFRESH_URL = "/api/token/refresh"
User = get_user_model()


def refresh_access_token(token):
    return APIClient().post(REFRESH_URL, data={"refresh": token}, format="json")


@pytest.mark.django_db
def test_valid_refresh_returns_a_valid_access_token_without_refresh_rotation():
    user = User.objects.create_user(
        "reader@example.com",
        password="correct-horse-battery-staple",
    )
    refresh = str(RefreshToken.for_user(user))

    response = refresh_access_token(refresh)

    assert response.status_code == 200
    assert set(response.data) == {"access"}
    access = AccessToken(response.data["access"])
    assert str(access["user_id"]) == str(user.pk)


@pytest.mark.parametrize(
    "refresh",
    ["not-a-valid-token"],
    ids=["malformed-token"],
)
def test_invalid_refresh_token_is_rejected(refresh):
    response = refresh_access_token(refresh)

    assert response.status_code == 401


@pytest.mark.django_db
def test_expired_refresh_token_is_rejected():
    user = User.objects.create_user(
        "reader@example.com",
        password="correct-horse-battery-staple",
    )
    refresh = RefreshToken.for_user(user)
    refresh.set_exp(lifetime=timedelta(seconds=-1))

    response = refresh_access_token(str(refresh))

    assert response.status_code == 401


def test_refresh_request_requires_a_refresh_token():
    response = APIClient().post(REFRESH_URL, data={}, format="json")

    assert response.status_code == 400


@pytest.mark.django_db
def test_access_token_cannot_be_used_as_a_refresh_token():
    user = User.objects.create_user(
        "reader@example.com",
        password="correct-horse-battery-staple",
    )
    access = str(RefreshToken.for_user(user).access_token)

    response = refresh_access_token(access)

    assert response.status_code == 401
