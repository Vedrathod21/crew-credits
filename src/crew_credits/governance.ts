/**
 * Modules 16 & 17 — Dispute Resolution & Protocol Governance Engine
 * CLOUD DYNASTY CREW CREDITS Protocol
 */

import crypto from "node:crypto";

function utcNow(): string {
  return new Date().toISOString();
}

export interface Dispute {
  dispute_id: string;
  project_id: string | null;
  target_id: string; // contribution_id or ledger entry_id
  opened_by_did: string;
  category: "CONTRIBUTION_CLAIM" | "VERIFICATION" | "FINANCIAL_REWARD" | "RIGHTS";
  description: string;
  evidence_refs: string[];
  status: "OPEN" | "UNDER_ARBITRATION" | "RESOLVED";
  arbiter_did: string | null;
  resolution: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface GovernanceVote {
  voter_did: string;
  vote: "FOR" | "AGAINST" | "ABSTAIN";
  cast_at: string;
}

export interface GovernanceProposal {
  proposal_id: string;
  title: string;
  description: string;
  proposer_did: string;
  council: "PROTOCOL" | "CONTRIBUTOR" | "VERIFICATION" | "FINANCIAL" | "SECURITY";
  quorum_required: number;
  timelock_hours: number;
  votes: GovernanceVote[];
  status: "OPEN" | "APPROVED_TIMELOCK" | "REJECTED";
  created_at: string;
}

export class GovernanceAndDisputeEngine {
  private _disputes = new Map<string, Dispute>();
  private _proposals = new Map<string, GovernanceProposal>();

  openDispute(
    openedByDid: string,
    targetId: string,
    category: Dispute["category"],
    description: string,
    projectId: string | null = null,
    evidenceRefs: string[] = []
  ): Dispute {
    if (!description.trim()) {
      throw new Error("Dispute description is required");
    }
    const dispute: Dispute = {
      dispute_id: `disp-${crypto.randomUUID()}`,
      project_id: projectId,
      target_id: targetId,
      opened_by_did: openedByDid,
      category,
      description: description.trim(),
      evidence_refs: [...evidenceRefs],
      status: "OPEN",
      arbiter_did: null,
      resolution: null,
      created_at: utcNow(),
      resolved_at: null,
    };
    this._disputes.set(dispute.dispute_id, dispute);
    return dispute;
  }

  resolveDispute(
    disputeId: string,
    arbiterDid: string,
    resolution: string
  ): Dispute {
    const dispute = this._disputes.get(disputeId);
    if (!dispute) {
      throw new Error(`Dispute not found: ${disputeId}`);
    }
    if (dispute.opened_by_did === arbiterDid) {
      throw new Error(
        "Conflict of interest: dispute opener cannot arbitrate own dispute"
      );
    }
    if (dispute.status === "RESOLVED") {
      throw new Error("Dispute is already resolved");
    }
    dispute.arbiter_did = arbiterDid;
    dispute.resolution = resolution.trim();
    dispute.status = "RESOLVED";
    dispute.resolved_at = utcNow();
    return dispute;
  }

  submitProposal(
    proposerDid: string,
    title: string,
    description: string,
    council: GovernanceProposal["council"] = "PROTOCOL",
    quorumRequired = 3,
    timelockHours = 48
  ): GovernanceProposal {
    const proposal: GovernanceProposal = {
      proposal_id: `prop-${crypto.randomUUID()}`,
      title,
      description,
      proposer_did: proposerDid,
      council,
      quorum_required: Math.max(1, quorumRequired),
      timelock_hours: Math.max(0, timelockHours),
      votes: [],
      status: "OPEN",
      created_at: utcNow(),
    };
    this._proposals.set(proposal.proposal_id, proposal);
    return proposal;
  }

  castVote(
    proposalId: string,
    voterDid: string,
    vote: GovernanceVote["vote"]
  ): GovernanceProposal {
    const proposal = this._proposals.get(proposalId);
    if (!proposal) {
      throw new Error(`Proposal not found: ${proposalId}`);
    }
    if (proposal.votes.some((v) => v.voter_did === voterDid)) {
      throw new Error(`DID ${voterDid} already voted on proposal ${proposalId}`);
    }
    proposal.votes.push({
      voter_did: voterDid,
      vote,
      cast_at: utcNow(),
    });

    const forCount = proposal.votes.filter((v) => v.vote === "FOR").length;
    const againstCount = proposal.votes.filter((v) => v.vote === "AGAINST").length;
    if (forCount >= proposal.quorum_required) {
      proposal.status = "APPROVED_TIMELOCK";
    } else if (againstCount >= proposal.quorum_required) {
      proposal.status = "REJECTED";
    }
    return proposal;
  }

  listDisputes(): Dispute[] {
    return Array.from(this._disputes.values());
  }

  listProposals(): GovernanceProposal[] {
    return Array.from(this._proposals.values());
  }
}
