/**
 * Event Protocol Layer (PoC + v2.0 Cryptographic Chain Verification)
 * Signed, hash-chained protocol events.
 * CLOUD DYNASTY CREW CREDITS Protocol
 */

import crypto from "node:crypto";

function utcNow(): string {
  return new Date().toISOString();
}

function sortJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortJsonValue);
  }
  if (value !== null && typeof value === "object") {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v !== undefined) {
        sorted[key] = sortJsonValue(v);
      }
    }
    return sorted;
  }
  return value;
}

export function canonicalJson(data: Record<string, unknown>): Buffer {
  return Buffer.from(JSON.stringify(sortJsonValue(data)), "utf-8");
}

export enum EventType {
  IDENTITY_REGISTERED = "IDENTITY_REGISTERED",
  KEY_ROTATED = "KEY_ROTATED",
  KEY_REVOKED = "KEY_REVOKED",
  ORGANIZATION_REGISTERED = "ORGANIZATION_REGISTERED",
  NODE_OWNER_REGISTERED = "NODE_OWNER_REGISTERED",
  PROJECT_CREATED = "PROJECT_CREATED",
  MEMBER_ADDED = "MEMBER_ADDED",
  CONTRIBUTION_SUBMITTED = "CONTRIBUTION_SUBMITTED",
  EVIDENCE_ATTACHED = "EVIDENCE_ATTACHED",
  REVIEW_SUBMITTED = "REVIEW_SUBMITTED",
  CONTRIBUTION_VERIFIED = "CONTRIBUTION_VERIFIED",
  CONTRIBUTION_REJECTED = "CONTRIBUTION_REJECTED",
  APPEAL_OPENED = "APPEAL_OPENED",
  APPEAL_RESOLVED = "APPEAL_RESOLVED",
  RIGHTS_CLAIMED = "RIGHTS_CLAIMED",
  AGREEMENT_RECORDED = "AGREEMENT_RECORDED",
  AGREEMENT_SIGNED = "AGREEMENT_SIGNED",
  CREDIT_ISSUED = "CREDIT_ISSUED",
  REWARD_OBLIGATION = "REWARD_OBLIGATION",
  PAYMENT_RECORDED = "PAYMENT_RECORDED",
  ROYALTY_DISTRIBUTED = "ROYALTY_DISTRIBUTED",
  REVENUE_SHARED = "REVENUE_SHARED",
  LEDGER_REVERSAL = "LEDGER_REVERSAL",
  DISPUTE_OPENED = "DISPUTE_OPENED",
  DISPUTE_RESOLVED = "DISPUTE_RESOLVED",
  GOVERNANCE_PROPOSAL = "GOVERNANCE_PROPOSAL",
  GOVERNANCE_VOTE = "GOVERNANCE_VOTE",
}

export interface EventData {
  event_id: string;
  event_type: string;
  schema_version: string;
  project_id: string | null;
  actor_did: string;
  sequence: number;
  timestamp: string;
  payload: Record<string, unknown>;
  payload_hash: string;
  previous_event_hash: string | null;
  signature: string | null;
  evidence_refs: string[];
}

export class ProtocolEvent implements EventData {
  event_id: string;
  event_type: string;
  schema_version: string;
  project_id: string | null;
  actor_did: string;
  sequence: number;
  timestamp: string;
  payload: Record<string, unknown>;
  payload_hash: string;
  previous_event_hash: string | null;
  signature: string | null;
  evidence_refs: string[];

  constructor(data: EventData) {
    this.event_id = data.event_id;
    this.event_type = data.event_type;
    this.schema_version = data.schema_version;
    this.project_id = data.project_id ?? null;
    this.actor_did = data.actor_did;
    this.sequence = data.sequence;
    this.timestamp = data.timestamp;
    this.payload = data.payload;
    this.payload_hash = data.payload_hash;
    this.previous_event_hash = data.previous_event_hash ?? null;
    this.signature = data.signature ?? null;
    this.evidence_refs = data.evidence_refs ?? [];
  }

