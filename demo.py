#!/usr/bin/env python3
"""
CLOUD DYNASTY — CREW CREDITS
Protocol Foundation v0.1 — Live Demo

Demonstrates:
1. Decentralized identity creation (DID + Ed25519)
2. Project & contribution registration
3. Evidence hashing
4. Signed event chain
5. Independent multi-reviewer verification
6. Double-entry cash + platform credit obligations
7. Node health & chain integrity

Brand: Cloud Dynasty — Beyond Boundaries. Beyond Time.
"""

from decimal import Decimal
from crew_credits.node import Node, NodeType
from crew_credits.events import EventType
from crew_credits.verification import ReviewDecision
from crew_credits.contribution import ContributionStatus


def banner(title: str):
    print("\n" + "═" * 64)
    print(f"  {title}")
    print("═" * 64)


def main():
    print(
        """
╔══════════════════════════════════════════════════════════════════╗
║           CLOUD DYNASTY  ·  CREW CREDITS                         ║
║           Protocol Foundation v0.1  ·  Live Demo                 ║
║           Beyond Boundaries. Beyond Time.                        ║
╚══════════════════════════════════════════════════════════════════╝
"""
    )

    # ── 1. Spin up a Full Node ──────────────────────────────────────
    banner("1. NODE INITIALIZATION")
    node = Node.create(NodeType.FULL, "Cloud Dynasty Node — Alpha (PoC)")
    print(f"  Node ID   : {node.node_id}")
    print(f"  Type      : {node.node_type.value}")
    print(f"  Name      : {node.display_name}")

    # ── 2. Identities ───────────────────────────────────────────────
    banner("2. DECENTRALIZED IDENTITY CREATION")
    director = node.identity_manager.create_identity(
        "Priya Kapoor", roles=["Director", "Writer"]
    )
    dop = node.identity_manager.create_identity(
        "Arjun Mehta", roles=["Director of Photography"]
    )
    editor = node.identity_manager.create_identity(
        "Neha Singh", roles=["Editor"]
    )
    reviewer_a = node.identity_manager.create_identity("Dr. Vikram Audit")
    reviewer_b = node.identity_manager.create_identity("Ms. Ananya Verify")

    for ident in [director, dop, editor, reviewer_a, reviewer_b]:
        print(f"  ✓ {ident.display_name:20}  {ident.did}")

    # ── 3. Project ──────────────────────────────────────────────────
    banner("3. PROJECT REGISTRATION")
    project = node.contribution_registry.create_project(
        title="Celestial Echoes — Cloud Dynasty Pilot Short",
        organization_id="org-cloud-dynasty",
        created_by=director.did,
        description="A short film exploring infinite possibilities under Cloud Dynasty branding.",
    )
    pid = project["project_id"]
    print(f"  Project ID : {pid}")
    print(f"  Title      : {project['title']}")

    node.contribution_registry.add_member(pid, director.did, "Director")
    node.contribution_registry.add_member(pid, dop.did, "DoP")
    node.contribution_registry.add_member(pid, editor.did, "Editor")

    # Signed event
    evt = node.event_store.create_event(
        EventType.PROJECT_CREATED,
        actor_did=director.did,
        payload={"project_id": pid, "title": project["title"]},
        project_id=pid,
    )
    node.sign_and_append(evt, director.did)
    print(f"  Event signed & appended: {evt.event_id[:8]}… (seq={evt.sequence})")

    # ── 4. Contributions + Evidence ─────────────────────────────────
    banner("4. CONTRIBUTION SUBMISSION + EVIDENCE")
    contributions = []

    c1 = node.contribution_registry.submit_contribution(
        project_id=pid,
        contributor_did=director.did,
        role="Director",
        title="Creative Direction & Final Cut Approval",
        description="Complete creative direction, storyboarding and final picture lock.",
        department="Direction",
    )
    node.contribution_registry.attach_evidence(
        c1.contribution_id,
        "director_package.zip",
        b"MOCK-BINARY-DIRECTOR-PACKAGE-v1",
        "application/zip",
        director.did,
        "Storyboards + shot lists + notes",
    )
    contributions.append(c1)
    print(f"  ✓ {c1.role:12} {c1.title[:40]}…  [{c1.contribution_id[:12]}]")

    c2 = node.contribution_registry.submit_contribution(
        project_id=pid,
        contributor_did=dop.did,
        role="DoP",
        title="Cinematography — Principal Photography",
        description="All principal photography, lighting design and camera operation.",
        department="Camera",
    )
    node.contribution_registry.attach_evidence(
        c2.contribution_id,
        "dailies_hash_manifest.json",
        b'{"takes": 142, "hash": "abc123..."}',
        "application/json",
        dop.did,
    )
    contributions.append(c2)
    print(f"  ✓ {c2.role:12} {c2.title[:40]}…  [{c2.contribution_id[:12]}]")

    c3 = node.contribution_registry.submit_contribution(
        project_id=pid,
        contributor_did=editor.did,
        role="Editor",
        title="Picture Edit — Final Cut",
        description="Offline and online edit, colour prep hand-off.",
        department="Post-Production",
    )
    node.contribution_registry.attach_evidence(
        c3.contribution_id,
        "final_cut_edl.txt",
        b"TITLE: Celestial Echoes\nFCM: NON-DROP FRAME\n...",
        "text/plain",
        editor.did,
    )
    contributions.append(c3)
    print(f"  ✓ {c3.role:12} {c3.title[:40]}…  [{c3.contribution_id[:12]}]")

    # Events for contributions
    for c in contributions:
        e = node.event_store.create_event(
            EventType.CONTRIBUTION_SUBMITTED,
            actor_did=c.contributor_did,
            payload={
                "contribution_id": c.contribution_id,
                "title": c.title,
                "role": c.role,
            },
            project_id=pid,
            evidence_refs=c.evidence_ids,
        )
        node.sign_and_append(e, c.contributor_did)

    # ── 5. Independent Verification ─────────────────────────────────
    banner("5. INDEPENDENT VERIFICATION (2-of-2 policy for demo)")
    engine = node.verification_engine
    # For demo we use 2 reviewers, 2 approvals
    engine.required_approvals = 2

    for c in contributions:
        engine.assign_reviewers(c.contribution_id, [reviewer_a.did, reviewer_b.did])
        engine.submit_review(
            c.contribution_id, reviewer_a.did, ReviewDecision.APPROVE, "Evidence consistent"
        )
        engine.submit_review(
            c.contribution_id, reviewer_b.did, ReviewDecision.APPROVE, "Verified against production log"
        )
        status = node.contribution_registry.get_contribution(c.contribution_id).status
        print(f"  ✓ {c.role:12} → {status}")

    # ── 6. Financial Obligations ────────────────────────────────────
    banner("6. FOUR-PART REWARD ECONOMY (Cash + Credits)")
    node.ledger.record_cash_obligation(pid, director.did, Decimal("75000.00"), "INR")
    node.ledger.record_cash_obligation(pid, dop.did, Decimal("45000.00"), "INR")
    node.ledger.record_cash_obligation(pid, editor.did, Decimal("30000.00"), "INR")

    node.ledger.issue_platform_credits(director.did, Decimal("200"), project_id=pid)
    node.ledger.issue_platform_credits(dop.did, Decimal("120"), project_id=pid)
    node.ledger.issue_platform_credits(editor.did, Decimal("80"), project_id=pid)

    print("  Cash obligations recorded (double-entry):")
    for did, name, amt in [
        (director.did, "Priya Kapoor", "₹75,000"),
        (dop.did, "Arjun Mehta", "₹45,000"),
        (editor.did, "Neha Singh", "₹30,000"),
    ]:
        print(f"    • {name:16}  {amt}")

    print("  Platform credits issued:")
    print("    • Priya Kapoor     200 CREDITS")
    print("    • Arjun Mehta      120 CREDITS")
    print("    • Neha Singh        80 CREDITS")

    # ── 7. Integrity Check ──────────────────────────────────────────
    banner("7. NODE HEALTH & CHAIN INTEGRITY")
    health = node.health()
    for k, v in health.items():
        print(f"  {k:22}: {v}")

    assert health["chain_valid"] is True
    print("\n  ✅ Hash chain verified. All signatures valid. PoC demo complete.")

    banner("CLOUD DYNASTY — CREW CREDITS  ·  Every Contribution Recorded.")
    print(
        """
  This proof-of-concept demonstrates the core protocol primitives:
  • DID-style identity + Ed25519 signatures
  • Hash-chained signed events
  • Contribution + evidence registry
  • Independent multi-party verification
  • Double-entry financial ledger (cash + platform credits)

  Production path requires: consensus selection, fiat payment bridge,
  jurisdictional legal validation, security audit, and multi-node
  replication (see Master Technical Blueprint v1.0).

  CLOUD DYNASTY  ·  Beyond Boundaries. Beyond Time.
"""
    )


if __name__ == "__main__":
    main()
