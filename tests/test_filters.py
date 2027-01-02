import unittest
from datetime import datetime

from src.utils.listing_filters import parse_listing_query


class FilterParsingTest(unittest.TestCase):
    def test_defaults(self):
        filters, page, per_page = parse_listing_query({})
        self.assertEqual((page, per_page), (1, 20))
        self.assertFalse(filters.get("search"))

    def test_literal_terms_quantity_and_range(self):
        filters, page, per_page = parse_listing_query({
            "search": "  台中   演唱會 台中 ", "quantity_min": "2",
            "created_start": "2024-02-29", "created_end": "2024-02-29",
            "page": "2", "per_page": "100",
        })
        self.assertEqual((page, per_page), (2, 100))
        self.assertEqual(filters["quantity_min"], 2)
        self.assertEqual(filters["search"], ["台中", "演唱會"])
        self.assertEqual(filters["created_start"], datetime(2024, 2, 29))
        self.assertEqual(filters["created_end"], datetime(2024, 2, 29, 23, 59, 59, 999999))

    def test_invalid_range_or_resource_limits(self):
        for data in ({"page": "-1"}, {"page": "1e4"}, {"quantity_min": "0"},
                     {"per_page": "101"}, {"search": "a" * 201}, {"search": "a b c d e f g h i"},
                     {"expires_start": "2025-02-29"}, {"created_start": "2026-05"},
                     {"expires_start": "2026-10-02", "expires_end": "2026-10-01"}):
            with self.subTest(data=data), self.assertRaises(ValueError):
                parse_listing_query(data)
