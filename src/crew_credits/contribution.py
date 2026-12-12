"""
Contribution & Evidence Registry (PoC)
CLOUD DYNASTY CREW CREDITS Protocol Foundation v0.1
"""

from __future__ import annotations

import hashlib
import uuid
from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone
from enum import Enum
from typing import Dict, List, Optional, Any


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class ContributionStatus(str, Enum):
    DRAFT = "DRAFT"
    SUBMITTED = "SUBMITTED"
    UNDER_REVIEW = "UNDER_REVIEW"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    APPEALED = "APPEALED"
    FINAL = "FINAL"


@dataclass
class Evidence:
    evidence_id: str
    contribution_id: str
    filename: str
    content_hash: str  # SHA-256 of the file bytes
    media_type: str
    size_bytes: int
    uploaded_by: str
    uploaded_at: str
    description: str = ""
    metadata: Dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict:
        return asdict(self)

    @staticmethod
    def hash_content(content: bytes) -> str:
        return hashlib.sha256(content).hexdigest()


@dataclass
class Contribution:
    contribution_id: str
    project_id: str
    contributor_did: str
    role: str
    title: str
    description: str
    status: str
    created_at: str
    updated_at: str
    evidence_ids: List[str] = field(default_factory=list)
    department: Optional[str] = None
    version: int = 1
    metadata: Dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict:
        return asdict(self)


class ContributionRegistry:
    """In-memory contribution and evidence registry for PoC."""

    def __init__(self):
        self._contributions: Dict[str, Contribution] = {}
        self._evidence: Dict[str, Evidence] = {}
        self._projects: Dict[str, dict] = {}

    def create_project(
        self,
        title: str,
        organization_id: str,
        created_by: str,
        description: str = "",
    ) -> dict:
        project_id = f"proj-{uuid.uuid4()}"
        project = {
            "project_id": project_id,
            "title": title,
            "organization_id": organization_id,
            "created_by": created_by,
            "description": description,
            "created_at": _utc_now(),
            "status": "ACTIVE",
            "members": [],
        }
        self._projects[project_id] = project
        return project

    def get_project(self, project_id: str) -> Optional[dict]:
        return self._projects.get(project_id)

    def add_member(self, project_id: str, did: str, role: str) -> None:
        project = self._projects.get(project_id)
        if not project:
            raise ValueError(f"Project not found: {project_id}")
        project["members"].append({"did": did, "role": role, "joined_at": _utc_now()})

    def submit_contribution(
        self,
        project_id: str,
        contributor_did: str,
        role: str,
        title: str,
        description: str,
        department: Optional[str] = None,
        metadata: Optional[dict] = None,
    ) -> Contribution:
        if project_id not in self._projects:
            raise ValueError(f"Project not found: {project_id}")
        cid = f"contrib-{uuid.uuid4()}"
        now = _utc_now()
        contrib = Contribution(
            contribution_id=cid,
            project_id=project_id,
            contributor_did=contributor_did,
            role=role,
            title=title,
            description=description,
            status=ContributionStatus.SUBMITTED.value,
            created_at=now,
            updated_at=now,
            department=department,
            metadata=metadata or {},
        )
        self._contributions[cid] = contrib
        return contrib

    def attach_evidence(
        self,
        contribution_id: str,
        filename: str,
        content: bytes,
        media_type: str,
        uploaded_by: str,
        description: str = "",
    ) -> Evidence:
        contrib = self._contributions.get(contribution_id)
        if not contrib:
            raise ValueError(f"Contribution not found: {contribution_id}")
        eid = f"ev-{uuid.uuid4()}"
        content_hash = Evidence.hash_content(content)
        evidence = Evidence(
            evidence_id=eid,
            contribution_id=contribution_id,
            filename=filename,
            content_hash=content_hash,
            media_type=media_type,
            size_bytes=len(content),
            uploaded_by=uploaded_by,
            uploaded_at=_utc_now(),
            description=description,
        )
        self._evidence[eid] = evidence
        contrib.evidence_ids.append(eid)
        contrib.updated_at = _utc_now()
        return evidence

    def get_contribution(self, contribution_id: str) -> Optional[Contribution]:
        return self._contributions.get(contribution_id)

    def get_evidence(self, evidence_id: str) -> Optional[Evidence]:
        return self._evidence.get(evidence_id)

    def list_contributions(self, project_id: Optional[str] = None) -> List[Contribution]:
        if project_id:
            return [c for c in self._contributions.values() if c.project_id == project_id]
        return list(self._contributions.values())

    def update_status(self, contribution_id: str, status: ContributionStatus) -> Contribution:
        contrib = self._contributions.get(contribution_id)
        if not contrib:
            raise ValueError(f"Contribution not found: {contribution_id}")
        contrib.status = status.value
        contrib.updated_at = _utc_now()
        return contrib
