/**
 * Independent Verification Engine (PoC + v2.0 Appeals & Arbiter Controls)
 * CLOUD DYNASTY CREW CREDITS Protocol
 */

import crypto from "node:crypto";
import { ContributionRegistry, ContributionStatus } from "./contribution.js";

function utcNow(): string {
  return new Date().toISOString();
}

export enum ReviewDecision {
  APPROVE = "APPROVE",
  REJECT = "REJECT",
  ABSTAIN = "ABSTAIN",
}

export interface ReviewData {
  review_id: string;
  contribution_id: string;
  reviewer_did: string;
  decision: string;
  comments: string;
  created_at: string;
  conflict_declared: boolean;
}

export class Review implements ReviewData {
  review_id: string;
  contribution_id: string;
  reviewer_did: string;
  decision: string;
  comments: string;
  created_at: string;
  conflict_declared: boolean;

  constructor(data: ReviewData) {
    this.review_id = data.review_id;
    this.contribution_id = data.contribution_id;
    this.reviewer_did = data.reviewer_did;
    this.decision = data.decision;
    this.comments = data.comments;
    this.created_at = data.created_at;
    this.conflict_declared = data.conflict_declared ?? false;
  }

  toDict(): ReviewData {
    return {
      review_id: this.review_id,
      contribution_id: this.contribution_id,
      reviewer_did: this.reviewer_did,
      decision: this.decision,
      comments: this.comments,
      created_at: this.created_at,
      conflict_declared: this.conflict_declared,
    };
  }
}

export interface AppealRecord {
  appeal_id: string;
  contribution_id: string;
  appellant_did: string;
  reason: string;
  opened_at: string;
  status: "OPEN" | "RESOLVED";
  arbiter_did: string | null;
  final_decision: ContributionStatus | null;
  resolution_notes: string | null;
  resolved_at: string | null;
}

export interface VerificationStatusSummary {
  contribution_id: string;
  status: string | null;
  review_count: number;
  approvals: number;
  rejections: number;
  required_approvals: number;
  assigned_reviewers: string[];
  appeals: AppealRecord[];
}

export class VerificationEngine {
  registry: ContributionRegistry;
  required_approvals: number;
  max_reviewers: number;
  enforce_assignment: boolean;
  private _reviews = new Map<string, Review[]>();
  private _reviewerSet = new Map<string, Set<string>>();
  private _appeals = new Map<string, AppealRecord[]>();

  constructor(
    registry: ContributionRegistry,
    requiredApprovals = 2,
    maxReviewers = 3,
    enforceAssignment = false
  ) {
    this.registry = registry;
    this.required_approvals = requiredApprovals;
    this.max_reviewers = maxReviewers;
    this.enforce_assignment = enforceAssignment;
  }

  assignReviewers(contributionId: string, reviewerDids: string[]): void {
    const contrib = this.registry.getContribution(contributionId);
    if (!contrib) {
      throw new Error(`Contribution not found: ${contributionId}`);
    }
    for (const did of reviewerDids) {
      if (did === contrib.contributor_did) {
        throw new Error(
          "Conflict of interest: contributor cannot review own work"
        );
      }
    }
    let set = this._reviewerSet.get(contributionId);
    if (!set) {
      set = new Set<string>();
      this._reviewerSet.set(contributionId, set);
    }
    if (set.size + reviewerDids.length > this.max_reviewers) {
      for (const did of reviewerDids) {
        if (!set.has(did) && set.size >= this.max_reviewers) {
          throw new Error(
            `Maximum reviewers (${this.max_reviewers}) exceeded for contribution`
          );
        }
        set.add(did);
      }
    } else {
      for (const did of reviewerDids) {
        set.add(did);
      }
    }
    if (
      contrib.status === ContributionStatus.SUBMITTED ||
      contrib.status === ContributionStatus.DRAFT
    ) {
      this.registry.updateStatus(
        contributionId,
        ContributionStatus.UNDER_REVIEW
      );
    }
  }

  getAssignedReviewers(contributionId: string): string[] {
    return Array.from(this._reviewerSet.get(contributionId) ?? []);
  }

  submitReview(
    contributionId: string,
    reviewerDid: string,
    decision: ReviewDecision,
    comments = "",
    conflictDeclared = false
  ): Review {
    const contrib = this.registry.getContribution(contributionId);
    if (!contrib) {
      throw new Error(`Contribution not found: ${contributionId}`);
    }
    if (contrib.status === ContributionStatus.FINAL) {
      throw new Error("Contribution verification is already FINAL");
    }
    if (reviewerDid === contrib.contributor_did) {
      throw new Error(
        "Conflict of interest: cannot review own contribution"
      );
    }
    if (conflictDeclared) {
      throw new Error("Reviewer declared conflict of interest");
    }
    if (this.enforce_assignment) {
      const assigned = this._reviewerSet.get(contributionId);
      if (!assigned || !assigned.has(reviewerDid)) {
        throw new Error(
          `Reviewer ${reviewerDid} is not assigned to contribution ${contributionId}`
        );
      }
    }

    const existingList = this._reviews.get(contributionId) ?? [];
    if (existingList.some((r) => r.reviewer_did === reviewerDid)) {
      throw new Error(
        `Reviewer ${reviewerDid} already submitted a review`
      );
    }

    const review = new Review({
      review_id: `rev-${crypto.randomUUID()}`,
      contribution_id: contributionId,
      reviewer_did: reviewerDid,
      decision,
      comments,
      created_at: utcNow(),
      conflict_declared: conflictDeclared,
    });

    if (!this._reviews.has(contributionId)) {
      this._reviews.set(contributionId, []);
    }
    this._reviews.get(contributionId)!.push(review);
    this._evaluate(contributionId);
    return review;
  }

