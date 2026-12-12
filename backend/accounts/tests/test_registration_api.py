"""RED-phase API contract tests for public account registration."""

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

REGISTER_URL = "/api/auth/register"
User = get_user_model()


def register(payload):
    return APIClient().post(REGISTER_URL, data=payload, format="json")


@pytest.mark.django_db
def test_anonymous_user_can_register_and_receives_user_and_jwt_tokens():
    response = register(
        {
            "email": "Reader.Name@EXAMPLE.COM",
            "password": "correct-horse-battery-staple",
            "first_name": "Ada",
            "last_name": "Lovelace",
        }
    )

    assert response.status_code == 201

    user = User.objects.get(email="reader.name@example.com")
    assert user.email == "reader.name@example.com"
    assert user.first_name == "Ada"
    assert user.last_name == "Lovelace"
    assert user.is_staff is False
    assert user.is_superuser is False
    assert user.check_password("correct-horse-battery-staple")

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
    assert response.data["user"]["is_staff"] is False

    access_token = AccessToken(response.data["access"])
    refresh_token = RefreshToken(response.data["refresh"])
    assert str(access_token["user_id"]) == str(user.pk)
    assert str(refresh_token["user_id"]) == str(user.pk)


@pytest.mark.django_db
def test_optional_name_fields_may_be_omitted():
    response = register(
        {
            "email": "reader@example.com",
            "password": "correct-horse-battery-staple",
        }
    )

    assert response.status_code == 201
    user = User.objects.get(email="reader@example.com")
    assert user.first_name == ""
    assert user.last_name == ""


@pytest.mark.parametrize(
    "payload",
    [
        {"password": "correct-horse-battery-staple"},
        {"email": "", "password": "correct-horse-battery-staple"},
        {"email": "not-an-email", "password": "correct-horse-battery-staple"},
        {"email": "reader@example.com"},
        {"email": "reader@example.com", "password": ""},
        {"email": "reader@example.com", "password": "123"},
    ],
    ids=[
        "missing-email",
        "empty-email",
        "invalid-email",
        "missing-password",
        "empty-password",
        "password-fails-django-validation",
    ],
)
@pytest.mark.django_db
def test_invalid_registration_is_rejected_without_creating_a_user(payload):
    existing_users = User.objects.count()

    response = register(payload)

    assert response.status_code == 400
    assert User.objects.count() == existing_users


@pytest.mark.parametrize(
    ("existing_email", "submitted_email"),
    [
        ("reader@example.com", "reader@example.com"),
        ("reader@example.com", "READER@EXAMPLE.COM"),
    ],
    ids=["duplicate-email", "case-insensitive-duplicate-email"],
)
@pytest.mark.django_db
def test_duplicate_registration_is_rejected_without_creating_another_user(
    existing_email,
    submitted_email,
):
    User.objects.create_user(existing_email, password="correct-horse-battery-staple")

    response = register(
        {
            "email": submitted_email,
            "password": "another-correct-horse-battery-staple",
        }
    )

    assert response.status_code == 400
    assert User.objects.count() == 1


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("is_staff", True),
        ("is_staff", False),
        ("is_superuser", True),
        ("is_superuser", False),
        ("groups", [1]),
        ("groups", []),
        ("user_permissions", [1]),
        ("user_permissions", []),
    ],
    ids=[
        "staff-true",
        "staff-false",
        "superuser-true",
        "superuser-false",
        "groups-assigned",
        "groups-empty",
        "permissions-assigned",
        "permissions-empty",
    ],
)
@pytest.mark.django_db
def test_explicit_privilege_fields_are_rejected_without_creating_a_user(field, value):
    existing_users = User.objects.count()
    payload = {
        "email": "reader@example.com",
        "password": "correct-horse-battery-staple",
        field: value,
    }

    response = register(payload)

    assert response.status_code == 400
    assert User.objects.count() == existing_users
