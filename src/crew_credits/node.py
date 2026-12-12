"""
Node Architecture (PoC simulation)
CLOUD DYNASTY CREW CREDITS Protocol Foundation v0.1
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from enum import Enum
from typing import Dict, List, Optional

from .identity import IdentityManager
from .events import EventStore, Event, EventType, canonical_json
from .contribution import ContributionRegistry
from .verification import VerificationEngine
from .ledger import FinancialLedger


class NodeType(str, Enum):
    IDENTITY = "IDENTITY"
    GOVERNANCE = "GOVERNANCE"
    VERIFICATION = "VERIFICATION"
    STORAGE = "STORAGE"
    LEDGER = "LEDGER"
    INDEXER = "INDEXER"
    AUDIT = "AUDIT"
    GATEWAY = "GATEWAY"
    FULL = "FULL"  # PoC convenience: all capabilities


@dataclass
class Node:
    """
    Simulated independent node.
    In production each node type would run as separate process/service.
    """

    node_id: str
    node_type: NodeType
    display_name: str
    identity_manager: IdentityManager = field(default_factory=IdentityManager)
    event_store: EventStore = field(default_factory=EventStore)
    contribution_registry: ContributionRegistry = field(default_factory=ContributionRegistry)
    verification_engine: Optional[VerificationEngine] = None
    ledger: FinancialLedger = field(default_factory=FinancialLedger)
    peers: List[str] = field(default_factory=list)

    def __post_init__(self):
        if self.verification_engine is None:
            self.verification_engine = VerificationEngine(self.contribution_registry)

    @classmethod
    def create(cls, node_type: NodeType, display_name: str) -> "Node":
        return cls(
            node_id=f"node-{uuid.uuid4()}",
            node_type=node_type,
            display_name=display_name,
        )

    def sign_and_append(
        self,
        event: Event,
        actor_did: str,
    ) -> Event:
        """Sign event with actor key and append to local store."""
        message = canonical_json(event.unsigned_payload())
        signature = self.identity_manager.sign(actor_did, message)
        event.signature = signature.hex()
        # Verify before append
        if not self.identity_manager.verify(actor_did, message, signature):
            raise ValueError("Signature verification failed before append")
        return self.event_store.append(event)

    def replicate_event(self, event: Event) -> bool:
        """
        Accept an event from a peer (simplified).
        In real system would validate signature, sequence, hash chain, etc.
        """
        try:
            # For PoC we re-validate basic integrity
            if event.payload_hash != event.compute_payload_hash():
                return False
            # Append if sequence is next (simplified single-node view)
            if event.sequence == self.event_store.sequence + 1:
                self.event_store.append(event)
                return True
            return False
        except Exception:
            return False

    def health(self) -> dict:
        return {
            "node_id": self.node_id,
            "node_type": self.node_type.value,
            "display_name": self.display_name,
            "event_count": len(self.event_store.all_events()),
            "chain_valid": self.event_store.verify_chain(),
            "identity_count": len(self.identity_manager.list_identities()),
            "contribution_count": len(self.contribution_registry.list_contributions()),
            "peers": list(self.peers),
        }
