/**
 * CLOUD DYNASTY — CREW CREDITS
 * Protocol Foundation v0.1 + v2.0 Evolution Automated Test Suite
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  IdentityManager,
  IdentityStatus,
  EventType,
  canonicalJson,
  ContributionStatus,
  Evidence,
  ReviewDecision,
  Node,
  NodeCluster,
  NodeType,
  FinancialLedger,
  RewardCategory,
  AgreementType,
  RightsCategory,
  generateOfficialCreditRoll,
  runDemo,
} from "../src/crew_credits/index.js";

test("identity create, sign, rotate, and revoke", () => {
  const identityMgr = new IdentityManager();
  const ident = identityMgr.createIdentity("Aarav Sharma", null, [
    "Cinematographer",
  ]);
  assert.ok(ident.did.startsWith("did:crew:"));
  assert.equal(ident.display_name, "Aarav Sharma");
  assert.equal(ident.key_version, 1);

  const msg = Buffer.from("contribution claim");
  const sig1 = identityMgr.sign(ident.did, msg);
  assert.equal(identityMgr.verify(ident.did, msg, sig1), true);
  assert.equal(
    identityMgr.verify(ident.did, Buffer.from("tampered"), sig1),
    false
  );

  // Key rotation invalidates active verification with old key unless allowHistoricalKeys=true
  identityMgr.rotateKey(ident.did, "Scheduled rotation");
  assert.equal(ident.key_version, 2);
  assert.equal(identityMgr.verify(ident.did, msg, sig1, false), false);
  assert.equal(identityMgr.verify(ident.did, msg, sig1, true), true);

  const sig2 = identityMgr.sign(ident.did, msg);
  assert.equal(identityMgr.verify(ident.did, msg, sig2), true);

  // Revocation blocks future signing and active verification
  identityMgr.revokeIdentity(ident.did, "Device decommissioned");
  assert.equal(ident.status, IdentityStatus.REVOKED);
  assert.throws(() => identityMgr.sign(ident.did, msg), /revoked/);
  assert.equal(identityMgr.verify(ident.did, msg, sig2), false);
});

test("event hash chain and multi-node forged replication rejection", () => {
  const cluster = NodeCluster.createDefault();
  const node = cluster.primary;
  const alice = node.identity_manager.createIdentity("Alice");
  const store = node.event_store;

  const e1 = store.createEvent(EventType.IDENTITY_REGISTERED, alice.did, {
    did: alice.did,
    name: alice.display_name,
  });
  node.signAndAppend(e1, alice.did);

  const e2 = store.createEvent(
    EventType.PROJECT_CREATED,
    alice.did,
    { title: "Feature Film X" },
    "proj-demo"
  );
  node.signAndAppend(e2, alice.did);

  assert.equal(store.verifyChain(), true);
  assert.equal(store.sequence, 2);

  // Sync valid events to Audit & Ledger peers
  const reports = cluster.syncPeers();
  assert.equal(reports.length, 2);
  for (const r of reports) {
    assert.equal(r.events_replicated, 2);
    assert.equal(r.peer_chain_valid, true);
  }

  // Adversarial: forged signature must be rejected by peer
  const peer = cluster.peers[0];
  const forged = peer.event_store.createEvent(
    EventType.REWARD_OBLIGATION,
    alice.did,
    { amount: "999999.00" }
  );
  forged.signature = "ab".repeat(64);
  assert.equal(peer.replicateEvent(forged, true), false);
  assert.equal(peer.event_store.sequence, 2);
});

test("contribution, evidence, and version history", () => {
  const node = Node.create(NodeType.FULL, "Cloud Dynasty PoC Node Alpha");
  const alice = node.identity_manager.createIdentity("Alice Director");
  const project = node.contribution_registry.createProject(
    "Demo Short Film",
    "org-cd",
    alice.did,
    "",
    "film-media"
  );
  node.contribution_registry.addMember(
    project.project_id,
    alice.did,
    "Director"
  );

  const contrib = node.contribution_registry.submitContribution(
    project.project_id,
    alice.did,
    "Director",
    "Direction & Storyboarding",
    "Complete directorial work for Act 1",
    "Direction"
  );
  assert.equal(contrib.status, ContributionStatus.SUBMITTED);
  assert.equal(contrib.version, 1);

  node.contribution_registry.reviseContribution(contrib.contribution_id, {
    description: "Complete directorial work for Acts 1 and 2",
  });
  assert.equal(contrib.version, 2);
  assert.equal(contrib.history.length, 2);

  const evidenceContent = Buffer.from("storyboard-v1.pdf binary content mock");
  const ev = node.contribution_registry.attachEvidence(
    contrib.contribution_id,
    "storyboard-v1.pdf",
    evidenceContent,
    "application/pdf",
    alice.did,
    "Final storyboard package"
  );
  assert.equal(ev.content_hash, Evidence.hashContent(evidenceContent));
  assert.ok(contrib.evidence_ids.includes(ev.evidence_id));
});

test("verification flow, conflict of interest, and appeals", () => {
  const node = Node.create(NodeType.FULL, "Cloud Dynasty PoC Node Alpha");
  const alice = node.identity_manager.createIdentity("Alice");
  const bob = node.identity_manager.createIdentity("Bob Reviewer");
  const carol = node.identity_manager.createIdentity("Carol Reviewer");
  const arbiter = node.identity_manager.createIdentity("Independent Arbiter");

  const project = node.contribution_registry.createProject(
    "Test Project",
    "org-1",
    alice.did
  );
  const contrib = node.contribution_registry.submitContribution(
    project.project_id,
    alice.did,
    "Editor",
    "Final Cut",
    "Editing work",
    "Post-Production"
  );

  const engine = node.verification_engine;
  engine.assignReviewers(contrib.contribution_id, [bob.did, carol.did]);

  assert.throws(
    () =>
      engine.submitReview(
        contrib.contribution_id,
        alice.did,
        ReviewDecision.APPROVE
      ),
    /Conflict of interest/
  );

  engine.submitReview(
    contrib.contribution_id,
    bob.did,
    ReviewDecision.REJECT,
    "Missing EDL"
  );
  engine.submitReview(
    contrib.contribution_id,
    carol.did,
    ReviewDecision.REJECT,
    "Incomplete timeline"
  );
  assert.equal(
    node.contribution_registry.getContribution(contrib.contribution_id)?.status,
    ContributionStatus.REJECTED
  );

  const appeal = engine.appealContribution(
    contrib.contribution_id,
    alice.did,
    "Attached complete EDL package"
  );
  assert.equal(
    node.contribution_registry.getContribution(contrib.contribution_id)?.status,
    ContributionStatus.APPEALED
  );

  // Prior reviewer cannot arbitrate appeal
  assert.throws(
    () =>
      engine.resolveAppeal(
        contrib.contribution_id,
        appeal.appeal_id,
        bob.did,
        ContributionStatus.APPROVED
      ),
    /prior reviewer/
  );

  engine.resolveAppeal(
    contrib.contribution_id,
    appeal.appeal_id,
    arbiter.did,
    ContributionStatus.APPROVED,
    "EDL verified on appeal"
  );
  assert.equal(
    node.contribution_registry.getContribution(contrib.contribution_id)?.status,
    ContributionStatus.APPROVED
  );

  const roll = generateOfficialCreditRoll(
    project.project_id,
    node.contribution_registry,
    node.identity_manager,
    engine
  );
  assert.equal(roll.verified_count, 1);
  assert.ok(roll.formatted_text.includes("Alice"));
});

test("double-entry ledger: overpayment cap, idempotency, reversals, royalties, revshare", () => {
  const ledger = new FinancialLedger();
  const did = "did:crew:test";
  const projectId = "proj-1";

  const e1 = ledger.recordCashObligation(projectId, did, "10000.00", "INR");
  assert.equal(e1.category, RewardCategory.CASH);
  assert.equal(ledger.payableBalance(did, "INR"), "10000.00");

  // Overpayment must be blocked
  assert.throws(
    () => ledger.recordPayment(did, "15000.00", "INR", "TXN-OVER", projectId),
    /Overpayment blocked/
  );

  // Idempotent settlement
  ledger.recordPayment(did, "10000.00", "INR", "TXN-001", projectId, "idem-1");
  assert.throws(
    () =>
      ledger.recordPayment(
        did,
        "1.00",
        "INR",
        "TXN-DUP",
        projectId,
        "idem-1",
        false
      ),
    /idempotency/
  );
  assert.equal(ledger.payableBalance(did, "INR"), "0.00");

  // Credits stay separate from INR cash
  const credits = ledger.issuePlatformCredits(did, "50", projectId);
  assert.equal(credits.currency, "CREDIT");
  assert.equal(ledger.balanceOf(`liability:credits:${did}`), "-50.00");

  // Royalties & Revenue Share
  const roy = ledger.recordRoyaltyDistribution(
    projectId,
    "agr-1",
    "100000.00",
    "20000.00",
    "INR",
    [{ contributor_did: did, percentage: 10 }]
  );
  assert.equal(roy[0].amount, "8000.00");
  assert.equal(roy[0].category, RewardCategory.ROYALTY);

  const revShare = ledger.recordRevenueShareDistribution(
    projectId,
    "Net Pool",
    "50000.00",
    "INR",
    [{ contributor_did: did, share_percentage: 20 }]
  );
  assert.equal(revShare[0].amount, "10000.00");
  assert.equal(revShare[0].category, RewardCategory.REVENUE_SHARE);

  // Reversal creates compensating entry and preserves balance
  ledger.reverseEntry(roy[0].entry_id, "Adjustment");
  assert.equal(ledger.isBalanced(), true);
});

test("ownership rights claims, signed agreements, and demo lifecycle", () => {
  const result = runDemo();
  assert.equal(result.node.health().chain_valid, true);
  assert.equal(result.node.health().ledger_balanced, true);
  assert.equal(result.replication.length, 2);
  assert.ok(result.node.ownership_registry.listAgreements().length >= 1);
  assert.ok(result.node.ownership_registry.listClaims().length >= 1);

  const node = result.node;
  const alice = node.identity_manager.listIdentities()[0];
  const bob = node.identity_manager.listIdentities()[1];
  const project = node.contribution_registry.listProjects()[0];
  const contrib = node.contribution_registry.listContributions()[0];

  const claim = node.ownership_registry.recordRightsClaim(
    project.project_id,
    contrib.contribution_id,
    alice.did,
    RightsCategory.PATENT_CONTRIBUTION,
    "Novel workflow contribution"
  );
  assert.equal(claim.retained_by_contributor, true);

  const agr = node.ownership_registry.createAgreement(
    project.project_id,
    "Supplemental License",
    AgreementType.LICENSE,
    "Non-exclusive distribution license",
    [alice.did, bob.did]
  );
  const sigA = node.identity_manager
    .sign(alice.did, Buffer.from(agr.terms_hash, "utf-8"))
    .toString("hex");
  node.ownership_registry.signAgreement(agr.agreement_id, alice.did, sigA);
  assert.equal(agr.status, "PARTIALLY_SIGNED");
});

test("signature tamper detection", () => {
  const node = Node.create(NodeType.FULL, "Cloud Dynasty PoC Node Alpha");
  const alice = node.identity_manager.createIdentity("Alice");
  const evt = node.event_store.createEvent(
    EventType.IDENTITY_REGISTERED,
    alice.did,
    { did: alice.did }
  );
  node.signAndAppend(evt, alice.did);

  evt.payload["did"] = "did:crew:tampered";
  const message = canonicalJson(evt.unsignedPayload());
  const originalSig = Buffer.from(evt.signature!, "hex");
  assert.equal(
    node.identity_manager.verify(alice.did, message, originalSig),
    false
  );
});
