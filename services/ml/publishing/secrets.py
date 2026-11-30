"""Each person's repository token, encrypted, in this service's database.

fair-publishing deposits under the person's own Zenodo account, so it needs
their personal access token whenever they publish. The platform hands the
token over once, when it is saved, and never stores it; it is kept here,
encrypted with a key that lives on this service's data volume rather than in
the database, so a copy of the database alone does not give the tokens away.
"""
import os
from datetime import datetime

import sqlalchemy as sa
from cryptography.fernet import Fernet, InvalidToken

secrets_table = sa.Table(
    "publishing_secrets",
    sa.MetaData(),
    sa.Column("owner_id", sa.String(255), primary_key=True),
    sa.Column("name", sa.String(100), primary_key=True),
    sa.Column("ciphertext", sa.Text, nullable=False),
    sa.Column("updated_at", sa.DateTime, nullable=False),
)


def encryption_key(path):
    """The key at ``path``, made on first use and readable by this user only."""
    if os.path.exists(path):
        with open(path, "rb") as handle:
            return handle.read().strip()
    os.makedirs(os.path.dirname(path), exist_ok=True)
    key = Fernet.generate_key()
    try:
        descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    except FileExistsError:
        # Another process made it first; theirs is the key.
        return encryption_key(path)
    with os.fdopen(descriptor, "wb") as handle:
        handle.write(key)
    return key


class EncryptedSecrets:
    """fair-publishing's SecretStore over the publishing_secrets table."""

    def __init__(self, session, key):
        self._session = session
        self._fernet = Fernet(key)

    def get(self, owner_id, name):
        row = self._session().execute(
            sa.select(secrets_table.c.ciphertext).where(
                secrets_table.c.owner_id == str(owner_id), secrets_table.c.name == name
            )
        ).first()
        if row is None:
            return None
        try:
            return self._fernet.decrypt(row.ciphertext.encode()).decode()
        except InvalidToken:
            # The key changed (a lost volume): the token cannot be read, so the
            # person is asked to connect again rather than shown an error.
            return None

    def set(self, owner_id, name, value):
        session = self._session()
        self._delete(session, owner_id, name)
        session.execute(
            secrets_table.insert().values(
                owner_id=str(owner_id),
                name=name,
                ciphertext=self._fernet.encrypt(value.encode()).decode(),
                updated_at=datetime.utcnow(),
            )
        )
        session.commit()

    def delete(self, owner_id, name):
        session = self._session()
        self._delete(session, owner_id, name)
        session.commit()

    @staticmethod
    def _delete(session, owner_id, name):
        session.execute(
            secrets_table.delete().where(
                secrets_table.c.owner_id == str(owner_id), secrets_table.c.name == name
            )
        )
