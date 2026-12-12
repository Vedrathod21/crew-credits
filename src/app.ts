/**
 * CLOUD DYNASTY — CREW CREDITS
 * Express Application Factory (v2.0 Evolution)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express, { Express, NextFunction, Request, Response, Router } from "express";
import {
  Node,
  NodeCluster,
  EventType,
  ContributionStatus,
  ReviewDecision,
  AgreementType,
  RightsCategory,
  INDUSTRY_TEMPLATES,
  generateOfficialCreditRoll,
  analyzeNodeIntelligence,
  saveCheckpoint,
  canonicalJson,
  runDemo,
  ReplicationReport,
} from "./crew_credits/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function pickExistingPath(candidates: string[]): string {
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
}

export function createApp(): Express {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  let activeCluster: NodeCluster;
  let activeNode: Node;
  let lastReplication: ReplicationReport[] = [];
  let demoLogs: string[] = [];

  function initWithDemo(): void {
    const result = runDemo();
    activeCluster = result.cluster;
    activeNode = result.node;
    lastReplication = result.replication;
    demoLogs = result.logs;
  }

  initWithDemo();

  function serializeState() {
    const contributions = activeNode.contribution_registry
      .listContributions()
      .map((c) => {
        const evs = c.evidence_ids
          .map((id) =>
            activeNode.contribution_registry.getEvidence(id)?.toDict()
          )
          .filter(Boolean);
        const summary = activeNode.verification_engine.getStatusSummary(
          c.contribution_id
        );
        const reviews = activeNode.verification_engine
          .getReviews(c.contribution_id)
          .map((r) => r.toDict());
        return {
          ...c.toDict(),
          evidence: evs,
          verification: summary,
          reviews,
        };
      });

    const projects = activeNode.contribution_registry.listProjects();
    const allClusterNodes = activeCluster.allNodes();
    const creditRolls = projects.map((p) =>
      generateOfficialCreditRoll(
        p.project_id,
        activeNode.contribution_registry,
        activeNode.identity_manager,
        activeNode.verification_engine,
        allClusterNodes,
        activeNode.ledger
      )
    );

    return {
      health: activeNode.health(),
      cluster: {
        all_nodes: allClusterNodes.map((n) => n.health()),
        peers: activeCluster.peerHealth(),
        last_replication: lastReplication,
      },
      demo_logs: demoLogs,
      templates: INDUSTRY_TEMPLATES,
      identities: activeNode.identity_manager.exportPublicRegistry(),
      organizations: activeNode.organization_registry.listOrganizations(),
      projects,
      contributions,
      credit_rolls: creditRolls,
      ownership: {
        claims: activeNode.ownership_registry.listClaims(),
        agreements: activeNode.ownership_registry.listAgreements(),
      },
      governance: {
        disputes: activeNode.governance.listDisputes(),
        proposals: activeNode.governance.listProposals(),
      },
      intelligence: analyzeNodeIntelligence(activeNode, allClusterNodes),
      events: activeNode.event_store.allEvents().map((e) => ({
        ...e.toDict(),
        event_hash: e.computeEventHash(),
      })),
      ledger: {
        balanced: activeNode.ledger.isBalanced(),
        currency_summary: activeNode.ledger.currencySummary(),
        total_debits_inr: activeNode.ledger.totalDebits("INR"),
        total_debits_credit: activeNode.ledger.totalDebits("CREDIT"),
        entries: activeNode.ledger.allEntries().map((e) => e.toDict()),
        balances: activeNode.ledger.allBalances(),
      },
    };
  }

  const apiRouter = Router();

  apiRouter.get("/health", (_req: Request, res: Response) => {
    res.json(activeNode.health());
  });

  apiRouter.get("/state", (_req: Request, res: Response) => {
    res.json(serializeState());
  });

  apiRouter.get("/templates", (_req: Request, res: Response) => {
    res.json({ templates: INDUSTRY_TEMPLATES });
  });

  apiRouter.get("/intelligence", (_req: Request, res: Response) => {
    res.json(analyzeNodeIntelligence(activeNode, activeCluster.allNodes()));
  });

  apiRouter.get("/credits/roll/:projectId", (req: Request, res: Response) => {
    try {
      const roll = generateOfficialCreditRoll(
        String(req.params.projectId),
        activeNode.contribution_registry,
        activeNode.identity_manager,
        activeNode.verification_engine,
        activeCluster.allNodes(),
        activeNode.ledger
      );
      res.json(roll);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  apiRouter.get("/openapi.json", (_req: Request, res: Response) => {
    const specPath = pickExistingPath([
      path.join(process.cwd(), "docs", "openapi.json"),
      path.join(__dirname, "..", "docs", "openapi.json"),
      path.join(__dirname, "..", "..", "docs", "openapi.json"),
    ]);
    if (!fs.existsSync(specPath)) {
      return res.status(404).json({ error: "OpenAPI specification not found" });
    }
    res.type("application/json").send(fs.readFileSync(specPath, "utf-8"));
  });

  apiRouter.get("/export", (_req: Request, res: Response) => {
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="crew-credits-export.json"'
    );
    res.json({
      exported_at: new Date().toISOString(),
      protocol_version: "0.2.0",
      ...serializeState(),
    });
  });

  apiRouter.post("/checkpoint/save", (_req: Request, res: Response) => {
    try {
      const savedPath = saveCheckpoint({
        saved_at: new Date().toISOString(),
        ...serializeState(),
      });
      res.json({ saved: true, path: path.basename(savedPath) });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/demo/run", (_req: Request, res: Response) => {
    initWithDemo();
    res.json(serializeState());
  });

  apiRouter.post("/node/reset", (req: Request, res: Response) => {
    const displayName =
      typeof req.body?.display_name === "string" && req.body.display_name.trim()
        ? req.body.display_name.trim()
        : "Cloud Dynasty Node — Alpha (FULL)";
    activeCluster = NodeCluster.createDefault(displayName);
    activeNode = activeCluster.primary;
    lastReplication = [];
    demoLogs = [
      `Initialized clean node cluster: primary=${activeNode.node_id} (${activeNode.display_name}), peers=${activeCluster.peers.length}`,
    ];
    res.json(serializeState());
  });

  // 1. Identities & Key Lifecycle
  apiRouter.post("/identities", (req: Request, res: Response) => {
    try {
      const { display_name, organization_id, roles } = req.body ?? {};
      if (
        !display_name ||
        typeof display_name !== "string" ||
        !display_name.trim()
      ) {
        return res.status(400).json({ error: "display_name is required" });
      }
      const roleList = Array.isArray(roles)
        ? roles.map(String)
        : typeof roles === "string"
          ? roles
              .split(",")
              .map((r) => r.trim())
              .filter(Boolean)
          : [];
      const identity = activeNode.identity_manager.createIdentity(
        display_name.trim(),
        organization_id ? String(organization_id) : null,
        roleList
      );
      const evt = activeNode.event_store.createEvent(
        EventType.IDENTITY_REGISTERED,
        identity.did,
        {
          did: identity.did,
          display_name: identity.display_name,
          roles: identity.roles,
        }
      );
      activeNode.signAndAppend(evt, identity.did);
      res
        .status(201)
        .json({ identity: identity.toDict(), state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/identities/:did/rotate", (req: Request, res: Response) => {
    try {
      const did = decodeURIComponent(String(req.params.did));
      const reason =
        typeof req.body?.reason === "string" && req.body.reason.trim()
          ? req.body.reason.trim()
          : "Routine key rotation";
      const identity = activeNode.identity_manager.rotateKey(did, reason);
      const evt = activeNode.event_store.createEvent(
        EventType.KEY_ROTATED,
        did,
        { did, key_version: identity.key_version, reason }
      );
      activeNode.signAndAppend(evt, did);
      res.json({ identity: identity.toDict(), state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/identities/:did/revoke", (req: Request, res: Response) => {
    try {
      const did = decodeURIComponent(String(req.params.did));
      const reason =
        typeof req.body?.reason === "string" && req.body.reason.trim()
          ? req.body.reason.trim()
          : "Revoked by identity holder";
      const evt = activeNode.event_store.createEvent(
        EventType.KEY_REVOKED,
        did,
        { did, reason }
      );
      activeNode.signAndAppend(evt, did);
      const identity = activeNode.identity_manager.revokeIdentity(did, reason);
      res.json({ identity: identity.toDict(), state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/identities/sign", (req: Request, res: Response) => {
    try {
      const { did, message } = req.body ?? {};
      if (!did || typeof message !== "string") {
        return res.status(400).json({ error: "did and message are required" });
      }
      const sig = activeNode.identity_manager.sign(
        String(did),
        Buffer.from(message, "utf-8")
      );
      res.json({ did, message, signature_hex: sig.toString("hex") });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/identities/verify", (req: Request, res: Response) => {
    try {
      const { did, message, signature_hex } = req.body ?? {};
      if (
        !did ||
        typeof message !== "string" ||
        typeof signature_hex !== "string"
      ) {
        return res
          .status(400)
          .json({ error: "did, message, and signature_hex are required" });
      }
      const valid = activeNode.identity_manager.verify(
        String(did),
        Buffer.from(message, "utf-8"),
        Buffer.from(signature_hex, "hex")
      );
      res.json({ valid });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // 2. Organizations
  apiRouter.post("/organizations", (req: Request, res: Response) => {
    try {
      const { name, org_type, created_by_did } = req.body ?? {};
      if (!name || !created_by_did) {
        return res
          .status(400)
          .json({ error: "name and created_by_did are required" });
      }
      if (!activeNode.identity_manager.getIdentity(String(created_by_did))) {
        return res
          .status(404)
          .json({ error: `Identity not found: ${created_by_did}` });
      }
      const org = activeNode.organization_registry.createOrganization(
        String(name),
        org_type || "PRODUCTION_HOUSE",
        String(created_by_did)
      );
      const evt = activeNode.event_store.createEvent(
        EventType.ORGANIZATION_REGISTERED,
        String(created_by_did),
        { organization_id: org.organization_id, name: org.name, org_type: org.org_type }
      );
      activeNode.signAndAppend(evt, String(created_by_did));
      res.status(201).json({ organization: org, state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/organizations/:id/verify", (req: Request, res: Response) => {
    try {
      const org = activeNode.organization_registry.verifyOrganization(
        String(req.params.id)
      );
      res.json({ organization: org, state: serializeState() });
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  // 3. Projects
  apiRouter.post("/projects", (req: Request, res: Response) => {
    try {
      const {
        title,
        organization_id,
        created_by,
        description,
        industry_template,
      } = req.body ?? {};
      if (!title || !created_by) {
        return res
          .status(400)
          .json({ error: "title and created_by (DID) are required" });
      }
      if (!activeNode.identity_manager.getIdentity(String(created_by))) {
        return res
          .status(404)
          .json({ error: `Identity not found: ${created_by}` });
      }
      const project = activeNode.contribution_registry.createProject(
        String(title),
        String(organization_id || "org-cloud-dynasty"),
        String(created_by),
        String(description || ""),
        String(industry_template || "film-media")
      );
      const evt = activeNode.event_store.createEvent(
        EventType.PROJECT_CREATED,
        String(created_by),
        {
          project_id: project.project_id,
          title: project.title,
          industry_template: project.industry_template,
        },
        project.project_id
      );
      activeNode.signAndAppend(evt, String(created_by));
      res.status(201).json({ project, state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/projects/:id/members", (req: Request, res: Response) => {
    try {
      const projectId = String(req.params.id);
      const { did, role } = req.body ?? {};
      if (!did || !role) {
        return res.status(400).json({ error: "did and role are required" });
      }
      activeNode.contribution_registry.addMember(
        projectId,
        String(did),
        String(role)
      );
      const evt = activeNode.event_store.createEvent(
        EventType.MEMBER_ADDED,
        String(did),
        { project_id: projectId, did, role },
        projectId
      );
      activeNode.signAndAppend(evt, String(did));
      res.json({ state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.get("/projects/:id/credits", (req: Request, res: Response) => {
    try {
      const roll = generateOfficialCreditRoll(
        String(req.params.id),
        activeNode.contribution_registry,
        activeNode.identity_manager,
        activeNode.verification_engine
      );
      res.json(roll);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  // 4. Contributions & Evidence
  apiRouter.post("/contributions", (req: Request, res: Response) => {
    try {
      const {
        project_id,
        contributor_did,
        role,
        title,
        description,
        department,
        evidence_filename,
        evidence_content,
        evidence_media_type,
      } = req.body ?? {};
      if (!project_id || !contributor_did || !role || !title) {
        return res.status(400).json({
          error: "project_id, contributor_did, role, and title are required",
        });
      }
      if (!activeNode.identity_manager.getIdentity(String(contributor_did))) {
        return res
          .status(404)
          .json({ error: `Identity not found: ${contributor_did}` });
      }

      const contrib = activeNode.contribution_registry.submitContribution(
        String(project_id),
        String(contributor_did),
        String(role),
        String(title),
        String(description || ""),
        department ? String(department) : null
      );

      if (evidence_filename && evidence_content) {
        activeNode.contribution_registry.attachEvidence(
          contrib.contribution_id,
          String(evidence_filename),
          Buffer.from(String(evidence_content), "utf-8"),
          String(evidence_media_type || "text/plain"),
          String(contributor_did),
          "Submitted with contribution"
        );
      }

      const evt = activeNode.event_store.createEvent(
        EventType.CONTRIBUTION_SUBMITTED,
        String(contributor_did),
        {
          contribution_id: contrib.contribution_id,
          title: contrib.title,
          role: contrib.role,
        },
        String(project_id),
        contrib.evidence_ids
      );
      activeNode.signAndAppend(evt, String(contributor_did));

      res
        .status(201)
        .json({ contribution: contrib.toDict(), state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post(
    "/contributions/:id/evidence",
    (req: Request, res: Response) => {
      try {
        const contribId = String(req.params.id);
        const { filename, content, media_type, uploaded_by, description } =
          req.body ?? {};
        if (!filename || !content || !uploaded_by) {
          return res
            .status(400)
            .json({ error: "filename, content, and uploaded_by are required" });
        }
        const ev = activeNode.contribution_registry.attachEvidence(
          contribId,
          String(filename),
          Buffer.from(String(content), "utf-8"),
          String(media_type || "text/plain"),
          String(uploaded_by),
          String(description || "")
        );
        const contrib =
          activeNode.contribution_registry.getContribution(contribId);
        const evt = activeNode.event_store.createEvent(
          EventType.EVIDENCE_ATTACHED,
          String(uploaded_by),
          {
            contribution_id: contribId,
            evidence_id: ev.evidence_id,
            content_hash: ev.content_hash,
          },
          contrib?.project_id ?? null,
          [ev.evidence_id]
        );
        activeNode.signAndAppend(evt, String(uploaded_by));
        res.status(201).json({ evidence: ev.toDict(), state: serializeState() });
      } catch (err) {
        res.status(400).json({ error: (err as Error).message });
      }
    }
  );

  // 5. Verification Engine & Appeals
  apiRouter.post(
    "/contributions/:id/reviewers",
    (req: Request, res: Response) => {
      try {
        const contribId = String(req.params.id);
        const { reviewer_dids } = req.body ?? {};
        if (!Array.isArray(reviewer_dids) || reviewer_dids.length === 0) {
          return res
            .status(400)
            .json({ error: "reviewer_dids array is required" });
        }
        activeNode.verification_engine.assignReviewers(
          contribId,
          reviewer_dids.map(String)
        );
        res.json({ state: serializeState() });
      } catch (err) {
        res.status(400).json({ error: (err as Error).message });
      }
    }
  );

  apiRouter.post("/contributions/:id/reviews", (req: Request, res: Response) => {
    try {
      const contribId = String(req.params.id);
      const { reviewer_did, decision, comments, conflict_declared } =
        req.body ?? {};
      if (!reviewer_did || !decision) {
        return res
          .status(400)
          .json({ error: "reviewer_did and decision are required" });
      }
      if (!Object.values(ReviewDecision).includes(decision)) {
        return res.status(400).json({ error: `Invalid decision: ${decision}` });
      }
      const review = activeNode.verification_engine.submitReview(
        contribId,
        String(reviewer_did),
        decision as ReviewDecision,
        String(comments || ""),
        Boolean(conflict_declared)
      );
      const contrib =
        activeNode.contribution_registry.getContribution(contribId);
      const evt = activeNode.event_store.createEvent(
        EventType.REVIEW_SUBMITTED,
        String(reviewer_did),
        {
          contribution_id: contribId,
          review_id: review.review_id,
          decision: review.decision,
          resulting_status: contrib?.status ?? null,
        },
        contrib?.project_id ?? null
      );
      activeNode.signAndAppend(evt, String(reviewer_did));
      res.status(201).json({ review: review.toDict(), state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/contributions/:id/appeals", (req: Request, res: Response) => {
    try {
      const contribId = String(req.params.id);
      const { appellant_did, reason } = req.body ?? {};
      if (!appellant_did || !reason) {
        return res
          .status(400)
          .json({ error: "appellant_did and reason are required" });
      }
      const appeal = activeNode.verification_engine.appealContribution(
        contribId,
        String(appellant_did),
        String(reason)
      );
      const contrib =
        activeNode.contribution_registry.getContribution(contribId);
      const evt = activeNode.event_store.createEvent(
        EventType.APPEAL_OPENED,
        String(appellant_did),
        { contribution_id: contribId, appeal_id: appeal.appeal_id, reason },
        contrib?.project_id ?? null
      );
      activeNode.signAndAppend(evt, String(appellant_did));
      res.status(201).json({ appeal, state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post(
    "/contributions/:id/appeals/:appealId/resolve",
    (req: Request, res: Response) => {
      try {
        const contribId = String(req.params.id);
        const appealId = String(req.params.appealId);
        const { arbiter_did, final_decision, resolution_notes } =
          req.body ?? {};
        if (!arbiter_did || !final_decision) {
          return res
            .status(400)
            .json({ error: "arbiter_did and final_decision are required" });
        }
        if (
          final_decision !== ContributionStatus.APPROVED &&
          final_decision !== ContributionStatus.REJECTED &&
          final_decision !== ContributionStatus.FINAL
        ) {
          return res
            .status(400)
            .json({ error: `Invalid appeal final_decision: ${final_decision}` });
        }
        const appeal = activeNode.verification_engine.resolveAppeal(
          contribId,
          appealId,
          String(arbiter_did),
          final_decision,
          String(resolution_notes || "")
        );
        const contrib =
          activeNode.contribution_registry.getContribution(contribId);
        const evt = activeNode.event_store.createEvent(
          EventType.APPEAL_RESOLVED,
          String(arbiter_did),
          {
            contribution_id: contribId,
            appeal_id: appealId,
            final_decision,
          },
          contrib?.project_id ?? null
        );
        activeNode.signAndAppend(evt, String(arbiter_did));
        res.json({ appeal, state: serializeState() });
      } catch (err) {
        res.status(400).json({ error: (err as Error).message });
      }
    }
  );

  // 6. Ownership & Agreements
  apiRouter.post("/rights-claims", (req: Request, res: Response) => {
    try {
      const {
        project_id,
        contribution_id,
        holder_did,
        rights_category,
        scope_description,
        retained_by_contributor,
        agreement_id,
      } = req.body ?? {};
      if (
        !project_id ||
        !contribution_id ||
        !holder_did ||
        !rights_category
      ) {
        return res.status(400).json({
          error:
            "project_id, contribution_id, holder_did, and rights_category are required",
        });
      }
      if (!Object.values(RightsCategory).includes(rights_category)) {
        return res
          .status(400)
          .json({ error: `Invalid rights_category: ${rights_category}` });
      }
      const claim = activeNode.ownership_registry.recordRightsClaim(
        String(project_id),
        String(contribution_id),
        String(holder_did),
        rights_category as RightsCategory,
        String(scope_description || ""),
        retained_by_contributor !== false,
        agreement_id ? String(agreement_id) : null
      );
      const evt = activeNode.event_store.createEvent(
        EventType.RIGHTS_CLAIMED,
        String(holder_did),
        {
          rights_id: claim.rights_id,
          contribution_id: claim.contribution_id,
          rights_category: claim.rights_category,
          retained_by_contributor: claim.retained_by_contributor,
        },
        String(project_id)
      );
      activeNode.signAndAppend(evt, String(holder_did));
      res.status(201).json({ claim, state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/agreements", (req: Request, res: Response) => {
    try {
      const {
        project_id,
        title,
        agreement_type,
        terms_summary,
        party_dids,
        creator_did,
      } = req.body ?? {};
      if (
        !project_id ||
        !title ||
        !agreement_type ||
        !Array.isArray(party_dids) ||
        party_dids.length === 0
      ) {
        return res.status(400).json({
          error:
            "project_id, title, agreement_type, and party_dids array are required",
        });
      }
      if (!Object.values(AgreementType).includes(agreement_type)) {
        return res
          .status(400)
          .json({ error: `Invalid agreement_type: ${agreement_type}` });
      }
      const agreement = activeNode.ownership_registry.createAgreement(
        String(project_id),
        String(title),
        agreement_type as AgreementType,
        String(terms_summary || ""),
        party_dids.map(String)
      );
      const actor = creator_did ? String(creator_did) : String(party_dids[0]);
      const evt = activeNode.event_store.createEvent(
        EventType.AGREEMENT_RECORDED,
        actor,
        {
          agreement_id: agreement.agreement_id,
          title: agreement.title,
          terms_hash: agreement.terms_hash,
        },
        String(project_id)
      );
      activeNode.signAndAppend(evt, actor);
      res.status(201).json({ agreement, state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/agreements/:id/sign", (req: Request, res: Response) => {
    try {
      const agreementId = String(req.params.id);
      const { signer_did } = req.body ?? {};
      if (!signer_did) {
        return res.status(400).json({ error: "signer_did is required" });
      }
      const agreement =
        activeNode.ownership_registry.getAgreement(agreementId);
      if (!agreement) {
        return res
          .status(404)
          .json({ error: `Agreement not found: ${agreementId}` });
      }
      const sigHex = activeNode.identity_manager
        .sign(String(signer_did), Buffer.from(agreement.terms_hash, "utf-8"))
        .toString("hex");
      const updated = activeNode.ownership_registry.signAgreement(
        agreementId,
        String(signer_did),
        sigHex
      );
      const evt = activeNode.event_store.createEvent(
        EventType.AGREEMENT_SIGNED,
        String(signer_did),
        {
          agreement_id: agreementId,
          status: updated.status,
        },
        updated.project_id
      );
      activeNode.signAndAppend(evt, String(signer_did));
      res.json({ agreement: updated, state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // 7. Financial Ledger
  apiRouter.post("/ledger/cash-obligation", (req: Request, res: Response) => {
    try {
      const {
        project_id,
        contributor_did,
        amount,
        currency,
        description,
        idempotency_key,
      } = req.body ?? {};
      if (!project_id || !contributor_did || amount === undefined) {
        return res.status(400).json({
          error: "project_id, contributor_did, and amount are required",
        });
      }
      const entry = activeNode.ledger.recordCashObligation(
        String(project_id),
        String(contributor_did),
        amount,
        String(currency || "INR"),
        String(description || "Contractual cash reward obligation"),
        idempotency_key ? String(idempotency_key) : null
      );
      const evt = activeNode.event_store.createEvent(
        EventType.REWARD_OBLIGATION,
        String(contributor_did),
        {
          entry_id: entry.entry_id,
          amount: entry.amount,
          currency: entry.currency,
        },
        String(project_id)
      );
      activeNode.signAndAppend(evt, String(contributor_did));
      res.status(201).json({ entry: entry.toDict(), state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/ledger/payment", (req: Request, res: Response) => {
    try {
      const {
        contributor_did,
        amount,
        currency,
        reference,
        project_id,
        idempotency_key,
      } = req.body ?? {};
      if (!contributor_did || amount === undefined) {
        return res
          .status(400)
          .json({ error: "contributor_did and amount are required" });
      }
      const entry = activeNode.ledger.recordPayment(
        String(contributor_did),
        amount,
        String(currency || "INR"),
        String(reference || ""),
        project_id ? String(project_id) : null,
        idempotency_key ? String(idempotency_key) : null,
        true
      );
      const evt = activeNode.event_store.createEvent(
        EventType.PAYMENT_RECORDED,
        String(contributor_did),
        {
          entry_id: entry.entry_id,
          amount: entry.amount,
          currency: entry.currency,
          reference: entry.reference,
        },
        project_id ? String(project_id) : null
      );
      activeNode.signAndAppend(evt, String(contributor_did));
      res.status(201).json({ entry: entry.toDict(), state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/ledger/credits", (req: Request, res: Response) => {
    try {
      const {
        contributor_did,
        amount,
        project_id,
        description,
        idempotency_key,
      } = req.body ?? {};
      if (!contributor_did || amount === undefined) {
        return res
          .status(400)
          .json({ error: "contributor_did and amount are required" });
      }
      const entry = activeNode.ledger.issuePlatformCredits(
        String(contributor_did),
        amount,
        project_id ? String(project_id) : null,
        String(description || "Platform credit issuance"),
        idempotency_key ? String(idempotency_key) : null
      );
      const evt = activeNode.event_store.createEvent(
        EventType.CREDIT_ISSUED,
        String(contributor_did),
        { entry_id: entry.entry_id, amount: entry.amount },
        project_id ? String(project_id) : null
      );
      activeNode.signAndAppend(evt, String(contributor_did));
      res.status(201).json({ entry: entry.toDict(), state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/ledger/royalties", (req: Request, res: Response) => {
    try {
      const {
        project_id,
        agreement_id,
        gross_revenue,
        deductions,
        currency,
        participants,
        actor_did,
      } = req.body ?? {};
      if (
        !project_id ||
        !agreement_id ||
        gross_revenue === undefined ||
        !Array.isArray(participants)
      ) {
        return res.status(400).json({
          error:
            "project_id, agreement_id, gross_revenue, and participants array are required",
        });
      }
      const entries = activeNode.ledger.recordRoyaltyDistribution(
        String(project_id),
        String(agreement_id),
        gross_revenue,
        deductions ?? "0",
        String(currency || "INR"),
        participants
      );
      const actor = actor_did
        ? String(actor_did)
        : String(participants[0]?.contributor_did);
      if (actor && activeNode.identity_manager.getIdentity(actor)) {
        const evt = activeNode.event_store.createEvent(
          EventType.ROYALTY_DISTRIBUTED,
          actor,
          { agreement_id, entry_count: entries.length, gross_revenue },
          String(project_id)
        );
        activeNode.signAndAppend(evt, actor);
      }
      res.status(201).json({
        entries: entries.map((e) => e.toDict()),
        state: serializeState(),
      });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/ledger/revenue-share", (req: Request, res: Response) => {
    try {
      const {
        project_id,
        pool_name,
        pool_amount,
        currency,
        participants,
        agreement_id,
        actor_did,
      } = req.body ?? {};
      if (
        !project_id ||
        !pool_name ||
        pool_amount === undefined ||
        !Array.isArray(participants)
      ) {
        return res.status(400).json({
          error:
            "project_id, pool_name, pool_amount, and participants array are required",
        });
      }
      const entries = activeNode.ledger.recordRevenueShareDistribution(
        String(project_id),
        String(pool_name),
        pool_amount,
        String(currency || "INR"),
        participants,
        agreement_id ? String(agreement_id) : null
      );
      const actor = actor_did
        ? String(actor_did)
        : String(participants[0]?.contributor_did);
      if (actor && activeNode.identity_manager.getIdentity(actor)) {
        const evt = activeNode.event_store.createEvent(
          EventType.REVENUE_SHARED,
          actor,
          { pool_name, pool_amount, entry_count: entries.length },
          String(project_id)
        );
        activeNode.signAndAppend(evt, actor);
      }
      res.status(201).json({
        entries: entries.map((e) => e.toDict()),
        state: serializeState(),
      });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/ledger/incentive-package", (req: Request, res: Response) => {
    try {
      const {
        project_id,
        contributor_did,
        cash_amount,
        platform_credits,
        currency,
        incentive_label,
        idempotency_key,
      } = req.body ?? {};
      if (!project_id || !contributor_did) {
        return res.status(400).json({
          error: "project_id and contributor_did are required",
        });
      }
      if (!activeNode.identity_manager.getIdentity(String(contributor_did))) {
        return res
          .status(404)
          .json({ error: `Identity not found: ${contributor_did}` });
      }
      const entries = activeNode.ledger.issueIncentivePackage({
        projectId: String(project_id),
        contributorDid: String(contributor_did),
        cashAmount: cash_amount,
        platformCredits: platform_credits,
        currency: String(currency || "INR"),
        incentiveLabel: incentive_label ? String(incentive_label) : undefined,
        idempotencyKey: idempotency_key ? String(idempotency_key) : null,
      });
      const evt = activeNode.event_store.createEvent(
        EventType.REWARD_OBLIGATION,
        String(contributor_did),
        {
          incentive_label: incentive_label || "Cash & Credits Incentive Package",
          cash_amount: cash_amount ?? "0",
          platform_credits: platform_credits ?? "0",
          entry_ids: entries.map((e) => e.entry_id),
        },
        String(project_id)
      );
      activeNode.signAndAppend(evt, String(contributor_did));
      res.status(201).json({
        entries: entries.map((e) => e.toDict()),
        economic_summary: activeNode.ledger.getContributorEconomicSummary(
          String(contributor_did),
          String(project_id)
        ),
        state: serializeState(),
      });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/ledger/reverse/:entryId", (req: Request, res: Response) => {
    try {
      const entryId = String(req.params.entryId);
      const reason =
        typeof req.body?.reason === "string" && req.body.reason.trim()
          ? req.body.reason.trim()
          : "Reversal requested";
      const rev = activeNode.ledger.reverseEntry(entryId, reason);
      res.status(201).json({ entry: rev.toDict(), state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // 8. Cluster Replication, Node Ownership, Tamper Detection, Disputes & Governance
  apiRouter.post(
    "/cluster/nodes/:nodeId/owner",
    (req: Request, res: Response) => {
      try {
        const nodeId = String(req.params.nodeId);
        const { owner_did, operator_role } = req.body ?? {};
        if (!owner_did) {
          return res.status(400).json({ error: "owner_did is required" });
        }
        const ident = activeNode.identity_manager.getIdentity(String(owner_did));
        if (!ident) {
          return res
            .status(404)
            .json({ error: `Identity not found: ${owner_did}` });
        }
        const updatedNode = activeCluster.setNodeOwner(
          nodeId,
          ident.did,
          ident.display_name,
          operator_role ? String(operator_role) : undefined
        );
        const evt = activeNode.event_store.createEvent(
          EventType.NODE_OWNER_REGISTERED,
          ident.did,
          {
            node_id: updatedNode.node_id,
            node_type: updatedNode.node_type,
            owner_did: ident.did,
            owner_name: ident.display_name,
            operator_role: updatedNode.operator_role,
          }
        );
        activeNode.signAndAppend(evt, ident.did);
        res.json({ node: updatedNode.health(), state: serializeState() });
      } catch (err) {
        res.status(400).json({ error: (err as Error).message });
      }
    }
  );

  apiRouter.post("/cluster/sync", (_req: Request, res: Response) => {
    lastReplication = activeCluster.syncPeers();
    res.json({ replication: lastReplication, state: serializeState() });
  });

  apiRouter.post(
    "/cluster/forged-event-test",
    (_req: Request, res: Response) => {
      const peer = activeCluster.peers[0];
      const anyIdent = activeNode.identity_manager.listIdentities()[0];
      if (!peer || !anyIdent) {
        return res
          .status(400)
          .json({ error: "Cluster peer or identity missing" });
      }
      const forged = peer.event_store.createEvent(
        EventType.REWARD_OBLIGATION,
        anyIdent.did,
        { forged: true, amount: "999999.00" }
      );
      forged.signature = "deadbeef".repeat(16);
      const accepted = peer.replicateEvent(forged, true);
      res.json({
        peer_node_id: peer.node_id,
        forged_event_accepted: accepted,
        peer_chain_valid: peer.event_store.verifyChain(),
      });
    }
  );

  apiRouter.post("/events/:id/tamper-test", (req: Request, res: Response) => {
    const evt = activeNode.event_store.get(String(req.params.id));
    if (!evt || !evt.signature) {
      return res.status(404).json({ error: "Signed event not found" });
    }
    const originalPayload = evt.unsignedPayload();
    const originalValid = activeNode.identity_manager.verify(
      evt.actor_did,
      canonicalJson(originalPayload),
      Buffer.from(evt.signature, "hex"),
      true
    );
    const tamperedPayload = {
      ...originalPayload,
      payload: { ...(evt.payload || {}), tampered_field: "did:crew:tampered" },
    };
    const tamperedValid = activeNode.identity_manager.verify(
      evt.actor_did,
      canonicalJson(tamperedPayload),
      Buffer.from(evt.signature, "hex"),
      true
    );
    res.json({
      event_id: evt.event_id,
      actor_did: evt.actor_did,
      original_signature_valid: originalValid,
      tampered_signature_valid: tamperedValid,
      chain_intact: activeNode.event_store.verifyChain(),
    });
  });

  apiRouter.post("/disputes", (req: Request, res: Response) => {
    try {
      const {
        opened_by_did,
        target_id,
        category,
        description,
        project_id,
        evidence_refs,
      } = req.body ?? {};
      if (!opened_by_did || !target_id || !category || !description) {
        return res.status(400).json({
          error:
            "opened_by_did, target_id, category, and description are required",
        });
      }
      const dispute = activeNode.governance.openDispute(
        String(opened_by_did),
        String(target_id),
        category,
        String(description),
        project_id ? String(project_id) : null,
        Array.isArray(evidence_refs) ? evidence_refs.map(String) : []
      );
      const evt = activeNode.event_store.createEvent(
        EventType.DISPUTE_OPENED,
        String(opened_by_did),
        { dispute_id: dispute.dispute_id, target_id, category },
        project_id ? String(project_id) : null
      );
      activeNode.signAndAppend(evt, String(opened_by_did));
      res.status(201).json({ dispute, state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/disputes/:id/resolve", (req: Request, res: Response) => {
    try {
      const disputeId = String(req.params.id);
      const { arbiter_did, resolution } = req.body ?? {};
      if (!arbiter_did || !resolution) {
        return res
          .status(400)
          .json({ error: "arbiter_did and resolution are required" });
      }
      const dispute = activeNode.governance.resolveDispute(
        disputeId,
        String(arbiter_did),
        String(resolution)
      );
      const evt = activeNode.event_store.createEvent(
        EventType.DISPUTE_RESOLVED,
        String(arbiter_did),
        { dispute_id: disputeId, resolution },
        dispute.project_id
      );
      activeNode.signAndAppend(evt, String(arbiter_did));
      res.json({ dispute, state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post("/governance/proposals", (req: Request, res: Response) => {
    try {
      const {
        proposer_did,
        title,
        description,
        council,
        quorum_required,
        timelock_hours,
      } = req.body ?? {};
      if (!proposer_did || !title || !description) {
        return res
          .status(400)
          .json({ error: "proposer_did, title, and description are required" });
      }
      const proposal = activeNode.governance.submitProposal(
        String(proposer_did),
        String(title),
        String(description),
        council || "PROTOCOL",
        Number(quorum_required || 3),
        Number(timelock_hours ?? 48)
      );
      const evt = activeNode.event_store.createEvent(
        EventType.GOVERNANCE_PROPOSAL,
        String(proposer_did),
        {
          proposal_id: proposal.proposal_id,
          title,
          council: proposal.council,
        }
      );
      activeNode.signAndAppend(evt, String(proposer_did));
      res.status(201).json({ proposal, state: serializeState() });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  apiRouter.post(
    "/governance/proposals/:id/vote",
    (req: Request, res: Response) => {
      try {
        const proposalId = String(req.params.id);
        const { voter_did, vote } = req.body ?? {};
        if (!voter_did || !vote) {
          return res
            .status(400)
            .json({ error: "voter_did and vote are required" });
        }
        const proposal = activeNode.governance.castVote(
          proposalId,
          String(voter_did),
          vote
        );
        const evt = activeNode.event_store.createEvent(
          EventType.GOVERNANCE_VOTE,
          String(voter_did),
          { proposal_id: proposalId, vote, status: proposal.status }
        );
        activeNode.signAndAppend(evt, String(voter_did));
        res.json({ proposal, state: serializeState() });
      } catch (err) {
        res.status(400).json({ error: (err as Error).message });
      }
    }
  );

  // Mount both /api and /api/v1
  app.use("/api/v1", apiRouter);
  app.use("/api", apiRouter);

  // Return JSON 404 for unknown API routes instead of falling through to SPA HTML
  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ error: "API route not found" });
  });

  // Static UI
  const publicDir = pickExistingPath([
    path.join(process.cwd(), "public"),
    path.join(__dirname, "..", "public"),
    path.join(__dirname, "..", "..", "public"),
  ]);
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir));
  }
  app.get("/{*splat}", (_req: Request, res: Response) => {
    const indexPath = pickExistingPath([
      path.join(process.cwd(), "public", "index.html"),
      path.join(publicDir, "index.html"),
    ]);
    if (!fs.existsSync(indexPath)) {
      return res.status(404).json({ error: "UI bundle not found" });
    }
    res.sendFile(indexPath, (err) => {
      if (err && !res.headersSent) {
        res.status(500).json({ error: "Failed to serve UI" });
      }
    });
  });

  // Global error handler so uncaught errors return structured JSON instead of crashing
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (!res.headersSent) {
      res.status(500).json({ error: err?.message || "Internal server error" });
    }
  });

  return app;
}
