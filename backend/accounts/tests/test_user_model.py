"""RED-phase tests for Eventora's email-based custom user model."""

import itertools

import pytest
from django.contrib.auth import get_user_model
from django.db import IntegrityError

User = get_user_model()
_legacy_username_counter = itertools.count()


def legacy_username_if_required():
    """Let behavior tests reach the legacy manager without masking email rules."""
    fields = {field.name for field in User._meta.get_fields()}
    if "username" in fields:
        return {"username": f"legacy-{next(_legacy_username_counter)}"}
    return {}


def create_user_with_distinct_legacy_username(email, password="test-password-123"):
    """Avoid confusing the current username constraint with email uniqueness."""
    return User.objects.create_user(
        email=email,
        password=password,
        **legacy_username_if_required(),
    )


@pytest.mark.django_db
def test_create_user_with_email_and_password():
    user = User.objects.create_user(
        email="reader@example.com",
        password="correct-horse-battery-staple",
        first_name="Ada",
        last_name="Lovelace",
    )

    assert user.pk is not None
    assert user.email == "reader@example.com"
    assert user.first_name == "Ada"
    assert user.last_name == "Lovelace"
    assert user.date_joined is not None


def test_email_is_the_primary_authentication_identifier():
    assert User.USERNAME_FIELD == "email"
    assert "username" not in {field.name for field in User._meta.get_fields()}


@pytest.mark.django_db
def test_user_creation_without_email_is_rejected():
    with pytest.raises((TypeError, ValueError)):
        User.objects.create_user(
            password="correct-horse-battery-staple",
            **legacy_username_if_required(),
        )


@pytest.mark.django_db
def test_email_is_normalized_consistently():
    user = create_user_with_distinct_legacy_username(
        email="  Reader.Name@EXAMPLE.COM  ",
        password="correct-horse-battery-staple",
    )

    assert user.email == "reader.name@example.com"


@pytest.mark.django_db
def test_duplicate_email_is_rejected():
    create_user_with_distinct_legacy_username("reader@example.com")

    with pytest.raises(IntegrityError):
        create_user_with_distinct_legacy_username("reader@example.com")


@pytest.mark.django_db
def test_case_insensitive_duplicate_email_is_rejected():
    create_user_with_distinct_legacy_username("reader@example.com")

    with pytest.raises(IntegrityError):
        create_user_with_distinct_legacy_username("READER@EXAMPLE.COM")


@pytest.mark.django_db
def test_email_uniqueness_is_enforced_case_insensitively_by_database_constraint():
    from django.db.models import F, UniqueConstraint
    from django.db.models.functions import Lower

    constraints = User._meta.constraints

    assert any(
        isinstance(constraint, UniqueConstraint)
        and constraint.fields == ()
        and any(
            isinstance(expression, Lower)
            and len(expression.get_source_expressions()) == 1
            and isinstance(expression.get_source_expressions()[0], F)
            and expression.get_source_expressions()[0].name == "email"
            for expression in constraint.expressions
        )
        for constraint in constraints
    )


@pytest.mark.django_db
def test_password_is_hashed_and_can_be_verified():
    raw_password = "correct-horse-battery-staple"
    user = create_user_with_distinct_legacy_username(
        email="reader@example.com",
        password=raw_password,
    )

    assert user.password != raw_password
    assert user.check_password(raw_password)
    assert not user.check_password("not-the-password")


@pytest.mark.django_db
def test_regular_user_is_active_but_not_staff_or_superuser_by_default():
    user = create_user_with_distinct_legacy_username(
        email="reader@example.com",
        password="correct-horse-battery-staple",
    )

    assert user.is_active is True
    assert user.is_staff is False
    assert user.is_superuser is False


@pytest.mark.django_db
def test_create_superuser_assigns_required_privileges():
    user = User.objects.create_superuser(
        email="admin@example.com",
        password="correct-horse-battery-staple",
        **legacy_username_if_required(),
    )

    assert user.is_active is True
    assert user.is_staff is True
    assert user.is_superuser is True


@pytest.mark.django_db
@pytest.mark.parametrize(
    "privileges",
    [
        {"is_staff": False, "is_superuser": True},
        {"is_staff": True, "is_superuser": False},
    ],
)
def test_create_superuser_rejects_invalid_privilege_combinations(privileges):
    with pytest.raises(ValueError):
        User.objects.create_superuser(
            email="admin@example.com",
            password="correct-horse-battery-staple",
            **legacy_username_if_required(),
            **privileges,
        )


def test_get_user_model_resolves_to_eventora_custom_user():
    assert User._meta.label_lower == "accounts.user"
