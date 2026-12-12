/**
 * Module 2 — Organization Registry
 * Registers studios, production houses, companies, and authorized representatives.
 * CLOUD DYNASTY CREW CREDITS Protocol
 */

import crypto from "node:crypto";

function utcNow(): string {
  return new Date().toISOString();
}

export interface Organization {
  organization_id: string;
  name: string;
  org_type: "STUDIO" | "PRODUCTION_HOUSE" | "COMPANY" | "RESEARCH_LAB" | "COLLECTIVE";
  created_by_did: string;
  representative_dids: string[];
  verified: boolean;
  verified_at: string | null;
  created_at: string;
}

export class OrganizationRegistry {
  private _orgs = new Map<string, Organization>();

  createOrganization(
    name: string,
    orgType: Organization["org_type"],
    createdByDid: string,
    customId?: string
  ): Organization {
    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error("Organization name is required");
    }
    const orgId = customId?.trim() || `org-${crypto.randomUUID()}`;
    if (this._orgs.has(orgId)) {
      throw new Error(`Organization already exists: ${orgId}`);
    }
    const org: Organization = {
      organization_id: orgId,
      name: trimmed,
      org_type: orgType,
      created_by_did: createdByDid,
      representative_dids: [createdByDid],
      verified: false,
      verified_at: null,
      created_at: utcNow(),
    };
    this._orgs.set(orgId, org);
    return org;
  }

  verifyOrganization(organizationId: string): Organization {
    const org = this._orgs.get(organizationId);
    if (!org) {
      throw new Error(`Organization not found: ${organizationId}`);
    }
    org.verified = true;
    org.verified_at = utcNow();
    return org;
  }

  addRepresentative(organizationId: string, did: string): Organization {
    const org = this._orgs.get(organizationId);
    if (!org) {
      throw new Error(`Organization not found: ${organizationId}`);
    }
    if (!org.representative_dids.includes(did)) {
      org.representative_dids.push(did);
    }
    return org;
  }

  getOrganization(organizationId: string): Organization | undefined {
    return this._orgs.get(organizationId);
  }

  listOrganizations(): Organization[] {
    return Array.from(this._orgs.values());
  }
}
