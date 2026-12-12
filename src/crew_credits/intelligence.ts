/**
 * Responsible Advisory Intelligence Layer (Heuristic Analysis)
 * Detects duplicate evidence hashes, near-duplicate contribution titles,
 * unverified reward obligations, and unsigned agreements.
 *
 * Strictly advisory: never establishes legal ownership or triggers financial transfers.
 * CLOUD DYNASTY CREW CREDITS Protocol
 */

import { Node } from "./node.js";
import { ContributionStatus } from "./contribution.js";
import { RewardCategory } from "./ledger.js";

export interface IntelligenceFinding {
  finding_id: string;
  severity: "INFO" | "WARNING" | "HIGH";
  category:
    | "DUPLICATE_EVIDENCE"
    | "DUPLICATE_TITLE"
    | "UNVERIFIED_REWARD"
    | "UNSIGNED_AGREEMENT"
    | "ZERO_DOLLAR_RECOGNITION_ONLY"
    | "NODE_OWNER_UNASSIGNED"
    | "REVOKED_ACTIVE_MEMBER";
  title: string;
  explanation: string;
  evidence_refs: string[];
  advisory_only: true;
}

export interface IntelligenceReport {
  generated_at: string;
  advisory_notice: string;
  finding_count: number;
  findings: IntelligenceFinding[];
}

