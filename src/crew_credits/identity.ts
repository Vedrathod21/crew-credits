/**
 * Layer 1 — Identity Layer (PoC + v2.0 Key Lifecycle)
 * Decentralized Identifier (DID) style identities using Ed25519.
 * Supports key rotation, revocation, and key history tracking.
 * CLOUD DYNASTY CREW CREDITS Protocol
 */

import crypto from "node:crypto";

function utcNow(): string {
  return new Date().toISOString();
}

export enum IdentityStatus {
  ACTIVE = "ACTIVE",
  REVOKED = "REVOKED",
}

export interface KeyHistoryEntry {
  key_version: number;
  public_key_pem: string;
  activated_at: string;
  rotated_at: string | null;
  revoked_at: string | null;
  reason?: string;
}

export interface ContributorIdentityData {
  did: string;
  public_key_pem: string;
  display_name: string;
  created_at: string;
  organization_id: string | null;
  roles: string[];
  status: IdentityStatus;
  key_version: number;
  key_history: KeyHistoryEntry[];
  revoked_reason: string | null;
  metadata: Record<string, unknown>;
}

export class ContributorIdentity implements ContributorIdentityData {
  did: string;
  public_key_pem: string;
  display_name: string;
  created_at: string;
  organization_id: string | null;
  roles: string[];
  status: IdentityStatus;
  key_version: number;
  key_history: KeyHistoryEntry[];
  revoked_reason: string | null;
  metadata: Record<string, unknown>;

  constructor(
    data: Omit<
      ContributorIdentityData,
      "status" | "key_version" | "key_history" | "revoked_reason"
    > &
      Partial<
        Pick<
          ContributorIdentityData,
          "status" | "key_version" | "key_history" | "revoked_reason"
        >
      >
  ) {
    this.did = data.did;
    this.public_key_pem = data.public_key_pem;
    this.display_name = data.display_name;
    this.created_at = data.created_at;
    this.organization_id = data.organization_id ?? null;
    this.roles = data.roles ?? [];
    this.status = data.status ?? IdentityStatus.ACTIVE;
    this.key_version = data.key_version ?? 1;
    this.key_history = data.key_history ?? [
      {
        key_version: 1,
        public_key_pem: data.public_key_pem,
        activated_at: data.created_at,
        rotated_at: null,
        revoked_at: null,
      },
    ];
    this.revoked_reason = data.revoked_reason ?? null;
    this.metadata = data.metadata ?? {};
  }

  toDict(): ContributorIdentityData {
    return {
      did: this.did,
      public_key_pem: this.public_key_pem,
      display_name: this.display_name,
      created_at: this.created_at,
      organization_id: this.organization_id,
      roles: [...this.roles],
      status: this.status,
      key_version: this.key_version,
      key_history: this.key_history.map((k) => ({ ...k })),
      revoked_reason: this.revoked_reason,
      metadata: { ...this.metadata },
    };
  }

  static fromDict(data: ContributorIdentityData): ContributorIdentity {
    return new ContributorIdentity(data);
  }
}

export class IdentityManager {
  private _identities = new Map<string, ContributorIdentity>();
  private _privateKeys = new Map<string, crypto.KeyObject>();

  createIdentity(
    displayName: string,
    organizationId: string | null = null,
    roles: string[] = []
  ): ContributorIdentity {
    const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
    const publicPem = String(
      publicKey.export({ type: "spki", format: "pem" })
    );

    const now = utcNow();
    const did = `did:crew:${crypto.randomUUID()}`;
    const identity = new ContributorIdentity({
      did,
      public_key_pem: publicPem,
      display_name: displayName,
      created_at: now,
      organization_id: organizationId,
      roles: [...roles],
      status: IdentityStatus.ACTIVE,
      key_version: 1,
      key_history: [
        {
          key_version: 1,
          public_key_pem: publicPem,
          activated_at: now,
          rotated_at: null,
          revoked_at: null,
        },
      ],
      revoked_reason: null,
      metadata: {},
    });

    this._identities.set(did, identity);
    this._privateKeys.set(did, privateKey);
    return identity;
  }

  registerPublicIdentity(identity: ContributorIdentityData): void {
    if (!this._identities.has(identity.did)) {
      this._identities.set(identity.did, ContributorIdentity.fromDict(identity));
    }
  }

  rotateKey(did: string, reason = "Routine key rotation"): ContributorIdentity {
    const identity = this._identities.get(did);
    if (!identity) {
      throw new Error(`Identity not found: ${did}`);
    }
    if (identity.status === IdentityStatus.REVOKED) {
      throw new Error(`Cannot rotate key for revoked DID: ${did}`);
    }

    const now = utcNow();
    const currentEntry = identity.key_history.find(
      (k) => k.key_version === identity.key_version
    );
    if (currentEntry) {
      currentEntry.rotated_at = now;
      currentEntry.reason = reason;
    }

    const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
    const publicPem = String(
      publicKey.export({ type: "spki", format: "pem" })
    );

    identity.key_version += 1;
    identity.public_key_pem = publicPem;
    identity.key_history.push({
      key_version: identity.key_version,
      public_key_pem: publicPem,
      activated_at: now,
      rotated_at: null,
      revoked_at: null,
    });

    this._privateKeys.set(did, privateKey);
    return identity;
  }

  revokeIdentity(did: string, reason = "Key compromise or deactivation"): ContributorIdentity {
    const identity = this._identities.get(did);
    if (!identity) {
      throw new Error(`Identity not found: ${did}`);
    }
    if (identity.status === IdentityStatus.REVOKED) {
      throw new Error(`Identity already revoked: ${did}`);
    }
    const now = utcNow();
    identity.status = IdentityStatus.REVOKED;
    identity.revoked_reason = reason;
    const currentEntry = identity.key_history.find(
      (k) => k.key_version === identity.key_version
    );
    if (currentEntry) {
      currentEntry.revoked_at = now;
      currentEntry.reason = reason;
    }
    this._privateKeys.delete(did);
    return identity;
  }

  getIdentity(did: string): ContributorIdentity | undefined {
    return this._identities.get(did);
  }

  listIdentities(): ContributorIdentity[] {
    return Array.from(this._identities.values());
  }

  sign(did: string, message: Buffer): Buffer {
    const identity = this._identities.get(did);
    if (identity?.status === IdentityStatus.REVOKED) {
      throw new Error(`Cannot sign with revoked DID: ${did}`);
    }
    const privKey = this._privateKeys.get(did);
    if (!privKey) {
      throw new Error(`No private key for DID: ${did}`);
    }
    return crypto.sign(null, message, privKey);
  }

  verify(
    did: string,
    message: Buffer,
    signature: Buffer,
    allowHistoricalKeys = false
  ): boolean {
    const identity = this._identities.get(did);
    if (!identity) {
      return false;
    }
    if (identity.status === IdentityStatus.REVOKED && !allowHistoricalKeys) {
      return false;
    }
    const candidatePems = allowHistoricalKeys
      ? identity.key_history.map((k) => k.public_key_pem).reverse()
      : [identity.public_key_pem];

    for (const pem of candidatePems) {
      try {
        const pubKey = crypto.createPublicKey(pem);
        if (pubKey.asymmetricKeyType !== "ed25519") {
          continue;
        }
        if (crypto.verify(null, message, pubKey, signature)) {
          return true;
        }
      } catch {
        continue;
      }
    }
    return false;
  }

  exportPublicRegistry(): ContributorIdentityData[] {
    return Array.from(this._identities.values()).map((i) => i.toDict());
  }
}
