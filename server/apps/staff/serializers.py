
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError

from rest_framework import serializers


User = get_user_model()


class StaffMemberSerializer(serializers.ModelSerializer):
    """Serialize staff information for the directory."""

    class Meta:
        model = User

        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "is_active",
            "is_staff",
            "date_joined",
            "last_login",
        ]

        read_only_fields = fields


class StaffRegistrationSerializer(serializers.ModelSerializer):
    """Validate and create new staff accounts."""

    password = serializers.CharField(
        write_only=True,
        min_length=8,
        trim_whitespace=False,
    )

    password_confirm = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
    )

    class Meta:
        model = User

        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "password",
            "password_confirm",
        ]

        read_only_fields = ["id"]

    def validate_username(self, value):
        value = value.strip().lower()
        
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError(
                "This username is already registered."
            )

        return value

    def validate_email(self, value):
        value = value.strip().lower()

        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(
                "This email is already registered."
            )

        return value

    def validate(self, attrs):
        password = attrs.get("password")
        password_confirm = attrs.get("password_confirm")

        if password != password_confirm:
            raise serializers.ValidationError({
                "password_confirm": "Passwords do not match."
            })

        candidate_user = User(
            username=attrs.get("username"),
            email=attrs.get("email"),
            first_name=attrs.get("first_name", ""),
            last_name=attrs.get("last_name", ""),
        )

        try:
            validate_password(password, user=candidate_user)
        except DjangoValidationError as error:
            raise serializers.ValidationError({
                "password": list(error.messages)
            })

        return attrs

    def create(self, validated_data):
        validated_data.pop("password_confirm")
        password = validated_data.pop("password")

        staff_user = User(**validated_data)

        staff_user.is_staff = True
        staff_user.is_active = True
        staff_user.is_superuser = False

        staff_user.set_password(password)
        staff_user.save()

        return staff_user
class StaffUpdateSerializer(serializers.ModelSerializer):
    """Allow superusers to update ordinary staff accounts."""

    class Meta:
        model = User

        fields = [
            "username",
            "email",
            "first_name",
            "last_name",
            "is_active",
        ]

    def validate_email(self, value):
        value = value.strip().lower()

        existing_email = User.objects.filter(
            email__iexact=value
        ).exclude(
            pk=self.instance.pk
        )

        if existing_email.exists():
            raise serializers.ValidationError(
                "This email is already registered."
            )
        return value
    
    def validate_username(self, value):
        value = value.strip().lower()


        existing_user = User.objects.filter(
            username__iexact=value
        ).exclude(
            pk=self.instance.pk
        )

        if existing_user.exists():
            raise serializers.ValidationError(
                "This username is already registered."
            )

        return value
    
    def validate_is_active(self, value):
        if self.instance.pk == self.context["request"].user.pk and not value:
            raise serializers.ValidationError(
                "You cannot deactivate your own account."
            )

        return value
