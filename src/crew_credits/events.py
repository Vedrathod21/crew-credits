"""
Event Protocol Layer (PoC)
Signed, hash-chained protocol events.
CLOUD DYNASTY CREW CREDITS Protocol Foundation v0.1
"""

from __future__ import annotations

import hashlib
import json
import uuid
from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def canonical_json(data: dict) -> bytes:
    """Deterministic JSON for hashing and signing."""
    return json.dumps(data, sort_keys=True, separators=(",", ":")).encode("utf-8")


class EventType(str, Enum):
    IDENTITY_REGISTERED = "IDENTITY_REGISTERED"
    ORGANIZATION_REGISTERED = "ORGANIZATION_REGISTERED"
    PROJECT_CREATED = "PROJECT_CREATED"
    MEMBER_ADDED = "MEMBER_ADDED"
    CONTRIBUTION_SUBMITTED = "CONTRIBUTION_SUBMITTED"
    EVIDENCE_ATTACHED = "EVIDENCE_ATTACHED"
    REVIEW_SUBMITTED = "REVIEW_SUBMITTED"
    CONTRIBUTION_VERIFIED = "CONTRIBUTION_VERIFIED"
    CONTRIBUTION_REJECTED = "CONTRIBUTION_REJECTED"
    AGREEMENT_RECORDED = "AGREEMENT_RECORDED"
    CREDIT_ISSUED = "CREDIT_ISSUED"
    REWARD_OBLIGATION = "REWARD_OBLIGATION"
    PAYMENT_RECORDED = "PAYMENT_RECORDED"
    DISPUTE_OPENED = "DISPUTE_OPENED"
    GOVERNANCE_PROPOSAL = "GOVERNANCE_PROPOSAL"


@dataclass
class Event:
    event_id: str
    event_type: str
    schema_version: str
    project_id: Optional[str]
    actor_did: str
    sequence: int
    timestamp: str
    payload: Dict[str, Any]
    payload_hash: str
    previous_event_hash: Optional[str]
    signature: Optional[str] = None
    evidence_refs: List[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        d = asdict(self)
        return d

    def unsigned_payload(self) -> dict:
        """Fields that are signed (exclude signature itself)."""
        return {
            "event_id": self.event_id,
            "event_type": self.event_type,
            "schema_version": self.schema_version,
            "project_id": self.project_id,
            "actor_did": self.actor_did,
            "sequence": self.sequence,
            "timestamp": self.timestamp,
            "payload": self.payload,
            "payload_hash": self.payload_hash,
            "previous_event_hash": self.previous_event_hash,
            "evidence_refs": self.evidence_refs,
        }

    def compute_payload_hash(self) -> str:
        return hashlib.sha256(canonical_json(self.payload)).hexdigest()

    def compute_event_hash(self) -> str:
        return hashlib.sha256(canonical_json(self.unsigned_payload())).hexdigest()


class EventStore:
    """
    Simple append-only event store with hash chaining.
    PoC uses in-memory storage; production would use replicated ledger.
    """

    def __init__(self):
        self._events: List[Event] = []
        self._by_id: Dict[str, Event] = {}
        self._last_hash: Optional[str] = None
        self._sequence: int = 0

    @property
    def last_hash(self) -> Optional[str]:
        return self._last_hash

    @property
    def sequence(self) -> int:
        return self._sequence

    def append(self, event: Event) -> Event:
        if event.event_id in self._by_id:
            raise ValueError(f"Duplicate event_id: {event.event_id}")
        if event.previous_event_hash != self._last_hash:
            raise ValueError("Hash chain broken: previous_event_hash mismatch")
        if event.sequence != self._sequence + 1:
            raise ValueError(
                f"Sequence mismatch: expected {self._sequence + 1}, got {event.sequence}"
            )

        self._events.append(event)
        self._by_id[event.event_id] = event
        self._last_hash = event.compute_event_hash()
        self._sequence = event.sequence
        return event

    def get(self, event_id: str) -> Optional[Event]:
        return self._by_id.get(event_id)

    def all_events(self) -> List[Event]:
        return list(self._events)

    def events_for_project(self, project_id: str) -> List[Event]:
        return [e for e in self._events if e.project_id == project_id]

    def verify_chain(self) -> bool:
        """Recompute and verify the entire hash chain."""
        prev = None
        for i, event in enumerate(self._events):
            if event.previous_event_hash != prev:
                return False
            if event.sequence != i + 1:
                return False
            expected_hash = event.compute_payload_hash()
            if event.payload_hash != expected_hash:
                return False
            prev = event.compute_event_hash()
        return True

    def create_event(
        self,
        event_type: EventType,
        actor_did: str,
        payload: dict,
        project_id: Optional[str] = None,
        evidence_refs: Optional[List[str]] = None,
        schema_version: str = "0.1.0",
    ) -> Event:
        """Factory for a new event ready to be signed and appended."""
        self._sequence  # ensure we know current
        next_seq = self._sequence + 1
        event_id = str(uuid.uuid4())
        payload_hash = hashlib.sha256(canonical_json(payload)).hexdigest()
        return Event(
            event_id=event_id,
            event_type=event_type.value if isinstance(event_type, EventType) else event_type,
            schema_version=schema_version,
            project_id=project_id,
            actor_did=actor_did,
            sequence=next_seq,
            timestamp=_utc_now(),
            payload=payload,
            payload_hash=payload_hash,
            previous_event_hash=self._last_hash,
            evidence_refs=evidence_refs or [],
        )
