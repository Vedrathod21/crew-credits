/**
 * Universal Industry Templates (Blueprint §14)
 * Defines department structures, roles, evidence expectations, and verification thresholds
 * across collaborative industries while preserving one shared contribution protocol.
 */

export interface IndustryTemplate {
  id: string;
  name: string;
  description: string;
  default_required_approvals: number;
  departments: Array<{
    name: string;
    roles: string[];
    expected_evidence: string;
  }>;
}

export const INDUSTRY_TEMPLATES: IndustryTemplate[] = [
  {
    id: "film-media",
    name: "Film, Television & OTT",
    description:
      "End-credit attribution, department sign-offs, dailies manifests, and royalty/revenue-share workflows.",
    default_required_approvals: 2,
    departments: [
      {
        name: "Direction",
        roles: ["Director", "Assistant Director", "Script Supervisor"],
        expected_evidence: "Storyboards, call sheets, picture-lock approval",
      },
      {
        name: "Camera",
        roles: ["Director of Photography", "Camera Operator", "Gaffer"],
        expected_evidence: "Dailies hash manifest, camera reports, LUT logs",
      },
      {
        name: "Post-Production",
        roles: ["Editor", "Colorist", "Sound Designer", "VFX Supervisor"],
        expected_evidence: "EDL/XML timeline, master checksums, mix stems",
      },
    ],
  },
  {
    id: "software-tech",
    name: "Software & Engineering",
    description:
      "Architecture, pull requests, security reviews, and open-source/commercial contributor recognition.",
    default_required_approvals: 2,
    departments: [
      {
        name: "Architecture",
        roles: ["Principal Architect", "Security Architect"],
        expected_evidence: "RFC specifications, threat model, design docs",
      },
      {
        name: "Engineering",
        roles: ["Backend Engineer", "Frontend Engineer", "Protocol Engineer"],
        expected_evidence: "Commit hashes, signed PRs, release artifacts",
      },
      {
        name: "Quality & Ops",
        roles: ["QA Engineer", "Security Auditor", "SRE"],
        expected_evidence: "Test suite logs, audit report, SBOM hash",
      },
    ],
  },
  {
    id: "research-science",
    name: "Scientific Research & R&D",
    description:
      "Reproducible experiments, dataset provenance, peer review, and inventorship documentation.",
    default_required_approvals: 2,
    departments: [
      {
        name: "Investigation",
        roles: ["Principal Investigator", "Research Scientist", "Data Analyst"],
        expected_evidence: "Lab notebooks, dataset SHA-256, analysis scripts",
      },
      {
        name: "Peer Review",
        roles: ["Independent Reviewer", "Statistician"],
        expected_evidence: "Replication logs, methodology audit",
      },
    ],
  },
  {
    id: "music-audio",
    name: "Music & Audio Production",
    description:
      "Split sheets, master stems, session musician credits, and publishing/master royalty tracking.",
    default_required_approvals: 2,
    departments: [
      {
        name: "Composition & Performance",
        roles: ["Composer", "Lyricist", "Vocalist", "Session Musician"],
        expected_evidence: "Split sheet, chord/lyric sheet, raw takes",
      },
      {
        name: "Production & Mastering",
        roles: ["Producer", "Mixing Engineer", "Mastering Engineer"],
        expected_evidence: "DAW project archive hash, ISRC/master WAV hash",
      },
    ],
  },
];

export function getIndustryTemplate(id: string): IndustryTemplate | undefined {
  return INDUSTRY_TEMPLATES.find((t) => t.id === id);
}
