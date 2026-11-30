import io
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest
import sqlalchemy

from test_service import SECRET, headers, tables

ALICE, BOB = headers("1"), headers("2")


def publish_body(dataset_id, **overrides):
    body = {
        "kind": "dataset",
        "id": dataset_id,
        "metadata": {
            "title": "Clause kinds",
            "description": "Clauses labelled by kind.",
            "creators": [{"name": "Doe, Alice", "affiliation": "Maastricht University"}],
            "license": "cc-by-4.0",
        },
        "access": "open",
        "card": {"text": "# Clause kinds\n\nClauses labelled by kind.", "approved": True},
        "attestation": {"license": True, "rights": True, "personal_data": True},
    }
    body.update(overrides)
    return body


class FakeZenodo:
    """Answers the four calls a deposit makes, and remembers what it was sent."""

    def __init__(self):
        self.calls = []
        fake = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def _reply(self, status, body):
                payload = json.dumps(body).encode()
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)

            def _record(self):
                length = int(self.headers.get("Content-Length") or 0)
                fake.calls.append((self.command, self.path, self.headers.get("Authorization"), self.rfile.read(length)))

            def do_POST(self):
                self._record()
                if self.path == "/api/deposit/depositions":
                    return self._reply(201, {"id": 7, "links": {"bucket": f"{fake.url}/files/bucket-7"}})
                if self.path == "/api/deposit/depositions/7/actions/publish":
                    return self._reply(202, {"id": 7, "doi": "10.5072/zenodo.7", "links": {"record_html": f"{fake.url}/records/7"}})
                self._reply(404, {"message": "not here"})

            def do_PUT(self):
                self._record()
                self._reply(200, {"ok": True})

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_address[1]}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def close(self):
        self.server.shutdown()


@pytest.fixture
def zenodo(monkeypatch):
    fake = FakeZenodo()
    monkeypatch.setenv("PUBLISHING_ZENODO_URL", fake.url)
    yield fake
    fake.close()


def upload(client, who, description=""):
    answer = client.post(
        "/api/datasets/upload",
        headers=who,
        data={
            "name": "Clause kinds (majority vote)",
            "description": description,
            "task_type": "classification",
            "file": (io.BytesIO(b"text,label\nThe tenant shall pay.,obligation\nThe buyer may inspect.,permission\n"), "c.csv"),
        },
        content_type="multipart/form-data",
    )
    assert answer.status_code == 201, answer.get_json()
    return answer.get_json()["dataset"]["id"]


def test_migrations_add_the_registry_and_the_token_table(migrated, database_url):
    assert {"publications", "publishing_secrets"} <= tables(database_url)


def test_publishing_defaults_to_the_zenodo_sandbox():
    from publishing import publishing_settings

    assert publishing_settings({}) == {"PUBLISHING_ZENODO_URL": "https://sandbox.zenodo.org"}
    assert publishing_settings({"PUBLISHING_ZENODO_URL": "https://zenodo.org", "PUBLISHING_COMMUNITY": "law"}) == {
        "PUBLISHING_ZENODO_URL": "https://zenodo.org",
        "PUBLISHING_COMMUNITY": "law",
    }


def test_a_token_is_kept_for_its_owner_only_and_never_in_the_clear(client, database_url):
    assert client.put("/api/publishing/token", json={"token": "zen-secret"}, headers=ALICE).status_code == 200
    assert client.get("/api/publishing/token", headers=ALICE).get_json() == {"connected": True}
    assert client.get("/api/publishing/token", headers=BOB).get_json() == {"connected": False}

    engine = sqlalchemy.create_engine(database_url)
    with engine.connect() as connection:
        stored = connection.execute(sqlalchemy.text("SELECT ciphertext FROM publishing_secrets")).scalar()
    engine.dispose()
    assert "zen-secret" not in stored

    assert client.delete("/api/publishing/token", headers=ALICE).status_code in (200, 204)
    assert client.get("/api/publishing/token", headers=ALICE).get_json() == {"connected": False}


def test_a_token_under_another_key_reads_as_not_connected(client, tmp_path):
    from cryptography.fernet import Fernet

    from publishing.secrets import EncryptedSecrets
    from legal_ml_core import db

    client.put("/api/publishing/token", json={"token": "zen-secret"}, headers=ALICE)
    with client.application.app_context():
        assert EncryptedSecrets(lambda: db.session, Fernet.generate_key()).get("1", "zenodo_token") is None


def test_the_artefacts_are_the_persons_own_datasets(client):
    mine = upload(client, ALICE)
    upload(client, BOB)

    listed = client.get("/api/publishing/artefacts", headers=ALICE).get_json()
    artefacts = listed["artefacts"] if isinstance(listed, dict) else listed
    assert [(a["kind"], a["id"]) for a in artefacts] == [("dataset", mine)]


def test_a_dataset_is_deposited_under_the_persons_own_token_with_where_its_labels_came_from(zenodo, app):
    client = app.test_client()
    dataset = upload(client, ALICE, "From task #2, majority vote · 0123abcd4567")
    client.put("/api/publishing/token", json={"token": "zen-secret"}, headers=ALICE)

    answer = client.post("/api/publishing/publish", json=publish_body(dataset), headers=ALICE)
    assert answer.status_code == 201, answer.get_json()
    assert answer.get_json()["publication"]["doi"] == "10.5072/zenodo.7"

    assert {auth for _, _, auth, _ in zenodo.calls} == {"Bearer zen-secret"}
    uploaded = {path.rsplit("/", 1)[-1]: body for method, path, _, body in zenodo.calls if path.startswith("/files/")}
    assert uploaded["data.csv"].startswith(b"text,label")
    assert {"DATASET_CARD.md", "datacite.json", "ro-crate-metadata.json", "provenance.json"} <= set(uploaded)
    assert "annotation task #2, majority vote" in uploaded["provenance.json"].decode()

    registry = client.get("/api/publishing/registry", headers=BOB).get_json()["publications"]
    assert [p["doi"] for p in registry] == ["10.5072/zenodo.7"]


def test_publishing_without_a_token_asks_for_one(zenodo, app):
    client = app.test_client()
    dataset = upload(client, ALICE)
    answer = client.post("/api/publishing/publish", json=publish_body(dataset), headers=ALICE)
    assert answer.status_code == 403
    assert answer.get_json()["code"] == "token_required"
    assert zenodo.calls == []
