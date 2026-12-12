from collections.abc import Mapping

from django.contrib.auth import authenticate, get_user_model, password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed

User = get_user_model()


class RegisteredUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "email", "first_name", "last_name", "is_staff")
        read_only_fields = fields


class RegistrationSerializer(serializers.Serializer):
    privilege_fields = frozenset(
        {"is_staff", "is_superuser", "groups", "user_permissions"}
    )

    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    first_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    last_name = serializers.CharField(required=False, allow_blank=True, max_length=150)

    def to_internal_value(self, data):
        if isinstance(data, Mapping):
            supplied_privileges = self.privilege_fields.intersection(data)
            if supplied_privileges:
                raise serializers.ValidationError(
                    {
                        field: ["This field is not allowed during public registration."]
                        for field in sorted(supplied_privileges)
                    }
                )
        return super().to_internal_value(data)

    def validate(self, attrs):
        candidate = User(
            email=User.objects.normalize_email(attrs["email"]),
            first_name=attrs.get("first_name", ""),
            last_name=attrs.get("last_name", ""),
        )
        try:
            password_validation.validate_password(attrs["password"], user=candidate)
        except DjangoValidationError as error:
            raise serializers.ValidationError({"password": error.messages}) from error
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        normalized_email = User.objects.normalize_email(attrs["email"])
        user = authenticate(
            request=self.context.get("request"),
            username=normalized_email,
            password=attrs["password"],
        )
        if user is None:
            raise AuthenticationFailed("Invalid email or password.")

        attrs["user"] = user
        return attrs
