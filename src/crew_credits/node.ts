/**
 * Node Architecture & Multi-Node Replication Cluster (PoC + v2.0 Peer Verification)
 * CLOUD DYNASTY CREW CREDITS Protocol
 */

import crypto from "node:crypto";
import { IdentityManager } from "./identity.js";
import { EventStore, ProtocolEvent, canonicalJson } from "./events.js";
import { ContributionRegistry } from "./contribution.js";
import { VerificationEngine } from "./verification.js";
import { FinancialLedger } from "./ledger.js";
import { OwnershipRegistry } from "./ownership.js";
import { GovernanceAndDisputeEngine } from "./governance.js";
import { OrganizationRegistry } from "./organization.js";

export enum NodeType {
  IDENTITY = "IDENTITY",
  GOVERNANCE = "GOVERNANCE",
  VERIFICATION = "VERIFICATION",
  STORAGE = "STORAGE",
  LEDGER = "LEDGER",
  INDEXER = "INDEXER",
  AUDIT = "AUDIT",
  GATEWAY = "GATEWAY",
  FULL = "FULL",
}

export interface NodeHealth {
  node_id: string;
  node_type: string;
  display_name: string;
  owner_did: string | null;
  owner_name: string | null;
  operator_role: string;
  event_count: number;
  chain_valid: boolean;
  identity_count: number;
  organization_count: number;
  contribution_count: number;
  ledger_balanced: boolean;
  agreement_count: number;
  dispute_count: number;
  peers: string[];
}

export class Node {
  node_id: string;
  node_type: NodeType;
  display_name: string;
  owner_did: string | null = null;
  owner_name: string | null = null;
  operator_role: string;
  identity_manager: IdentityManager;
  organization_registry: OrganizationRegistry;
  event_store: EventStore;
  contribution_registry: ContributionRegistry;
  verification_engine: VerificationEngine;
  ledger: FinancialLedger;
  ownership_registry: OwnershipRegistry;
  governance: GovernanceAndDisputeEngine;
  peers: string[];

  constructor(
    nodeId: string,
    nodeType: NodeType,
    displayName: string,
    peers: string[] = [],
    operatorRole = "Protocol Node Operator"
  ) {
    this.node_id = nodeId;
    this.node_type = nodeType;
    this.display_name = displayName;
    this.operator_role = operatorRole;
    this.identity_manager = new IdentityManager();
    this.organization_registry = new OrganizationRegistry();
    this.event_store = new EventStore();
    this.contribution_registry = new ContributionRegistry();
    this.verification_engine = new VerificationEngine(
      this.contribution_registry
    );
    this.ledger = new FinancialLedger();
    this.ownership_registry = new OwnershipRegistry();
    this.governance = new GovernanceAndDisputeEngine();
    this.peers = peers;
  }

  static create(
    nodeType: NodeType,
    displayName: string,
    operatorRole = "Protocol Node Operator"
  ): Node {
    return new Node(
      `node-${crypto.randomUUID()}`,
      nodeType,
      displayName,
      [],
      operatorRole
    );
  }

  setOwner(ownerDid: string, ownerName: string, operatorRole?: string): void {
    this.owner_did = ownerDid;
    this.owner_name = ownerName;
    if (operatorRole && operatorRole.trim()) {
      this.operator_role = operatorRole.trim();
    }
  }

  signAndAppend(event: ProtocolEvent, actorDid: string): ProtocolEvent {
    const message = canonicalJson(event.unsignedPayload());
    const signature = this.identity_manager.sign(actorDid, message);
    event.signature = signature.toString("hex");
    if (!this.identity_manager.verify(actorDid, message, signature)) {
      throw new Error("Signature verification failed before append");
    }
    return this.event_store.append(event);
  }

  replicateEvent(event: ProtocolEvent, verifySignature = true): boolean {
    try {
      if (event.payload_hash !== event.computePayloadHash()) {
        return false;
      }
      if (verifySignature) {
        if (!event.signature) {
          return false;
        }
        const message = canonicalJson(event.unsignedPayload());
        const sigBuf = Buffer.from(event.signature, "hex");
        if (
          !this.identity_manager.verify(event.actor_did, message, sigBuf, true)
        ) {
          return false;
        }
      }
      if (event.sequence === this.event_store.sequence + 1) {
        const cloned = new ProtocolEvent(event.toDict());
        this.event_store.append(cloned);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  health(): NodeHealth {
    return {
      node_id: this.node_id,
      node_type: this.node_type,
      display_name: this.display_name,
      owner_did: this.owner_did,
      owner_name: this.owner_name,
      operator_role: this.operator_role,
      event_count: this.event_store.allEvents().length,
      chain_valid: this.event_store.verifyChain(),
      identity_count: this.identity_manager.listIdentities().length,
      organization_count: this.organization_registry.listOrganizations().length,
      contribution_count: this.contribution_registry.listContributions().length,
      ledger_balanced: this.ledger.isBalanced(),
      agreement_count: this.ownership_registry.listAgreements().length,
      dispute_count: this.governance.listDisputes().length,
      peers: [...this.peers],
    };
  }
}

export interface ReplicationReport {
  source_node_id: string;
  peer_node_id: string;
  peer_node_type: string;
  events_replicated: number;
  peer_sequence: number;
  peer_chain_valid: boolean;
}

export class NodeCluster {
  primary: Node;
  peers: Node[];

  constructor(primary: Node, peers: Node[] = []) {
    this.primary = primary;
    this.peers = peers;
    this.primary.peers = peers.map((p) => p.node_id);
  }

  static createDefault(primaryName = "Cloud Dynasty Node — Alpha (FULL)"): NodeCluster {
    const primary = Node.create(
      NodeType.FULL,
      primaryName,
      "Primary Full Node Owner"
    );
    const auditNode = Node.create(
      NodeType.AUDIT,
      "Independent Audit Peer — Beta",
      "Independent Audit Node Owner"
    );
    const ledgerNode = Node.create(
      NodeType.LEDGER,
      "Replicated Ledger Peer — Gamma",
      "Replicated Ledger Node Owner"
    );
    return new NodeCluster(primary, [auditNode, ledgerNode]);
  }

  allNodes(): Node[] {
    return [this.primary, ...this.peers];
  }

  setNodeOwner(
    nodeId: string,
    ownerDid: string,
    ownerName: string,
    operatorRole?: string
  ): Node {
    const target = this.allNodes().find((n) => n.node_id === nodeId);
    if (!target) {
      throw new Error(`Node not found in cluster: ${nodeId}`);
    }
    target.setOwner(ownerDid, ownerName, operatorRole);
    return target;
  }

  syncPeers(): ReplicationReport[] {
    const publicRegistry = this.primary.identity_manager.exportPublicRegistry();
    const events = this.primary.event_store.allEvents();
    const reports: ReplicationReport[] = [];

    for (const peer of this.peers) {
      for (const pubIdent of publicRegistry) {
        peer.identity_manager.registerPublicIdentity(pubIdent);
      }
      let replicated = 0;
      for (const evt of events) {
        if (evt.sequence > peer.event_store.sequence) {
          if (peer.replicateEvent(evt, true)) {
            replicated += 1;
          }
        }
      }
      reports.push({
        source_node_id: this.primary.node_id,
        peer_node_id: peer.node_id,
        peer_node_type: peer.node_type,
        events_replicated: replicated,
        peer_sequence: peer.event_store.sequence,
        peer_chain_valid: peer.event_store.verifyChain(),
      });
    }
    return reports;
  }

  peerHealth(): NodeHealth[] {
    return this.peers.map((p) => p.health());
  }
}
