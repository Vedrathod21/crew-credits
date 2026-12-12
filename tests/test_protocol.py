"""
CLOUD DYNASTY — CREW CREDITS
Protocol Foundation v0.1 — Automated Test Suite
"""

import pytest
from decimal import Decimal
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

from crew_credits.identity import IdentityManager
from crew_credits.events import EventStore, EventType, canonical_json
from crew_credits.contribution import ContributionRegistry, ContributionStatus, Evidence
from crew_credits.verification import VerificationEngine, ReviewDecision
from crew_credits.node import Node, NodeType
from crew_credits.ledger import FinancialLedger, RewardCategory


@pytest.fixture
def identity_mgr():
    return IdentityManager()


@pytest.fixture
def node():
    return Node.create(NodeType.FULL, "Cloud Dynasty PoC Node Alpha")


def test_identity_create_and_sign(identity_mgr):
    ident = identity_mgr.create_identity("Aarav Sharma", roles=["Cinematographer"])
    assert ident.did.startswith("did:crew:")
    assert ident.display_name == "Aarav Sharma"
    msg = b"contribution claim"
    sig = identity_mgr.sign(ident.did, msg)
    assert identity_mgr.verify(ident.did, msg, sig) is True
    assert identity_mgr.verify(ident.did, b"tampered", sig) is False


def test_event_hash_chain(node):
    alice = node.identity_manager.create_identity("Alice")
    store = node.event_store

    e1 = store.create_event(
        EventType.IDENTITY_REGISTERED,
        actor_did=alice.did,
        payload={"did": alice.did, "name": alice.display_name},
    )
    node.sign_and_append(e1, alice.did)

    e2 = store.create_event(
        EventType.PROJECT_CREATED,
        actor_did=alice.did,
        payload={"title": "Feature Film X"},
        project_id="proj-demo",
    )
    node.sign_and_append(e2, alice.did)

    assert store.verify_chain() is True
    assert store.sequence == 2
    assert len(store.all_events()) == 2


def test_contribution_and_evidence(node):
    alice = node.identity_manager.create_identity("Alice Director")
    project = node.contribution_registry.create_project(
        title="Demo Short Film",
        organization_id="org-cd",
        created_by=alice.did,
    )
    node.contribution_registry.add_member(project["project_id"], alice.did, "Director")

    contrib = node.contribution_registry.submit_contribution(
        project_id=project["project_id"],
        contributor_did=alice.did,
        role="Director",
        title="Direction & Storyboarding",
        description="Complete directorial work for Act 1",
        department="Direction",
    )
    assert contrib.status == ContributionStatus.SUBMITTED.value

    evidence_content = b"storyboard-v1.pdf binary content mock"
    ev = node.contribution_registry.attach_evidence(
        contribution_id=contrib.contribution_id,
        filename="storyboard-v1.pdf",
        content=evidence_content,
        media_type="application/pdf",
        uploaded_by=alice.did,
        description="Final storyboard package",
    )
    assert ev.content_hash == Evidence.hash_content(evidence_content)
    assert ev.evidence_id in contrib.evidence_ids


def test_verification_flow(node):
    alice = node.identity_manager.create_identity("Alice")
    bob = node.identity_manager.create_identity("Bob Reviewer")
    carol = node.identity_manager.create_identity("Carol Reviewer")
    dave = node.identity_manager.create_identity("Dave Reviewer")

    project = node.contribution_registry.create_project(
        "Test Project", "org-1", alice.did
    )
    contrib = node.contribution_registry.submit_contribution(
        project["project_id"], alice.did, "Editor", "Final Cut", "Editing work"
    )

    engine = node.verification_engine
    engine.assign_reviewers(contrib.contribution_id, [bob.did, carol.did, dave.did])

    # Conflict check
    with pytest.raises(ValueError, match="Conflict of interest"):
        engine.submit_review(contrib.contribution_id, alice.did, ReviewDecision.APPROVE)

    engine.submit_review(contrib.contribution_id, bob.did, ReviewDecision.APPROVE, "Looks good")
    engine.submit_review(contrib.contribution_id, carol.did, ReviewDecision.APPROVE, "Verified")

    summary = engine.get_status_summary(contrib.contribution_id)
    assert summary["approvals"] == 2
    assert summary["status"] == ContributionStatus.APPROVED.value


