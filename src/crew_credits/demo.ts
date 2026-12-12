/**
 * CLOUD DYNASTY — CREW CREDITS
 * Protocol Foundation v0.1 + v2.0 Evolution Live Demo
 */

import { Node, NodeCluster, ReplicationReport } from "./node.js";
import { EventType } from "./events.js";
import { ReviewDecision } from "./verification.js";
import { AgreementType, RightsCategory } from "./ownership.js";
import { generateOfficialCreditRoll } from "./credits.js";

export interface DemoResult {
  cluster: NodeCluster;
  node: Node;
  replication: ReplicationReport[];
  logs: string[];
}

export function runDemo(): DemoResult {
  const logs: string[] = [];
  const log = (line = "") => logs.push(line);
  const banner = (title: string) => {
    log("");
    log("═".repeat(64));
    log(`  ${title}`);
    log("═".repeat(64));
  };

  log("╔══════════════════════════════════════════════════════════════════╗");
  log("║           CLOUD DYNASTY  ·  CREW CREDITS                         ║");
  log("║           Protocol v2.0 Evolution  ·  Live Multi-Node Demo       ║");
  log("║           Cash & Credits Economy · All Node Owners Credited      ║");
  log("╚══════════════════════════════════════════════════════════════════╝");

  // 1. Spin up a Full Node + Replicated Peer Cluster
  banner("1. NODE CLUSTER INITIALIZATION");
  const cluster = NodeCluster.createDefault("Cloud Dynasty Node — Alpha (FULL)");
  const node = cluster.primary;
  log(`  Primary Node : ${node.node_id} (${node.node_type})`);
  for (const p of cluster.peers) {
    log(`  Peer Node    : ${p.node_id} (${p.node_type} · ${p.display_name})`);
  }

  // 2. Identities (Contributors + Independent Node Owners)
  banner("2. DECENTRALIZED IDENTITY CREATION & NODE OWNER BINDING");
  const director = node.identity_manager.createIdentity(
    "Priya Kapoor",
    "org-cloud-dynasty",
    ["Director", "Writer", "Full Node Owner"]
  );
  const dop = node.identity_manager.createIdentity(
    "Arjun Mehta",
    "org-cloud-dynasty",
    ["Director of Photography", "Optical Pipeline Inventor"]
  );
  const editor = node.identity_manager.createIdentity(
    "Neha Singh",
    "org-cloud-dynasty",
    ["Editor"]
  );
  const reviewerA = node.identity_manager.createIdentity(
    "Dr. Vikram Audit",
    null,
    ["Independent Verifier", "Audit Node Owner"]
  );
  const reviewerB = node.identity_manager.createIdentity(
    "Ms. Ananya Verify",
    null,
    ["Independent Verifier", "Ledger Node Owner"]
  );

  for (const ident of [director, dop, editor, reviewerA, reviewerB]) {
    const regEvt = node.event_store.createEvent(
      EventType.IDENTITY_REGISTERED,
      ident.did,
      { did: ident.did, display_name: ident.display_name, roles: ident.roles }
    );
    node.signAndAppend(regEvt, ident.did);
    log(`  ✓ ${ident.display_name.padEnd(20)}  ${ident.did}`);
  }

  // Bind every node in the cluster to a verified DID owner for film end-credits
  const nodeAssignments = [
    { target: cluster.primary, owner: director, role: "Primary Full Node Owner" },
    { target: cluster.peers[0], owner: reviewerA, role: "Audit Node Owner" },
    { target: cluster.peers[1], owner: reviewerB, role: "Ledger Node Owner" },
  ];
  for (const assign of nodeAssignments) {
    assign.target.setOwner(assign.owner.did, assign.owner.display_name, assign.role);
    const ownerEvt = node.event_store.createEvent(
      EventType.NODE_OWNER_REGISTERED,
      assign.owner.did,
      {
        node_id: assign.target.node_id,
        node_type: assign.target.node_type,
        owner_did: assign.owner.did,
        owner_name: assign.owner.display_name,
        operator_role: assign.role,
      }
    );
    node.signAndAppend(ownerEvt, assign.owner.did);
    log(
      `  ✓ Node Owner Bound: ${assign.owner.display_name.padEnd(18)} → ${assign.target.node_type} (${assign.role})`
    );
  }

  // 3. Organization & Project
  banner("3. ORGANIZATION & PROJECT REGISTRATION");
  const org = node.organization_registry.createOrganization(
    "Cloud Dynasty Studios",
    "STUDIO",
    director.did,
    "org-cloud-dynasty"
  );
  node.organization_registry.verifyOrganization(org.organization_id);
  const orgEvt = node.event_store.createEvent(
    EventType.ORGANIZATION_REGISTERED,
    director.did,
    { organization_id: org.organization_id, name: org.name, verified: true }
  );
  node.signAndAppend(orgEvt, director.did);
  log(`  Org ID     : ${org.organization_id} (${org.name}, verified=${org.verified})`);

  const project = node.contribution_registry.createProject(
    "Celestial Echoes — Cloud Dynasty Pilot Short",
    org.organization_id,
    director.did,
    "A short film exploring infinite possibilities under Cloud Dynasty branding.",
    "film-media"
  );
  const pid = project.project_id;
  log(`  Project ID : ${pid}`);
  log(`  Title      : ${project.title}`);

  node.contribution_registry.addMember(pid, director.did, "Director");
  node.contribution_registry.addMember(pid, dop.did, "DoP");
  node.contribution_registry.addMember(pid, editor.did, "Editor");

  const evt = node.event_store.createEvent(
    EventType.PROJECT_CREATED,
    director.did,
    { project_id: pid, title: project.title, template: project.industry_template },
    pid
  );
  node.signAndAppend(evt, director.did);
  log(
    `  Event signed & appended: ${evt.event_id.slice(0, 8)}… (seq=${evt.sequence})`
  );

  // 4. Contributions + Evidence
  banner("4. CONTRIBUTION SUBMISSION + EVIDENCE");
  const contributions = [];

  const c1 = node.contribution_registry.submitContribution(
    pid,
    director.did,
    "Director",
    "Creative Direction & Final Cut Approval",
    "Complete creative direction, storyboarding and final picture lock.",
    "Direction"
  );
  node.contribution_registry.attachEvidence(
    c1.contribution_id,
    "director_package.zip",
    Buffer.from("MOCK-BINARY-DIRECTOR-PACKAGE-v1"),
    "application/zip",
    director.did,
    "Storyboards + shot lists + notes"
  );
  contributions.push(c1);
  log(
    `  ✓ ${c1.role.padEnd(12)} ${c1.title.slice(0, 40)}…  [${c1.contribution_id.slice(0, 12)}]`
  );

  const c2 = node.contribution_registry.submitContribution(
    pid,
    dop.did,
    "DoP",
    "Cinematography & Optical Hash Patent Pipeline",
    "Principal photography, lighting design, and proprietary camera-to-ledger frame hash pipeline.",
    "Camera"
  );
  node.contribution_registry.attachEvidence(
    c2.contribution_id,
    "dailies_hash_manifest.json",
    Buffer.from('{"takes": 142, "patent_ref": "CD-OPT-2026-01"}'),
    "application/json",
    dop.did
  );
  contributions.push(c2);
  log(
    `  ✓ ${c2.role.padEnd(12)} ${c2.title.slice(0, 40)}…  [${c2.contribution_id.slice(0, 12)}]`
  );

  const c3 = node.contribution_registry.submitContribution(
    pid,
    editor.did,
    "Editor",
    "Picture Edit — Final Cut",
    "Offline and online edit, colour prep hand-off.",
    "Post-Production"
  );
  node.contribution_registry.attachEvidence(
    c3.contribution_id,
    "final_cut_edl.txt",
    Buffer.from("TITLE: Celestial Echoes\nFCM: NON-DROP FRAME\n..."),
    "text/plain",
    editor.did
  );
  contributions.push(c3);
  log(
    `  ✓ ${c3.role.padEnd(12)} ${c3.title.slice(0, 40)}…  [${c3.contribution_id.slice(0, 12)}]`
  );

  for (const c of contributions) {
    const e = node.event_store.createEvent(
      EventType.CONTRIBUTION_SUBMITTED,
      c.contributor_did,
      {
        contribution_id: c.contribution_id,
        title: c.title,
        role: c.role,
      },
      pid,
      c.evidence_ids
    );
    node.signAndAppend(e, c.contributor_did);
  }

  // 5. Independent Verification
  banner("5. INDEPENDENT VERIFICATION (2-of-2 policy)");
  const engine = node.verification_engine;
  engine.required_approvals = 2;

  for (const c of contributions) {
    engine.assignReviewers(c.contribution_id, [reviewerA.did, reviewerB.did]);
    engine.submitReview(
      c.contribution_id,
      reviewerA.did,
      ReviewDecision.APPROVE,
      "Evidence consistent"
    );
    engine.submitReview(
      c.contribution_id,
      reviewerB.did,
      ReviewDecision.APPROVE,
      "Verified against production log"
    );
    const updated = node.contribution_registry.getContribution(
      c.contribution_id
    );
    log(`  ✓ ${c.role.padEnd(12)} → ${updated?.status}`);
  }

  // 6. Ownership, Patent Disclosure & Agreement Record (Contributor-Owned Default)
  banner("6. OWNERSHIP, PATENT RECORD & AGREEMENT REGISTRY");
  node.ownership_registry.recordRightsClaim(
    pid,
    c1.contribution_id,
    director.did,
    RightsCategory.COPYRIGHT,
    "Retained underlying storyboarding & directorial rights unless licensed by agreement",
    true
  );
  node.ownership_registry.recordRightsClaim(
    pid,
    c2.contribution_id,
    dop.did,
    RightsCategory.PATENT_CONTRIBUTION,
    "Patent-related technical disclosure (CD-OPT-2026-01); legal inventorship determined by patent law, backed by real cash + credits licensing incentive",
    true
  );
  const agr = node.ownership_registry.createAgreement(
    pid,
    "Celestial Echoes Royalty & Credit Agreement",
    AgreementType.ROYALTY_SHARE,
    "10% net distribution royalty split (5% Director, 3% DoP/Patent, 2% Editor) + Node Operator cash/credits",
    [director.did, dop.did, editor.did]
  );
  for (const party of [director, dop, editor]) {
    const sig = node.identity_manager
      .sign(party.did, Buffer.from(agr.terms_hash, "utf-8"))
      .toString("hex");
    node.ownership_registry.signAgreement(agr.agreement_id, party.did, sig);
  }
  log(`  ✓ Agreement executed: ${agr.title} (${agr.signatures.length}/3 signed)`);

  // 7. Four-Part Reward Economy (No $0 Recognition-Only Economy)
  banner("7. CASH & CREDITS REWARD ECONOMY (ZERO $0 RECOGNITION-ONLY)");
  node.ledger.issueIncentivePackage({
    projectId: pid,
    contributorDid: director.did,
    cashAmount: "75000.00",
    platformCredits: "200.00",
    currency: "INR",
    incentiveLabel: "Director + Primary Full Node Owner Incentive",
  });
  node.ledger.issueIncentivePackage({
    projectId: pid,
    contributorDid: dop.did,
    cashAmount: "45000.00",
    platformCredits: "150.00",
    currency: "INR",
    incentiveLabel: "DoP + Patent Technical Disclosure Incentive",
  });
  node.ledger.issueIncentivePackage({
    projectId: pid,
    contributorDid: editor.did,
    cashAmount: "30000.00",
    platformCredits: "80.00",
    currency: "INR",
    incentiveLabel: "Picture Edit Incentive",
  });
  node.ledger.issueIncentivePackage({
    projectId: pid,
    contributorDid: reviewerA.did,
    cashAmount: "15000.00",
    platformCredits: "100.00",
    currency: "INR",
    incentiveLabel: "Audit Node Owner & Verification Incentive",
  });
  node.ledger.issueIncentivePackage({
    projectId: pid,
    contributorDid: reviewerB.did,
    cashAmount: "15000.00",
    platformCredits: "100.00",
    currency: "INR",
    incentiveLabel: "Ledger Node Owner & Verification Incentive",
  });

  node.ledger.recordRoyaltyDistribution(
    pid,
    agr.agreement_id,
    "100000.00",
    "10000.00",
    "INR",
    [
      { contributor_did: director.did, percentage: 5 },
      { contributor_did: dop.did, percentage: 3 },
      { contributor_did: editor.did, percentage: 2 },
    ]
  );

  log("  Cash + Platform Credits + Royalties recorded (0 participants at $0):");
  log("    • Priya Kapoor     ₹75,000 cash + 200 CREDITS + ₹4,500 royalty [Full Node Owner]");
  log("    • Arjun Mehta      ₹45,000 cash + 150 CREDITS + ₹2,700 royalty [DoP + Patent IP]");
  log("    • Neha Singh       ₹30,000 cash +  80 CREDITS + ₹1,800 royalty [Editor]");
  log("    • Dr. Vikram Audit ₹15,000 cash + 100 CREDITS                  [Audit Node Owner]");
  log("    • Ms. Ananya Verify ₹15,000 cash + 100 CREDITS                 [Ledger Node Owner]");

  // 8. Multi-Node Peer Replication, Verifiable Node-Owner End Credits & Integrity Check
  banner("8. MULTI-NODE REPLICATION & VERIFIABLE END-CREDITS");
  const replication = cluster.syncPeers();
  const health = node.health();
  for (const r of replication) {
    log(
      `  ✓ Peer ${r.peer_node_type.padEnd(8)} replicated ${r.events_replicated} events (seq=${r.peer_sequence}, valid=${r.peer_chain_valid})`
    );
  }

  const creditRoll = generateOfficialCreditRoll(
    pid,
    node.contribution_registry,
    node.identity_manager,
    node.verification_engine,
    cluster.allNodes(),
    node.ledger
  );
  log(
    `  ✓ Verifiable End-Credits: ${creditRoll.verified_count} crew + ${creditRoll.node_owner_count} node owners | Policy=${creditRoll.economic_policy} | Digest=${creditRoll.verification_digest.slice(0, 16)}…`
  );

  if (!health.chain_valid || !health.ledger_balanced || creditRoll.recognition_only_zero_count > 0) {
    throw new Error("Chain, ledger, or non-$0 incentive check failed during demo");
  }
  log("\n  ✅ Hash chain verified. Every node-owner in end-credits. Zero $0 recognition-only entries.");

  return { cluster, node, replication, logs };
}
