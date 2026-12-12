/**
 * Contribution & Evidence Registry (PoC + v2.0 Templates & Version History)
 * CLOUD DYNASTY CREW CREDITS Protocol
 */

import crypto from "node:crypto";

function utcNow(): string {
  return new Date().toISOString();
}

export enum ContributionStatus {
  DRAFT = "DRAFT",
  SUBMITTED = "SUBMITTED",
  UNDER_REVIEW = "UNDER_REVIEW",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
  APPEALED = "APPEALED",
  FINAL = "FINAL",
}

export interface EvidenceData {
  evidence_id: string;
  contribution_id: string;
  filename: string;
  content_hash: string;
  media_type: string;
  size_bytes: number;
  uploaded_by: string;
  uploaded_at: string;
  description: string;
  metadata: Record<string, unknown>;
}

export class Evidence implements EvidenceData {
  evidence_id: string;
  contribution_id: string;
  filename: string;
  content_hash: string;
  media_type: string;
  size_bytes: number;
  uploaded_by: string;
  uploaded_at: string;
  description: string;
  metadata: Record<string, unknown>;

  constructor(data: EvidenceData) {
    this.evidence_id = data.evidence_id;
    this.contribution_id = data.contribution_id;
    this.filename = data.filename;
    this.content_hash = data.content_hash;
    this.media_type = data.media_type;
    this.size_bytes = data.size_bytes;
    this.uploaded_by = data.uploaded_by;
    this.uploaded_at = data.uploaded_at;
    this.description = data.description ?? "";
    this.metadata = data.metadata ?? {};
  }

  toDict(): EvidenceData {
    return {
      evidence_id: this.evidence_id,
      contribution_id: this.contribution_id,
      filename: this.filename,
      content_hash: this.content_hash,
      media_type: this.media_type,
      size_bytes: this.size_bytes,
      uploaded_by: this.uploaded_by,
      uploaded_at: this.uploaded_at,
      description: this.description,
      metadata: { ...this.metadata },
    };
  }

  static hashContent(content: Buffer): string {
    return crypto.createHash("sha256").update(content).digest("hex");
  }
}

export interface ContributionVersionSnapshot {
  version: number;
  title: string;
  description: string;
  role: string;
  department: string | null;
  updated_at: string;
}

export interface ContributionData {
  contribution_id: string;
  project_id: string;
  contributor_did: string;
  role: string;
  title: string;
  description: string;
  status: string;
  created_at: string;
  updated_at: string;
  evidence_ids: string[];
  department: string | null;
  version: number;
  history: ContributionVersionSnapshot[];
  metadata: Record<string, unknown>;
}

export class Contribution implements ContributionData {
  contribution_id: string;
  project_id: string;
  contributor_did: string;
  role: string;
  title: string;
  description: string;
  status: string;
  created_at: string;
  updated_at: string;
  evidence_ids: string[];
  department: string | null;
  version: number;
  history: ContributionVersionSnapshot[];
  metadata: Record<string, unknown>;

  constructor(
    data: Omit<ContributionData, "history"> &
      Partial<Pick<ContributionData, "history">>
  ) {
    this.contribution_id = data.contribution_id;
    this.project_id = data.project_id;
    this.contributor_did = data.contributor_did;
    this.role = data.role;
    this.title = data.title;
    this.description = data.description;
    this.status = data.status;
    this.created_at = data.created_at;
    this.updated_at = data.updated_at;
    this.evidence_ids = data.evidence_ids ?? [];
    this.department = data.department ?? null;
    this.version = data.version ?? 1;
    this.history = data.history ?? [
      {
        version: this.version,
        title: this.title,
        description: this.description,
        role: this.role,
        department: this.department,
        updated_at: this.created_at,
      },
    ];
    this.metadata = data.metadata ?? {};
  }

  toDict(): ContributionData {
    return {
      contribution_id: this.contribution_id,
      project_id: this.project_id,
      contributor_did: this.contributor_did,
      role: this.role,
      title: this.title,
      description: this.description,
      status: this.status,
      created_at: this.created_at,
      updated_at: this.updated_at,
      evidence_ids: [...this.evidence_ids],
      department: this.department,
      version: this.version,
      history: this.history.map((h) => ({ ...h })),
      metadata: { ...this.metadata },
    };
  }
}

export interface ProjectMember {
  did: string;
  role: string;
  joined_at: string;
}

export interface Project {
  project_id: string;
  title: string;
  organization_id: string;
  created_by: string;
  description: string;
  industry_template: string;
  created_at: string;
  status: string;
  members: ProjectMember[];
}