def test_double_entry_ledger():
    ledger = FinancialLedger()
    did = "did:crew:test"
    project_id = "proj-1"

    e1 = ledger.record_cash_obligation(project_id, did, Decimal("10000.00"), "INR")
    assert e1.category == RewardCategory.CASH.value

    e2 = ledger.record_payment(did, Decimal("10000.00"), "INR", reference="TXN-001", project_id=project_id)
    assert ledger.is_balanced()
    assert len(ledger.entries_for_contributor(did)) == 2

    credits = ledger.issue_platform_credits(did, Decimal("50"), project_id=project_id)
    assert credits.currency == "CREDIT"
    assert ledger.balance_of(f"liability:credits:{did}") == Decimal("-50")


def test_full_end_to_end(node):
    """Simulate a complete contribution lifecycle on one node."""
    # Identities
    director = node.identity_manager.create_identity("Priya Kapoor", roles=["Director"])
    reviewer1 = node.identity_manager.create_identity("Raj Verifier")
    reviewer2 = node.identity_manager.create_identity("Sana Auditor")

    # Project
    project = node.contribution_registry.create_project(
        title="Celestial Short — Cloud Dynasty Pilot",
        organization_id="org-cloud-dynasty",
        created_by=director.did,
        description="Pilot production under Cloud Dynasty branding",
    )
    pid = project["project_id"]
    node.contribution_registry.add_member(pid, director.did, "Director")

    # Event: project created
    evt = node.event_store.create_event(
        EventType.PROJECT_CREATED,
        actor_did=director.did,
        payload={"project_id": pid, "title": project["title"]},
        project_id=pid,
    )
    node.sign_and_append(evt, director.did)

    # Contribution
    contrib = node.contribution_registry.submit_contribution(
        project_id=pid,
        contributor_did=director.did,
        role="Director",
        title="Creative Direction",
        description="Full creative direction and final approval of cut",
        department="Direction",
    )

    # Evidence
    node.contribution_registry.attach_evidence(
        contrib.contribution_id,
        "director_notes.md",
        b"# Director Notes\nFinal creative decisions...",
        "text/markdown",
        director.did,
    )

    # Event: contribution submitted
    evt2 = node.event_store.create_event(
        EventType.CONTRIBUTION_SUBMITTED,
        actor_did=director.did,
        payload={
            "contribution_id": contrib.contribution_id,
            "title": contrib.title,
            "role": contrib.role,
        },
        project_id=pid,
        evidence_refs=contrib.evidence_ids,
    )
    node.sign_and_append(evt2, director.did)

    # Verification
    engine = node.verification_engine
    engine.assign_reviewers(contrib.contribution_id, [reviewer1.did, reviewer2.did])
    engine.submit_review(contrib.contribution_id, reviewer1.did, ReviewDecision.APPROVE)
    engine.submit_review(contrib.contribution_id, reviewer2.did, ReviewDecision.APPROVE)

    assert node.contribution_registry.get_contribution(contrib.contribution_id).status == "APPROVED"

    # Financial
    node.ledger.record_cash_obligation(pid, director.did, Decimal("25000.00"))
    node.ledger.issue_platform_credits(director.did, Decimal("100"), project_id=pid)

    # Health
    health = node.health()
    assert health["chain_valid"] is True
    assert health["event_count"] >= 2
    assert health["contribution_count"] == 1
    assert health["identity_count"] == 3


def test_signature_tamper_detection(node):
    alice = node.identity_manager.create_identity("Alice")
    evt = node.event_store.create_event(
        EventType.IDENTITY_REGISTERED,
        actor_did=alice.did,
        payload={"did": alice.did},
    )
    node.sign_and_append(evt, alice.did)

    # Tamper payload after signing
    evt.payload["did"] = "did:crew:tampered"
    message = canonical_json(evt.unsigned_payload())
    # Original signature should no longer verify
    original_sig = bytes.fromhex(evt.signature)
    assert node.identity_manager.verify(alice.did, message, original_sig) is False
