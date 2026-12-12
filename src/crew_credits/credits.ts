/**
 * Module 10 — Official Recognition & Film/Project End-Credit Generator
 * Generates verifiable credit rolls strictly from APPROVED or FINAL contributions.
 * CLOUD DYNASTY CREW CREDITS Protocol
 */

import crypto from "node:crypto";
import { ContributionRegistry, ContributionStatus } from "./contribution.js";
import { IdentityManager } from "./identity.js";
import { VerificationEngine } from "./verification.js";
import { canonicalJson } from "./events.js";
import { FinancialLedger } from "./ledger.js";
import type { Node } from "./node.js";

export interface IncentiveSummaryBadge {
  cash_obligated: string;
  platform_credits: string;
  royalties: string;
  revenue_share: string;
  has_cash_or_credits: boolean;
}

export interface CreditRollEntry {
  contribution_id: string;
  contributor_did: string;
  contributor_name: string;
  role: string;
  title: string;
  department: string;
  status: string;
  approval_count: number;
  evidence_hashes: string[];
  economic_incentive?: IncentiveSummaryBadge;
}

export interface NodeOwnerCreditEntry {
  node_id: string;
  node_type: string;
  node_name: string;
  owner_did: string;
  owner_name: string;
  operator_role: string;
  events_verified: number;
  chain_valid: boolean;
  economic_incentive?: IncentiveSummaryBadge;
}

export interface OfficialCreditRoll {
  project_id: string;
  project_title: string;
  organization_id: string;
  generated_at: string;
  verified_count: number;
  node_owner_count: number;
  pending_count: number;
  recognition_only_zero_count: number;
  economic_policy:
    | "CASH_AND_CREDITS_BACKED"
    | "CONTAINS_ZERO_DOLLAR_RECOGNITION"
    | "LEDGER_NOT_ATTACHED";
  departments: Record<string, CreditRollEntry[]>;
  node_owners: NodeOwnerCreditEntry[];
  verification_digest: string;
  formatted_text: string;
}

export function generateOfficialCreditRoll(
  projectId: string,
  registry: ContributionRegistry,
  identityManager: IdentityManager,
  verificationEngine: VerificationEngine,
  clusterNodes: Node[] = [],
  ledger?: FinancialLedger
): OfficialCreditRoll {
  const project = registry.getProject(projectId);
  if (!project) {
    throw new Error(`Project not found: ${projectId}`);
  }

  const allContribs = registry.listContributions(projectId);
  const verified = allContribs.filter(
    (c) =>
      c.status === ContributionStatus.APPROVED ||
      c.status === ContributionStatus.FINAL
  );

  let zeroDollarCount = 0;
  const departments: Record<string, CreditRollEntry[]> = {};
  for (const c of verified) {
    const dept = c.department || "General";
    if (!departments[dept]) {
      departments[dept] = [];
    }
    const ident = identityManager.getIdentity(c.contributor_did);
    const summary = verificationEngine.getStatusSummary(c.contribution_id);
    const evHashes = c.evidence_ids
      .map((eid) => registry.getEvidence(eid)?.content_hash)
      .filter((h): h is string => Boolean(h));

    const econ = ledger
      ? ledger.getContributorEconomicSummary(c.contributor_did, projectId)
      : undefined;
    if (econ && !econ.has_cash_or_credits) {
      zeroDollarCount += 1;
    }

    departments[dept].push({
      contribution_id: c.contribution_id,
      contributor_did: c.contributor_did,
      contributor_name: ident?.display_name || c.contributor_did,
      role: c.role,
      title: c.title,
      department: dept,
      status: c.status,
      approval_count: summary.approvals,
      evidence_hashes: evHashes,
      economic_incentive: econ,
    });
  }

  const nodeOwners: NodeOwnerCreditEntry[] = [];
  for (const n of clusterNodes) {
    if (!n.owner_did) continue;
    const ownerIdent = identityManager.getIdentity(n.owner_did);
    const ownerName = ownerIdent?.display_name || n.owner_name || n.owner_did;
    const econ = ledger
      ? ledger.getContributorEconomicSummary(n.owner_did, projectId)
      : undefined;
    if (econ && !econ.has_cash_or_credits) {
      zeroDollarCount += 1;
    }
    nodeOwners.push({
      node_id: n.node_id,
      node_type: n.node_type,
      node_name: n.display_name,
      owner_did: n.owner_did,
      owner_name: ownerName,
      operator_role: n.operator_role,
      events_verified: n.event_store.allEvents().length,
      chain_valid: n.event_store.verifyChain(),
      economic_incentive: econ,
    });
  }

  const economicPolicy: OfficialCreditRoll["economic_policy"] = !ledger
    ? "LEDGER_NOT_ATTACHED"
    : zeroDollarCount === 0
      ? "CASH_AND_CREDITS_BACKED"
      : "CONTAINS_ZERO_DOLLAR_RECOGNITION";

  const lines: string[] = [
    "================================================================",
    `OFFICIAL CREW CREDITS — ${project.title}`,
    `Organization   : ${project.organization_id}`,
    `Project ID     : ${project.project_id}`,
    `Economic Policy: ${economicPolicy} ($0 recognition-only count: ${zeroDollarCount})`,
    "================================================================",
    "",
  ];

  for (const [dept, entries] of Object.entries(departments)) {
    lines.push(`[ ${dept.toUpperCase()} ]`);
    for (const e of entries) {
      const econSuffix = e.economic_incentive
        ? ` · Cash ₹${e.economic_incentive.cash_obligated} + ${e.economic_incentive.platform_credits} CREDITS`
        : "";
      lines.push(
        `  ${e.role.padEnd(26)} ${e.contributor_name}  (${e.approval_count} approvals${econSuffix})`
      );
    }
    lines.push("");
  }

  if (verified.length === 0) {
    lines.push("  (No independently verified contributions yet.)");
    lines.push("");
  }

  if (nodeOwners.length > 0) {
    lines.push("[ VERIFIED NODE OWNERS & INFRASTRUCTURE ]");
    for (const no of nodeOwners) {
      const econSuffix = no.economic_incentive
        ? ` · Cash ₹${no.economic_incentive.cash_obligated} + ${no.economic_incentive.platform_credits} CREDITS`
        : "";
      lines.push(
        `  ${no.operator_role.padEnd(26)} ${no.owner_name}  [${no.node_type} · ${no.events_verified} events · chain=${no.chain_valid ? "VALID" : "INVALID"}${econSuffix}]`
      );
    }
    lines.push("");
  }

  const verificationDigest = crypto
    .createHash("sha256")
    .update(canonicalJson({ project_id: projectId, departments, node_owners: nodeOwners }))
    .digest("hex");

  lines.push(`Verification Digest (SHA-256): ${verificationDigest}`);
  lines.push("CLOUD DYNASTY — Every Contribution Recorded. Every Node Owner Credited. Every Incentive Real.");

  return {
    project_id: project.project_id,
    project_title: project.title,
    organization_id: project.organization_id,
    generated_at: new Date().toISOString(),
    verified_count: verified.length,
    node_owner_count: nodeOwners.length,
    pending_count: allContribs.length - verified.length,
    recognition_only_zero_count: zeroDollarCount,
    economic_policy: economicPolicy,
    departments,
    node_owners: nodeOwners,
    verification_digest: verificationDigest,
    formatted_text: lines.join("\n"),
  };
}
