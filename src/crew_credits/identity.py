"""
Layer 1 — Identity Layer (PoC)
Decentralized Identifier (DID) style identities using Ed25519.
CLOUD DYNASTY CREW CREDITS Protocol Foundation v0.1
"""

from __future__ import annotations

import json
import uuid
from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone
from typing import Dict, Optional, List

from cryptography.hazmat.primitives.asymmetric.ed25519 import (
    Ed25519PrivateKey,
    Ed25519PublicKey,
)
from cryptography.hazmat.primitives import serialization
from cryptography.exceptions import InvalidSignature


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


@dataclass
class ContributorIdentity:
    """Represents a contributor DID and associated keys."""

    did: str
    public_key_pem: str
    display_name: str
    created_at: str
    organization_id: Optional[str] = None
    roles: List[str] = field(default_factory=list)
    metadata: Dict = field(default_factory=dict)

    def to_dict(self) -> dict:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: dict) -> "ContributorIdentity":
        return cls(**data)


class IdentityManager:
    """
    Manages generation, storage and verification of contributor identities.
    Uses Ed25519 for signing. Private keys are kept in-memory for PoC only.
    In production, keys would be hardware-backed or user-controlled wallets.
    """

    def __init__(self):
        self._identities: Dict[str, ContributorIdentity] = {}
        self._private_keys: Dict[str, Ed25519PrivateKey] = {}

    def create_identity(
        self,
        display_name: str,
        organization_id: Optional[str] = None,
        roles: Optional[List[str]] = None,
    ) -> ContributorIdentity:
        """Generate a new DID + keypair."""
        private_key = Ed25519PrivateKey.generate()
        public_key = private_key.public_key()

        public_pem = public_key.public_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PublicFormat.SubjectPublicKeyInfo,
        ).decode("utf-8")

        did = f"did:crew:{uuid.uuid4()}"
        identity = ContributorIdentity(
            did=did,
            public_key_pem=public_pem,
            display_name=display_name,
            created_at=_utc_now(),
            organization_id=organization_id,
            roles=roles or [],
        )

        self._identities[did] = identity
        self._private_keys[did] = private_key
        return identity

    def get_identity(self, did: str) -> Optional[ContributorIdentity]:
        return self._identities.get(did)

    def list_identities(self) -> List[ContributorIdentity]:
        return list(self._identities.values())

    def sign(self, did: str, message: bytes) -> bytes:
        """Sign a message with the private key of the DID."""
        if did not in self._private_keys:
            raise ValueError(f"No private key for DID: {did}")
        return self._private_keys[did].sign(message)

    def verify(self, did: str, message: bytes, signature: bytes) -> bool:
        """Verify a signature against the public key of the DID."""
        identity = self._identities.get(did)
        if not identity:
            return False
        try:
            public_key = serialization.load_pem_public_key(
                identity.public_key_pem.encode("utf-8")
            )
            if not isinstance(public_key, Ed25519PublicKey):
                return False
            public_key.verify(signature, message)
            return True
        except (InvalidSignature, ValueError, TypeError):
            return False

    def export_public_registry(self) -> List[dict]:
        """Export public identity data (no private keys)."""
        return [i.to_dict() for i in self._identities.values()]
