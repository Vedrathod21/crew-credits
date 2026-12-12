/**
 * CLOUD DYNASTY — CREW CREDITS
 * HTTP API Integration & Security Test Suite
 */

import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createApp } from "../src/app.js";

async function withServer(run: (baseUrl: string) => Promise<void>) {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  if (!addr || typeof addr === "string") {
    throw new Error("Failed to bind ephemeral port");
  }
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
}

test("API v1 health, state, openapi, and intelligence endpoints", async () => {
  await withServer(async (baseUrl) => {
    const healthRes = await fetch(`${baseUrl}/api/v1/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as {
      chain_valid: boolean;
      ledger_balanced: boolean;
      organization_count: number;
    };
    assert.equal(health.chain_valid, true);
    assert.equal(health.ledger_balanced, true);
    assert.ok(health.organization_count >= 1);

    const specRes = await fetch(`${baseUrl}/api/v1/openapi.json`);
    assert.equal(specRes.status, 200);
    const spec = (await specRes.json()) as { openapi: string };
    assert.equal(spec.openapi, "3.1.0");

    const intelRes = await fetch(`${baseUrl}/api/v1/intelligence`);
    assert.equal(intelRes.status, 200);
    const intel = (await intelRes.json()) as {
      advisory_notice: string;
      finding_count: number;
    };
    assert.ok(intel.advisory_notice.includes("Advisory"));
  });
});

test("API v1 enforces conflict of interest, overpayment guard, and forged replication rejection", async () => {
  await withServer(async (baseUrl) => {
    const stateRes = await fetch(`${baseUrl}/api/v1/state`);
    const state = (await stateRes.json()) as {
      identities: Array<{ did: string }>;
      projects: Array<{ project_id: string }>;
      contributions: Array<{ contribution_id: string; contributor_did: string }>;
    };
    const contrib = state.contributions[0];

    // Self-review must return 400 Conflict of interest
    const coiRes = await fetch(
      `${baseUrl}/api/v1/contributions/${contrib.contribution_id}/reviews`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewer_did: contrib.contributor_did,
          decision: "APPROVE",
        }),
      }
    );
    assert.equal(coiRes.status, 400);

    // Overpayment beyond payable balance must return 400
    const overRes = await fetch(`${baseUrl}/api/v1/ledger/payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contributor_did: contrib.contributor_did,
        amount: "9999999.00",
        currency: "INR",
      }),
    });
    assert.equal(overRes.status, 400);

    // Forged event replication must return forged_event_accepted: false
    const forgedRes = await fetch(
      `${baseUrl}/api/v1/cluster/forged-event-test`,
      { method: "POST" }
    );
    assert.equal(forgedRes.status, 200);
    const forged = (await forgedRes.json()) as {
      forged_event_accepted: boolean;
      peer_chain_valid: boolean;
    };
    assert.equal(forged.forged_event_accepted, false);
    assert.equal(forged.peer_chain_valid, true);
  });
});

test("API v1 organization registration and verification", async () => {
  await withServer(async (baseUrl) => {
    const stateRes = await fetch(`${baseUrl}/api/v1/state`);
    const state = (await stateRes.json()) as {
      identities: Array<{ did: string }>;
    };
    const creator = state.identities[0].did;

    const createRes = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Infinity VFX Lab",
        org_type: "PRODUCTION_HOUSE",
        created_by_did: creator,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as {
      organization: { organization_id: string; verified: boolean };
    };
    assert.equal(created.organization.verified, false);

    const verifyRes = await fetch(
      `${baseUrl}/api/v1/organizations/${created.organization.organization_id}/verify`,
      { method: "POST" }
    );
    assert.equal(verifyRes.status, 200);
    const verified = (await verifyRes.json()) as {
      organization: { verified: boolean };
    };
    assert.equal(verified.organization.verified, true);
  });
});

test("API v1 includes every node-owner in verifiable film end-credits and blocks $0 recognition-only incentives", async () => {
  await withServer(async (baseUrl) => {
    const stateRes = await fetch(`${baseUrl}/api/v1/state`);
    const state = (await stateRes.json()) as {
      projects: Array<{ project_id: string }>;
      identities: Array<{ did: string; display_name: string }>;
      cluster: { all_nodes: Array<{ node_id: string; owner_name: string | null }> };
    };
    const pid = state.projects[0].project_id;
    assert.equal(state.cluster.all_nodes.length, 3);

    const rollRes = await fetch(`${baseUrl}/api/v1/credits/roll/${pid}`);
    assert.equal(rollRes.status, 200);
    const roll = (await rollRes.json()) as {
      node_owner_count: number;
      recognition_only_zero_count: number;
      economic_policy: string;
      node_owners: Array<{ owner_name: string }>;
      formatted_text: string;
    };
    assert.equal(roll.node_owner_count, 3);
    assert.equal(roll.recognition_only_zero_count, 0);
    assert.equal(roll.economic_policy, "CASH_AND_CREDITS_BACKED");
    assert.ok(roll.formatted_text.includes("VERIFIED NODE OWNERS & INFRASTRUCTURE"));
    for (const owner of roll.node_owners) {
      assert.ok(roll.formatted_text.includes(owner.owner_name));
    }

    // Attempt $0 recognition-only incentive -> must be rejected with 400
    const zeroRes = await fetch(`${baseUrl}/api/v1/ledger/incentive-package`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        project_id: pid,
        contributor_did: state.identities[0].did,
        cash_amount: "0",
        platform_credits: "0",
        incentive_label: "Zero dollar test",
      }),
    });
    assert.equal(zeroRes.status, 400);

    // Valid Cash + Credits incentive package -> must succeed with 201
    const okRes = await fetch(`${baseUrl}/api/v1/ledger/incentive-package`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        project_id: pid,
        contributor_did: state.identities[1].did,
        cash_amount: "25000.00",
        platform_credits: "250",
        incentive_label: "Microsoft-style Patent & Innovation Cash+Credits Bonus",
      }),
    });
    assert.equal(okRes.status, 201);
  });
});
