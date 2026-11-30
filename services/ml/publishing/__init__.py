"""Publishing to Zenodo (fair-publishing), mounted on this service.

Here because this is where the datasets and models are, and where a person is
already known by the platform's signed token. The platform forwards a fixed
set of its routes, under /api/publishing.
"""
import os

from fair_publishing import init_publishing
from legal_ml_core import db
from legal_ml_core.auth import get_jwt_identity, jwt_required

from .artefacts import PlatformArtefacts
from .secrets import EncryptedSecrets, encryption_key

DEFAULT_KEY_FILE = "/app/data/.publishing-key"


def key_file(environ=os.environ):
    return environ.get("PUBLISHING_KEY_FILE") or DEFAULT_KEY_FILE
SANDBOX = "https://sandbox.zenodo.org"


def publishing_settings(environ=os.environ):
    """The host settings fair-publishing reads, from this service's environment.

    The sandbox unless an export says otherwise: a DOI cannot be withdrawn.
    """
    settings = {"PUBLISHING_ZENODO_URL": (environ.get("PUBLISHING_ZENODO_URL") or SANDBOX).strip()}
    community = (environ.get("PUBLISHING_COMMUNITY") or "").strip()
    if community:
        settings["PUBLISHING_COMMUNITY"] = community
    return settings


def init(app, redis_client):
    app.config.update(publishing_settings())
    key = encryption_key(key_file())
    init_publishing(
        app,
        db=db,
        artefact_provider=PlatformArtefacts(redis_client),
        secret_store=EncryptedSecrets(lambda: db.session, key),
        login_required=jwt_required(),
        current_owner=lambda: str(get_jwt_identity()),
    )