export class ContributionRegistry {
  private _contributions = new Map<string, Contribution>();
  private _evidence = new Map<string, Evidence>();
  private _projects = new Map<string, Project>();

  createProject(
    title: string,
    organizationId: string,
    createdBy: string,
    description = "",
    industryTemplate = "film-media"
  ): Project {
    const projectId = `proj-${crypto.randomUUID()}`;
    const project: Project = {
      project_id: projectId,
      title,
      organization_id: organizationId,
      created_by: createdBy,
      description,
      industry_template: industryTemplate,
      created_at: utcNow(),
      status: "ACTIVE",
      members: [],
    };
    this._projects.set(projectId, project);
    return project;
  }

  getProject(projectId: string): Project | undefined {
    return this._projects.get(projectId);
  }

  listProjects(): Project[] {
    return Array.from(this._projects.values());
  }

  addMember(projectId: string, did: string, role: string): void {
    const project = this._projects.get(projectId);
    if (!project) {
      throw new Error(`Project not found: ${projectId}`);
    }
    project.members.push({ did, role, joined_at: utcNow() });
  }

  submitContribution(
    projectId: string,
    contributorDid: string,
    role: string,
    title: string,
    description: string,
    department: string | null = null,
    metadata: Record<string, unknown> = {}
  ): Contribution {
    if (!this._projects.has(projectId)) {
      throw new Error(`Project not found: ${projectId}`);
    }
    const cid = `contrib-${crypto.randomUUID()}`;
    const now = utcNow();
    const contrib = new Contribution({
      contribution_id: cid,
      project_id: projectId,
      contributor_did: contributorDid,
      role,
      title,
      description,
      status: ContributionStatus.SUBMITTED,
      created_at: now,
      updated_at: now,
      evidence_ids: [],
      department,
      version: 1,
      metadata,
    });
    this._contributions.set(cid, contrib);
    return contrib;
  }

  reviseContribution(
    contributionId: string,
    updates: {
      title?: string;
      description?: string;
      role?: string;
      department?: string | null;
    }
  ): Contribution {
    const contrib = this._contributions.get(contributionId);
    if (!contrib) {
      throw new Error(`Contribution not found: ${contributionId}`);
    }
    if (contrib.status === ContributionStatus.FINAL) {
      throw new Error("Cannot revise a FINAL contribution");
    }
    const now = utcNow();
    if (updates.title !== undefined) contrib.title = updates.title;
    if (updates.description !== undefined)
      contrib.description = updates.description;
    if (updates.role !== undefined) contrib.role = updates.role;
    if (updates.department !== undefined)
      contrib.department = updates.department;
    contrib.version += 1;
    contrib.updated_at = now;
    contrib.history.push({
      version: contrib.version,
      title: contrib.title,
      description: contrib.description,
      role: contrib.role,
      department: contrib.department,
      updated_at: now,
    });
    return contrib;
  }

  attachEvidence(
    contributionId: string,
    filename: string,
    content: Buffer,
    mediaType: string,
    uploadedBy: string,
    description = ""
  ): Evidence {
    const contrib = this._contributions.get(contributionId);
    if (!contrib) {
      throw new Error(`Contribution not found: ${contributionId}`);
    }
    const eid = `ev-${crypto.randomUUID()}`;
    const contentHash = Evidence.hashContent(content);
    const evidence = new Evidence({
      evidence_id: eid,
      contribution_id: contributionId,
      filename,
      content_hash: contentHash,
      media_type: mediaType,
      size_bytes: content.length,
      uploaded_by: uploadedBy,
      uploaded_at: utcNow(),
      description,
      metadata: {},
    });
    this._evidence.set(eid, evidence);
    contrib.evidence_ids.push(eid);
    contrib.updated_at = utcNow();
    return evidence;
  }

  getContribution(contributionId: string): Contribution | undefined {
    return this._contributions.get(contributionId);
  }

  getEvidence(evidenceId: string): Evidence | undefined {
    return this._evidence.get(evidenceId);
  }

  listEvidence(): Evidence[] {
    return Array.from(this._evidence.values());
  }

  listContributions(projectId?: string): Contribution[] {
    const all = Array.from(this._contributions.values());
    if (projectId) {
      return all.filter((c) => c.project_id === projectId);
    }
    return all;
  }

  updateStatus(
    contributionId: string,
    status: ContributionStatus
  ): Contribution {
    const contrib = this._contributions.get(contributionId);
    if (!contrib) {
      throw new Error(`Contribution not found: ${contributionId}`);
    }
    contrib.status = status;
    contrib.updated_at = utcNow();
    return contrib;
  }
}
