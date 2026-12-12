"""
Independent Verification Engine (PoC)
CLOUD DYNASTY CREW CREDITS Protocol Foundation v0.1
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone
from enum import Enum
from typing import Dict, List, Optional, Set

from .contribution import ContributionRegistry, ContributionStatus


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class ReviewDecision(str, Enum):
    APPROVE = "APPROVE"
    REJECT = "REJECT"
    ABSTAIN = "ABSTAIN"


@dataclass
class Review:
    review_id: str
    contribution_id: str
    reviewer_did: str
    decision: str
    comments: str
    created_at: str
    conflict_declared: bool = False

    def to_dict(self) -> dict:
        return asdict(self)


class VerificationEngine:
    """
    Configurable independent verification.
    Default policy (example): 3 reviewers, 2 approvals required.
    Conflict-of-interest: reviewer cannot be the contributor.
    """

    def __init__(
        self,
        registry: ContributionRegistry,
        required_approvals: int = 2,
        max_reviewers: int = 3,
    ):
        self.registry = registry
        self.required_approvals = required_approvals
        self.max_reviewers = max_reviewers
        self._reviews: Dict[str, List[Review]] = {}  # contribution_id -> reviews
        self._reviewer_set: Dict[str, Set[str]] = {}  # contribution_id -> set of reviewer dids

    def assign_reviewers(
        self, contribution_id: str, reviewer_dids: List[str]
    ) -> None:
        contrib = self.registry.get_contribution(contribution_id)
        if not contrib:
            raise ValueError(f"Contribution not found: {contribution_id}")
        for did in reviewer_dids:
            if did == contrib.contributor_did:
                raise ValueError("Conflict of interest: contributor cannot review own work")
        if contribution_id not in self._reviewer_set:
            self._reviewer_set[contribution_id] = set()
        self._reviewer_set[contribution_id].update(reviewer_dids)
        self.registry.update_status(contribution_id, ContributionStatus.UNDER_REVIEW)

    def submit_review(
        self,
        contribution_id: str,
        reviewer_did: str,
        decision: ReviewDecision,
        comments: str = "",
        conflict_declared: bool = False,
    ) -> Review:
        contrib = self.registry.get_contribution(contribution_id)
        if not contrib:
            raise ValueError(f"Contribution not found: {contribution_id}")
        if reviewer_did == contrib.contributor_did:
            raise ValueError("Conflict of interest: cannot review own contribution")
        if conflict_declared:
            raise ValueError("Reviewer declared conflict of interest")

        review = Review(
            review_id=f"rev-{uuid.uuid4()}",
            contribution_id=contribution_id,
            reviewer_did=reviewer_did,
            decision=decision.value,
            comments=comments,
            created_at=_utc_now(),
            conflict_declared=conflict_declared,
        )
        if contribution_id not in self._reviews:
            self._reviews[contribution_id] = []
        # Prevent duplicate reviews from same reviewer
        existing = [r for r in self._reviews[contribution_id] if r.reviewer_did == reviewer_did]
        if existing:
            raise ValueError(f"Reviewer {reviewer_did} already submitted a review")
        self._reviews[contribution_id].append(review)
        self._evaluate(contribution_id)
        return review

    def _evaluate(self, contribution_id: str) -> None:
        reviews = self._reviews.get(contribution_id, [])
        approvals = sum(1 for r in reviews if r.decision == ReviewDecision.APPROVE.value)
        rejections = sum(1 for r in reviews if r.decision == ReviewDecision.REJECT.value)

        if approvals >= self.required_approvals:
            self.registry.update_status(contribution_id, ContributionStatus.APPROVED)
        elif rejections >= self.required_approvals:
            self.registry.update_status(contribution_id, ContributionStatus.REJECTED)

    def get_reviews(self, contribution_id: str) -> List[Review]:
        return list(self._reviews.get(contribution_id, []))

    def get_status_summary(self, contribution_id: str) -> dict:
        contrib = self.registry.get_contribution(contribution_id)
        reviews = self.get_reviews(contribution_id)
        return {
            "contribution_id": contribution_id,
            "status": contrib.status if contrib else None,
            "review_count": len(reviews),
            "approvals": sum(1 for r in reviews if r.decision == ReviewDecision.APPROVE.value),
            "rejections": sum(1 for r in reviews if r.decision == ReviewDecision.REJECT.value),
            "required_approvals": self.required_approvals,
        }
