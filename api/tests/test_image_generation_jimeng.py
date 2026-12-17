import json

from app.db.session import SessionLocal
from app.models import CreativePlan

from sqlalchemy import select

from app.services.image_generation_jimeng import generate_main_image_asset


def test_generate_main_image_asset():
    with SessionLocal() as db:
        creative_plan = db.scalars(
            select(CreativePlan).where(CreativePlan.id == 1)
        ).first()
        asset = generate_main_image_asset(creative_plan)
        print(json.dumps(asset, indent=4,ensure_ascii=False))
        assert asset is not None
