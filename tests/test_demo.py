import tempfile
import unittest

from demo import create_demo


class DemoTest(unittest.TestCase):
    def test_browse_then_narrow_to_a_pair(self):
        with tempfile.TemporaryDirectory() as folder:
            client = create_demo(folder).test_client()
            page = client.get("/api/listings").get_json()["data"]
            self.assertEqual(len(page["listings"]), 20)
            self.assertEqual(page["pagination"]["total"], 24)
            page = client.get("/api/listings?page=2").get_json()["data"]
            self.assertEqual(len(page["listings"]), 4)
            result = client.get("/api/listings", query_string={
                "search": "台中 爵士", "quantity_min": 2,
            }).get_json()["data"]
            self.assertEqual(result["pagination"]["total"], 1)
            match, = result["listings"]
            self.assertEqual((match["title"], match["location"]), ("春日爵士音樂會 · 2 張", "台中"))

    def test_member_publishes_and_clears_expiry(self):
        with tempfile.TemporaryDirectory() as folder:
            client = create_demo(folder).test_client()
            member = client.post("/api/auth/register", json={
                "email": "member@example.com", "password": "testing123", "display_name": "測試會員",
            })
            self.assertEqual(member.status_code, 201)
            token = member.get_json()["data"]["access_token"]
            auth = {"Authorization": f"Bearer {token}"}
            response = client.post("/api/listings", headers=auth, json={
                "title": "Jazz", "quantity": 2, "type": "transfer", "expires_at": "2030-06-15T11:00",
            })
            self.assertEqual(response.status_code, 201)
            listing = response.get_json()["data"]["listing"]
            self.assertIsNotNone(listing["expires_at"])
            path = "/api/listings/" + listing["id"]
            self.assertEqual(client.put(path, headers=auth, json={"expires_at": 123}).status_code, 400)
            edited = client.put(path, headers=auth, json={"expires_at": None})
            self.assertIsNone(edited.get_json()["data"]["listing"]["expires_at"])
            self.assertEqual(client.delete(path, headers=auth).status_code, 200)

    def test_member_can_save_a_listing_and_contact_the_seller(self):
        with tempfile.TemporaryDirectory() as folder:
            client = create_demo(folder).test_client()
            member = client.post("/api/auth/register", json={
                "email": "reader@example.com", "password": "testing123",
            })
            token = member.get_json()["data"]["access_token"]
            auth = {"Authorization": f"Bearer {token}"}
            listing = client.get("/api/listings").get_json()["data"]["listings"][0]
            path = "/api/favorites/" + listing["id"]
            self.assertEqual(client.post(path, headers=auth).status_code, 201)
            saved = client.get("/api/favorites", headers=auth).get_json()["data"]["favorites"]
            self.assertEqual([item["id"] for item in saved], [listing["id"]])
            sent = client.post("/api/inquiries", headers=auth, json={
                "listing_id": listing["id"], "message": "還有票嗎？",
            })
            self.assertEqual(sent.status_code, 201)
            self.assertEqual(client.delete(path, headers=auth).status_code, 200)