export function analyzeNodeIntelligence(
  node: Node,
  clusterNodes: Node[] = [node]
): IntelligenceReport {
  const findings: IntelligenceFinding[] = [];
  const contribs = node.contribution_registry.listContributions();

  // 1. Duplicate Evidence SHA-256 Hash Detection
  const hashOwners = new Map<string, string[]>();
  for (const ev of node.contribution_registry.listEvidence()) {
    const list = hashOwners.get(ev.content_hash) ?? [];
    list.push(ev.contribution_id);
    hashOwners.set(ev.content_hash, list);
  }
  for (const [hash, cidList] of hashOwners.entries()) {
    const uniqueCids = Array.from(new Set(cidList));
    if (uniqueCids.length > 1) {
      findings.push({
        finding_id: `adv-dup-ev-${hash.slice(0, 8)}`,
        severity: "WARNING",
        category: "DUPLICATE_EVIDENCE",
        title: "Identical evidence hash referenced across multiple contributions",
        explanation: `Evidence SHA-256 ${hash.slice(0, 16)}… appears in ${uniqueCids.length} distinct contributions. Independent reviewers should verify distinct deliverables.`,
        evidence_refs: uniqueCids,
        advisory_only: true,
      });
    }
  }

  // 2. Duplicate Contribution Title within Same Project
  const titleMap = new Map<string, string[]>();
  for (const c of contribs) {
    const key = `${c.project_id}::${c.title.trim().toLowerCase()}`;
    const list = titleMap.get(key) ?? [];
    list.push(c.contribution_id);
    titleMap.set(key, list);
  }
  for (const [, cidList] of titleMap.entries()) {
    if (cidList.length > 1) {
      findings.push({
        finding_id: `adv-dup-title-${cidList[0].slice(0, 10)}`,
        severity: "WARNING",
        category: "DUPLICATE_TITLE",
        title: "Duplicate contribution title in project",
        explanation: `${cidList.length} contributions share the exact same title within a project. Review for accidental resubmission.`,
        evidence_refs: cidList,
        advisory_only: true,
      });
    }
  }

  // 3. Cash Obligations for Contributors Without Any Approved/Final Contribution in Project
  for (const entry of node.ledger.allEntries()) {
    if (
      entry.category === RewardCategory.CASH &&
      entry.project_id &&
      entry.contributor_did &&
      !entry.reversed_entry_id &&
      entry.debit_account.startsWith("expense:")
    ) {
      const hasApproved = contribs.some(
        (c) =>
          c.project_id === entry.project_id &&
          c.contributor_did === entry.contributor_did &&
          (c.status === ContributionStatus.APPROVED ||
            c.status === ContributionStatus.FINAL)
      );
      if (!hasApproved) {
        findings.push({
          finding_id: `adv-unver-cash-${entry.entry_id.slice(0, 10)}`,
          severity: "HIGH",
          category: "UNVERIFIED_REWARD",
          title: "Cash obligation recorded without verified contribution",
          explanation: `Cash obligation ${entry.entry_id} (${entry.amount} ${entry.currency}) has no APPROVED or FINAL contribution for contributor ${entry.contributor_did} in project ${entry.project_id}.`,
          evidence_refs: [entry.entry_id],
          advisory_only: true,
        });
      }
    }
  }

  // 4. Unsigned / Partially Signed Agreements
  for (const agr of node.ownership_registry.listAgreements()) {
    if (agr.status !== "EXECUTED") {
      findings.push({
        finding_id: `adv-agr-${agr.agreement_id.slice(0, 10)}`,
        severity: "INFO",
        category: "UNSIGNED_AGREEMENT",
        title: `Agreement awaiting signatures (${agr.signatures.length}/${agr.party_dids.length})`,
        explanation: `"${agr.title}" is currently ${agr.status}. Contributor-owned defaults remain in place until all parties sign.`,
        evidence_refs: [agr.agreement_id],
        advisory_only: true,
      });
    }
  }

  // 5. No-$0 Recognition-Only Economy Audit (Verified Contributors & Patent/IP Claimants)
  const auditedDids = new Set<string>();
  for (const c of contribs) {
    if (
      c.status === ContributionStatus.APPROVED ||
      c.status === ContributionStatus.FINAL
    ) {
      if (auditedDids.has(c.contributor_did)) continue;
      auditedDids.add(c.contributor_did);
      const econ = node.ledger.getContributorEconomicSummary(c.contributor_did);
      if (!econ.has_cash_or_credits) {
        const ident = node.identity_manager.getIdentity(c.contributor_did);
        findings.push({
          finding_id: `adv-zero-econ-${c.contributor_did.slice(-8)}`,
          severity: "HIGH",
          category: "ZERO_DOLLAR_RECOGNITION_ONLY",
          title: "Verified contributor has $0 cash/credits incentive (recognition-only gap)",
          explanation: `${ident?.display_name || c.contributor_did} is verified on "${c.title}" with 0 cash, 0 platform credits, and 0 royalty/revenue-share entries. Policy requires real cash/credits incentives, not a $0 recognition-only economy.`,
          evidence_refs: [c.contribution_id, c.contributor_did],
          advisory_only: true,
        });
      }
    }
  }

  for (const claim of node.ownership_registry.listClaims()) {
    if (auditedDids.has(claim.holder_did)) continue;
    const econ = node.ledger.getContributorEconomicSummary(claim.holder_did);
    if (!econ.has_cash_or_credits) {
      auditedDids.add(claim.holder_did);
      const ident = node.identity_manager.getIdentity(claim.holder_did);
      findings.push({
        finding_id: `adv-zero-ip-${claim.rights_id.slice(0, 10)}`,
        severity: "HIGH",
        category: "ZERO_DOLLAR_RECOGNITION_ONLY",
        title: `${claim.rights_category} holder has $0 cash/credits incentive`,
        explanation: `${ident?.display_name || claim.holder_did} holds a ${claim.rights_category} claim without recorded cash or platform credits incentives.`,
        evidence_refs: [claim.rights_id, claim.holder_did],
        advisory_only: true,
      });
    }
  }

  // 6. Cluster Node-Owner Attribution & Non-$0 Node Incentive Check
  for (const n of clusterNodes) {
    if (!n.owner_did) {
      findings.push({
        finding_id: `adv-node-unowned-${n.node_id.slice(0, 12)}`,
        severity: "WARNING",
        category: "NODE_OWNER_UNASSIGNED",
        title: `Cluster node "${n.display_name}" has no assigned owner for end-credits`,
        explanation: `Assign a DID owner to ${n.node_type} node ${n.node_id} so the node owner's name appears in verifiable film end-credits.`,
        evidence_refs: [n.node_id],
        advisory_only: true,
      });
    } else if (!auditedDids.has(n.owner_did)) {
      auditedDids.add(n.owner_did);
      const econ = node.ledger.getContributorEconomicSummary(n.owner_did);
      if (!econ.has_cash_or_credits) {
        findings.push({
          finding_id: `adv-node-zero-${n.node_id.slice(0, 12)}`,
          severity: "HIGH",
          category: "ZERO_DOLLAR_RECOGNITION_ONLY",
          title: `Node owner "${n.owner_name || n.owner_did}" has $0 cash/credits incentive`,
          explanation: `Node owner of ${n.display_name} (${n.node_type}) is credited on-node without cash or platform credits incentives.`,
          evidence_refs: [n.node_id, n.owner_did],
          advisory_only: true,
        });
      }
    }
  }

  return {
    generated_at: new Date().toISOString(),
    advisory_notice:
      "Advisory heuristic findings only. Automated checks never establish legal ownership, reject claims, or execute financial transfers.",
    finding_count: findings.length,
    findings,
  };
}
