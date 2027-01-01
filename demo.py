"""Start a disposable local marketplace with fictional listings."""

import secrets
import tempfile
from datetime import datetime, timedelta

from app import create_app
from config import Config
from src.extensions import bcrypt, db
from src.models import Listing, User


def create_demo(uploads):
    class DemoConfig(Config):
        SQLALCHEMY_DATABASE_URI = "sqlite://"
        UPLOAD_FOLDER = uploads
        SECRET_KEY = secrets.token_hex(32)
        JWT_SECRET_KEY = secrets.token_hex(32)
        RATELIMIT_ENABLED = False

    app = create_app(DemoConfig)
    events = [
        ("演唱會", "春日爵士音樂會"),
        ("體育賽事", "週末棒球賽"),
        ("戲劇舞台", "月光劇場"),
        ("展覽 / 市集", "植物插畫展"),
    ]
    now = datetime.utcnow()
    with app.app_context():
        seller = User(
            email="demo@example.com", display_name="示範刊登人",
            password_hash=bcrypt.generate_password_hash(secrets.token_hex(32)).decode("utf-8"),
        )
        db.session.add(seller)
        for city in ("台北", "台中", "高雄"):
            for category, title in events:
                for quantity in (1, 2):
                    price = 600 * quantity
                    db.session.add(Listing(
                        owner=seller, title=f"{title} · {quantity} 張", category=category,
                        type="transfer", location=city, delivery_method="meetup",
                        quantity=quantity, face_value=price, buy_now=price,
                        description="虛構的展示票券，僅供測試。",
                        expires_at=now + timedelta(days=quantity * 7),
                    ))
        db.session.commit()
    return app


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        create_demo(folder).run(host="127.0.0.1", port=5050, debug=False)
