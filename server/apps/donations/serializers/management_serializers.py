from rest_framework import serializers

from ..models import Donation


class DonationManagementListSerializer(serializers.ModelSerializer):

    firstName = serializers.CharField(
        source="first_name",
        read_only=True,
    )

    lastName = serializers.CharField(
        source="last_name",
        read_only=True,
    )

    phoneNumber = serializers.CharField(
        source="phone_number",
        read_only=True,
    )

    class Meta:
        model = Donation

        fields = [
            "id",
            "reference",
            "firstName",
            "lastName",
            "email",
            "phoneNumber",
            "amount",
            "currency",
            "status",
            "receipt_url",
            "payment_method",
            "chapa_charge",
            "paid_at",
            "created_at",
            "updated_at",
        ]

        read_only_fields = fields


class DonationManagementDetailSerializer(
    DonationManagementListSerializer
):
    class Meta(DonationManagementListSerializer.Meta):
        fields = (
            DonationManagementListSerializer.Meta.fields
            + ["chapa_tx_ref", "checkout_url"]
        )
        read_only_fields = fields