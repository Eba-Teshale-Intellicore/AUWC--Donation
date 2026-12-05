# import uuid
# from django.db import models
# from django.db.models import Q

# # Create your models here.

# class Event(models.Model):

#   class Status(models.TextChoices):
#       PENDING = "PENDING", "Pending"
#       PAID = "PAID", "Paid"
#       FAILED = "FAILED", "Failed"
#       CANCELLED = "CANCELLED", "Cancelled"

#   id = models.UUIDField(
#     primary_key=True,
#     default= uuid.uuid4,
#     editable=False
#   )
#   reference = models.UUIDField(
#     default=uuid.uuid4,
#     unique=True,
#     editable=False,
#   )

#   first_name = models.CharField(max_length=100)
#   last_name = models.CharField(max_length=100)
#   email = models.EmailField()
#   phone_number = models.CharField(max_length=16)

#   amount = models.DecimalField(
#           max_digits=12,
#           decimal_places=2,
#       )

#   currency = models.CharField(
#           max_length=3,
#           default="ETB",
#       )

#   status = models.CharField(
#           max_length=10,
#           choices=Status.choices,
#           default=Status.PENDING,
#       )

#   chapa_tx_ref = models.CharField(
#      max_length=100,
#      unique=True,
#      null=True,
#      blank=True,
#   )
#   # Payment receipt information
#   receipt_url = models.URLField(
#          max_length=500,
#          blank=True,
#          default="",
#    )
  
#   payment_method = models.CharField(
#          max_length=50,
#          blank=True,
#          default="",
#    )
  
#   chapa_charge = models.DecimalField(
#          max_digits=12,
#          decimal_places=2,
#          null=True,
#          blank=True,
#    )
  
#   paid_at = models.DateTimeField(
#          null=True,
#          blank=True,
#    )
  
#   checkout_url = models.URLField(
#          max_length=500,
#          blank=True,
#          default="",
#    )

#   created_at = models.DateTimeField(auto_now_add=True)
#   updated_at = models.DateTimeField(auto_now=True)

#   class Meta:
#      db_table = "event"
#      ordering = ["-created_at"]
#      verbose_name = "Event"
#      verbose_name_plural = "Events"
#      constraints = [
#         models.CheckConstraint(
#              condition=Q(amount__gt=0),
#              name="amount_must_be_positive",
#          ),
#      ]

#   def __str__(self):
#      return f"{self.reference} - {self.amount}{self.currency}"
