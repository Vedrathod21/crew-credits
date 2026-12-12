/**
 * Modules 8 & 9 — Ownership Registry & Contract Engine
 * Default Principle: Contributor-owned rights unless explicitly assigned or licensed by agreement.
 * CLOUD DYNASTY CREW CREDITS Protocol
 */

import crypto from "node:crypto";
import { canonicalJson } from "./events.js";

function utcNow(): string {
  return new Date().toISOString();
}

export enum RightsCategory {
  COPYRIGHT = "COPYRIGHT",
  PATENT_CONTRIBUTION = "PATENT_CONTRIBUTION",
  DESIGN_RIGHT = "DESIGN_RIGHT",
  SOFTWARE_LICENSE = "SOFTWARE_LICENSE",
  TRADE_SECRET = "TRADE_SECRET",
}

export enum AgreementType {
  LICENSE = "LICENSE",
  ASSIGNMENT = "ASSIGNMENT",
  WORK_FOR_HIRE = "WORK_FOR_HIRE",
  ROYALTY_SHARE = "ROYALTY_SHARE",
  REVENUE_POOL = "REVENUE_POOL",
}

export interface RightsClaim {
  rights_id: string;
  project_id: string;
  contribution_id: string;
  holder_did: string;
  rights_category: RightsCategory;
  scope_description: string;
  retained_by_contributor: boolean;
  agreement_id: string | null;
  created_at: string;
  legal_notice: string;
}

export interface AgreementSignature {
  signer_did: string;
  signature_hex: string;
  signed_at: string;
}

export interface Agreement {
  agreement_id: string;
  project_id: string;
  title: string;
  agreement_type: AgreementType;
  version: number;
  terms_summary: string;
  terms_hash: string;
  party_dids: string[];
  signatures: AgreementSignature[];
  status: "DRAFT" | "PARTIALLY_SIGNED" | "EXECUTED";
  created_at: string;
  updated_at: string;
}

export class OwnershipRegistry {
  private _claims = new Map<string, RightsClaim>();
  private _agreements = new Map<string, Agreement>();

  recordRightsClaim(
    projectId: string,
    contributionId: string,
    holderDid: string,
    rightsCategory: RightsCategory,
    scopeDescription: string,
    retainedByContributor = true,
    agreementId: string | null = null
  ): RightsClaim {
    const claim: RightsClaim = {
      rights_id: `rights-${crypto.randomUUID()}`,
      project_id: projectId,
      contribution_id: contributionId,
      holder_did: holderDid,
      rights_category: rightsCategory,
      scope_description: scopeDescription,
      retained_by_contributor: retainedByContributor,
      agreement_id: agreementId,
      created_at: utcNow(),
      legal_notice:
        "Platform record only. Legal ownership, copyright, and patent inventorship remain subject to applicable law and executed agreements.",
    };
    this._claims.set(claim.rights_id, claim);
    return claim;
  }

  createAgreement(
    projectId: string,
    title: string,
    agreementType: AgreementType,
    termsSummary: string,
    partyDids: string[]
  ): Agreement {
    if (partyDids.length < 1) {
      throw new Error("Agreement requires at least one party DID");
    }
    const now = utcNow();
    const termsHash = crypto
      .createHash("sha256")
      .update(
        canonicalJson({
          project_id: projectId,
          title,
          agreement_type: agreementType,
          terms_summary: termsSummary,
          party_dids: partyDids,
          version: 1,
        })
      )
      .digest("hex");

    const agreement: Agreement = {
      agreement_id: `agr-${crypto.randomUUID()}`,
      project_id: projectId,
      title,
      agreement_type: agreementType,
      version: 1,
      terms_summary: termsSummary,
      terms_hash: termsHash,
      party_dids: Array.from(new Set(partyDids)),
      signatures: [],
      status: "DRAFT",
      created_at: now,
      updated_at: now,
    };
    this._agreements.set(agreement.agreement_id, agreement);
    return agreement;
  }

  signAgreement(
    agreementId: string,
    signerDid: string,
    signatureHex: string
  ): Agreement {
    const agreement = this._agreements.get(agreementId);
    if (!agreement) {
      throw new Error(`Agreement not found: ${agreementId}`);
    }
    if (!agreement.party_dids.includes(signerDid)) {
      throw new Error(
        `DID ${signerDid} is not listed as a party on agreement ${agreementId}`
      );
    }
    if (agreement.signatures.some((s) => s.signer_did === signerDid)) {
      throw new Error(`Party ${signerDid} has already signed this agreement`);
    }

    agreement.signatures.push({
      signer_did: signerDid,
      signature_hex: signatureHex,
      signed_at: utcNow(),
    });
    agreement.updated_at = utcNow();
    agreement.status =
      agreement.signatures.length >= agreement.party_dids.length
        ? "EXECUTED"
        : "PARTIALLY_SIGNED";
    return agreement;
  }

  getAgreement(agreementId: string): Agreement | undefined {
    return this._agreements.get(agreementId);
  }

  listClaims(projectId?: string): RightsClaim[] {
    const all = Array.from(this._claims.values());
    return projectId ? all.filter((c) => c.project_id === projectId) : all;
  }

  listAgreements(projectId?: string): Agreement[] {
    const all = Array.from(this._agreements.values());
    return projectId ? all.filter((a) => a.project_id === projectId) : all;
  }
}
