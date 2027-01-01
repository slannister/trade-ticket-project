import tempfile
import unittest
from datetime import datetime

from app import create_app
from config import Config
from src.extensions import db
from src.models import Listing, User


class ListingSearchTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        uploads = tempfile.TemporaryDirectory()
        cls.addClassCleanup(uploads.cleanup)

        class TestConfig(Config):
            TESTING = True
            RATELIMIT_ENABLED = False
            SQLALCHEMY_DATABASE_URI = "sqlite://"
            UPLOAD_FOLDER = uploads.name

        app = create_app(TestConfig)
        cls.client = app.test_client()
        with app.app_context():
            owner = User(id="demo", email="demo@example.com", password_hash="unused")
            db.session.add(owner)
            for key, title, location, quantity, date, expires in [
                ("a", "Jazz Night", "台中", 2, "2026-05-01T23:59:59.999999", "2026-06-01T23:59:59.500000"),
                ("b", "Jazz Night", "台北", 1, "2026-05-02T00:00:00", "2026-06-02T00:00:00"),
                ("c", "100% LIVE_A", "台中", 4, "2026-05-02T00:00:00", None),
            ]:
                db.session.add(Listing(
                    id=key, owner=owner, title=title, location=location, quantity=quantity,
                    category="演唱會", type="transfer", delivery_method="meetup",
                    created_at=datetime.fromisoformat(date),
                    expires_at=datetime.fromisoformat(expires) if expires else None,
                ))
            db.session.commit()

    def page(self, **params):
        response = self.client.get("/api/listings", query_string=params)
        self.assertEqual(response.status_code, 200)
        return response.get_json()["data"]

    def ids(self, **params):
        return [item["id"] for item in self.page(**params)["listings"]]

    def test_filters_apply_before_pagination(self):
        page = self.page(quantity_min=2, per_page=1, page=2, delivery="meetup")
        self.assertEqual([item["id"] for item in page["listings"]], ["a"])
        self.assertEqual(page["pagination"]["total"], 2)
        self.assertEqual(page["pagination"]["pages"], 2)
        self.assertEqual(self.ids(quantity_min=5), [])
        self.assertEqual(self.ids(delivery="shipping"), [])

    def test_same_day_includes_fractional_seconds_and_excludes_next_midnight(self):
        self.assertEqual(self.ids(created_start="2026-05-01", created_end="2026-05-01"), ["a"])
        self.assertEqual(self.ids(expires_start="2026-06-01", expires_end="2026-06-01"), ["a"])
        self.assertEqual(self.ids(expires_start="2026-06-02"), ["b"])

    def test_all_search_terms_must_match_and_wildcards_are_literal(self):
        self.assertEqual(self.ids(search="  台中  jazz "), ["a"])
        self.assertEqual(self.ids(search="Jazz 台中", quantity_min=3), [])
        for term in ("%", "_"):
            self.assertEqual(self.ids(search=term), ["c"])

    def test_ties_have_consistent_order(self):
        self.assertEqual(self.ids(per_page=1, page=1), ["c"])
        self.assertEqual(self.ids(per_page=1, page=2), ["b"])

    def test_invalid_input_is_a_client_error(self):
        for params in ({"quantity_min": "2.5"}, {"page": "0"}, {"per_page": "101"},
                       {"created_start": "2026-02-29"}, {"expires_end": "June"},
                       {"created_start": "2026-06-01", "created_end": "2026-05-01"},
                       {"search": "a b c d e f g h i"}):
            with self.subTest(params=params):
                res = self.client.get("/api/listings", query_string=params)
                self.assertEqual(res.status_code, 400)
                self.assertFalse(res.get_json()["success"])
