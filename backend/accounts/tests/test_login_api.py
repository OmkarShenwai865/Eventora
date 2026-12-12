"""RED-phase API contract tests for email-based login."""

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

LOGIN_URL = "/api/auth/login"
User = get_user_model()


def login(payload):
    return APIClient().post(LOGIN_URL, data=payload, format="json")


@pytest.mark.django_db
def test_valid_login_uses_normalized_email_and_returns_safe_user_and_tokens():
    user = User.objects.create_user(
        "reader.name@example.com",
        password="correct-horse-battery-staple",
        first_name="Ada",
        last_name="Lovelace",
    )

    response = login(
        {
            "email": "Reader.Name@EXAMPLE.COM",
            "password": "correct-horse-battery-staple",
        }
    )

    assert response.status_code == 200
    assert set(response.data) == {"user", "access", "refresh"}
    assert set(response.data["user"]) == {
        "id",
        "email",
        "first_name",
        "last_name",
        "is_staff",
    }
    assert str(response.data["user"]["id"]) == str(user.pk)
    assert response.data["user"]["email"] == user.email
    assert response.data["user"]["first_name"] == "Ada"
    assert response.data["user"]["last_name"] == "Lovelace"
    assert response.data["user"]["is_staff"] is False

    access_token = AccessToken(response.data["access"])
    refresh_token = RefreshToken(response.data["refresh"])
    assert str(access_token["user_id"]) == str(user.pk)
    assert str(refresh_token["user_id"]) == str(user.pk)


@pytest.mark.django_db
def test_staff_user_login_represents_staff_status_without_exposing_password():
    user = User.objects.create_user(
        "staff@example.com",
        password="correct-horse-battery-staple",
        is_staff=True,
    )

    response = login(
        {"email": user.email, "password": "correct-horse-battery-staple"}
    )

    assert response.status_code == 200
    assert response.data["user"]["is_staff"] is True
    assert "password" not in response.data["user"]
    assert "password_hash" not in response.data["user"]


@pytest.mark.django_db
def test_wrong_password_and_unknown_email_return_the_same_authentication_error():
    User.objects.create_user(
        "known@example.com",
        password="correct-horse-battery-staple",
    )

    wrong_password = login(
        {"email": "known@example.com", "password": "incorrect-password"}
    )
    unknown_email = login(
        {"email": "unknown@example.com", "password": "incorrect-password"}
    )

    assert wrong_password.status_code == 401
    assert unknown_email.status_code == 401
    assert wrong_password.data == unknown_email.data


@pytest.mark.parametrize(
    "payload",
    [
        {"password": "correct-horse-battery-staple"},
        {"email": "reader@example.com"},
    ],
    ids=["missing-email", "missing-password"],
)
def test_login_rejects_missing_credentials(payload):
    response = login(payload)

    assert response.status_code == 400


@pytest.mark.django_db
def test_inactive_user_cannot_obtain_login_tokens():
    User.objects.create_user(
        "inactive@example.com",
        password="correct-horse-battery-staple",
        is_active=False,
    )

    response = login(
        {"email": "inactive@example.com", "password": "correct-horse-battery-staple"}
    )

    assert response.status_code == 401