  toDict(): EventData {
    return {
      event_id: this.event_id,
      event_type: this.event_type,
      schema_version: this.schema_version,
      project_id: this.project_id,
      actor_did: this.actor_did,
      sequence: this.sequence,
      timestamp: this.timestamp,
      payload: this.payload,
      payload_hash: this.payload_hash,
      previous_event_hash: this.previous_event_hash,
      signature: this.signature,
      evidence_refs: [...this.evidence_refs],
    };
  }

  unsignedPayload(): Record<string, unknown> {
    return {
      event_id: this.event_id,
      event_type: this.event_type,
      schema_version: this.schema_version,
      project_id: this.project_id,
      actor_did: this.actor_did,
      sequence: this.sequence,
      timestamp: this.timestamp,
      payload: this.payload,
      payload_hash: this.payload_hash,
      previous_event_hash: this.previous_event_hash,
      evidence_refs: this.evidence_refs,
    };
  }

  computePayloadHash(): string {
    return crypto
      .createHash("sha256")
      .update(canonicalJson(this.payload))
      .digest("hex");
  }

  computeEventHash(): string {
    return crypto
      .createHash("sha256")
      .update(canonicalJson(this.unsignedPayload()))
      .digest("hex");
  }
}

export class EventStore {
  private _events: ProtocolEvent[] = [];
  private _byId = new Map<string, ProtocolEvent>();
  private _lastHash: string | null = null;
  private _sequence = 0;

  get lastHash(): string | null {
    return this._lastHash;
  }

  get sequence(): number {
    return this._sequence;
  }

  append(event: ProtocolEvent): ProtocolEvent {
    if (this._byId.has(event.event_id)) {
      throw new Error(`Duplicate event_id: ${event.event_id}`);
    }
    if (event.previous_event_hash !== this._lastHash) {
      throw new Error("Hash chain broken: previous_event_hash mismatch");
    }
    if (event.sequence !== this._sequence + 1) {
      throw new Error(
        `Sequence mismatch: expected ${this._sequence + 1}, got ${event.sequence}`
      );
    }
    if (event.payload_hash !== event.computePayloadHash()) {
      throw new Error("Payload integrity check failed: payload_hash mismatch");
    }

    this._events.push(event);
    this._byId.set(event.event_id, event);
    this._lastHash = event.computeEventHash();
    this._sequence = event.sequence;
    return event;
  }

  get(eventId: string): ProtocolEvent | undefined {
    return this._byId.get(eventId);
  }

  allEvents(): ProtocolEvent[] {
    return [...this._events];
  }

  eventsForProject(projectId: string): ProtocolEvent[] {
    return this._events.filter((e) => e.project_id === projectId);
  }

  verifyChain(): boolean {
    let prev: string | null = null;
    for (let i = 0; i < this._events.length; i++) {
      const event = this._events[i];
      if (event.previous_event_hash !== prev) {
        return false;
      }
      if (event.sequence !== i + 1) {
        return false;
      }
      if (event.payload_hash !== event.computePayloadHash()) {
        return false;
      }
      prev = event.computeEventHash();
    }
    return true;
  }

  createEvent(
    eventType: EventType | string,
    actorDid: string,
    payload: Record<string, unknown>,
    projectId: string | null = null,
    evidenceRefs: string[] = [],
    schemaVersion = "0.2.0"
  ): ProtocolEvent {
    const nextSeq = this._sequence + 1;
    const eventId = crypto.randomUUID();
    const payloadHash = crypto
      .createHash("sha256")
      .update(canonicalJson(payload))
      .digest("hex");

    return new ProtocolEvent({
      event_id: eventId,
      event_type: eventType,
      schema_version: schemaVersion,
      project_id: projectId,
      actor_did: actorDid,
      sequence: nextSeq,
      timestamp: utcNow(),
      payload,
      payload_hash: payloadHash,
      previous_event_hash: this._lastHash,
      signature: null,
      evidence_refs: [...evidenceRefs],
    });
  }
}
