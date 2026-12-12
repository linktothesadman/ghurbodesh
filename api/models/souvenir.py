"""souvenirs: local crafts sold in the souvenir storefront."""
from models.schema import Field

CATEGORIES = ["Pottery", "Weaving", "Textiles", "Crafts"]

FIELDS = {
    "merchantId": Field(str, default="merchant-001", trim=True),
    "name": Field(str, required=True, trim=True),
    "category": Field(str, required=True, enum=CATEGORIES),
    "district": Field(str, required=True, trim=True),
    "price": Field(float, required=True, min=1),  # BDT
    "stock": Field(float, default=0, min=0, integer=True),
    "tag": Field(str, default="", trim=True),
    "description": Field(str, default="", trim=True),
    "imageUrl": Field(str, default="", trim=True),
    "isFeatured": Field(bool, default=False),
}