  appealContribution(
    contributionId: string,
    appellantDid: string,
    reason: string
  ): AppealRecord {
    const contrib = this.registry.getContribution(contributionId);
    if (!contrib) {
      throw new Error(`Contribution not found: ${contributionId}`);
    }
    if (
      contrib.status !== ContributionStatus.REJECTED &&
      contrib.status !== ContributionStatus.APPROVED
    ) {
      throw new Error(
        `Contribution must be APPROVED or REJECTED to appeal (current: ${contrib.status})`
      );
    }
    if (!reason.trim()) {
      throw new Error("Appeal reason is required");
    }

    const appeal: AppealRecord = {
      appeal_id: `app-${crypto.randomUUID()}`,
      contribution_id: contributionId,
      appellant_did: appellantDid,
      reason: reason.trim(),
      opened_at: utcNow(),
      status: "OPEN",
      arbiter_did: null,
      final_decision: null,
      resolution_notes: null,
      resolved_at: null,
    };

    if (!this._appeals.has(contributionId)) {
      this._appeals.set(contributionId, []);
    }
    this._appeals.get(contributionId)!.push(appeal);
    this.registry.updateStatus(contributionId, ContributionStatus.APPEALED);
    return appeal;
  }

  resolveAppeal(
    contributionId: string,
    appealId: string,
    arbiterDid: string,
    finalDecision: ContributionStatus.APPROVED | ContributionStatus.REJECTED | ContributionStatus.FINAL,
    resolutionNotes = ""
  ): AppealRecord {
    const contrib = this.registry.getContribution(contributionId);
    if (!contrib) {
      throw new Error(`Contribution not found: ${contributionId}`);
    }
    if (arbiterDid === contrib.contributor_did) {
      throw new Error(
        "Conflict of interest: contributor cannot arbitrate own appeal"
      );
    }
    const existingReviews = this._reviews.get(contributionId) ?? [];
    if (existingReviews.some((r) => r.reviewer_did === arbiterDid)) {
      throw new Error(
        "Independence violation: prior reviewer cannot serve as appeal arbiter"
      );
    }

    const appeals = this._appeals.get(contributionId) ?? [];
    const appeal = appeals.find((a) => a.appeal_id === appealId);
    if (!appeal) {
      throw new Error(`Appeal not found: ${appealId}`);
    }
    if (appeal.status === "RESOLVED") {
      throw new Error("Appeal is already resolved");
    }

    appeal.status = "RESOLVED";
    appeal.arbiter_did = arbiterDid;
    appeal.final_decision = finalDecision;
    appeal.resolution_notes = resolutionNotes;
    appeal.resolved_at = utcNow();

    this.registry.updateStatus(contributionId, finalDecision);
    return appeal;
  }

  private _evaluate(contributionId: string): void {
    const reviews = this._reviews.get(contributionId) ?? [];
    const approvals = reviews.filter(
      (r) => r.decision === ReviewDecision.APPROVE
    ).length;
    const rejections = reviews.filter(
      (r) => r.decision === ReviewDecision.REJECT
    ).length;

    if (approvals >= this.required_approvals) {
      this.registry.updateStatus(contributionId, ContributionStatus.APPROVED);
    } else if (rejections >= this.required_approvals) {
      this.registry.updateStatus(contributionId, ContributionStatus.REJECTED);
    }
  }

  getReviews(contributionId: string): Review[] {
    return [...(this._reviews.get(contributionId) ?? [])];
  }

  getAppeals(contributionId: string): AppealRecord[] {
    return [...(this._appeals.get(contributionId) ?? [])];
  }

  getStatusSummary(contributionId: string): VerificationStatusSummary {
    const contrib = this.registry.getContribution(contributionId);
    const reviews = this.getReviews(contributionId);
    return {
      contribution_id: contributionId,
      status: contrib ? contrib.status : null,
      review_count: reviews.length,
      approvals: reviews.filter((r) => r.decision === ReviewDecision.APPROVE)
        .length,
      rejections: reviews.filter((r) => r.decision === ReviewDecision.REJECT)
        .length,
      required_approvals: this.required_approvals,
      assigned_reviewers: this.getAssignedReviewers(contributionId),
      appeals: this.getAppeals(contributionId),
    };
  }
}
