/**
 * Double-Entry Financial Ledger (PoC + v2.0 Financial Integrity & 4-Part Reward Economy)
 * CLOUD DYNASTY CREW CREDITS Protocol
 *
 * Keeps Cash, Platform Credits, Royalties and Revenue-Share strictly separate.
 */

import crypto from "node:crypto";

function utcNow(): string {
  return new Date().toISOString();
}

export function parseDecimalToCents(value: string | number): bigint {
  const str = String(value).trim();
  if (!/^-?\d+(\.\d+)?$/.test(str)) {
    throw new Error(`Invalid decimal amount: ${value}`);
  }
  const negative = str.startsWith("-");
  const unsigned = negative ? str.slice(1) : str;
  const [intPart, fracPart = ""] = unsigned.split(".");
  const padded = (fracPart + "000").slice(0, 3);
  let cents = BigInt(intPart) * 100n + BigInt(padded.slice(0, 2));
  const thirdDigit = Number(padded[2]);
  if (thirdDigit >= 5) {
    cents += 1n;
  }
  return negative ? -cents : cents;
}

export function formatCents(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const intPart = abs / 100n;
  const fracPart = (abs % 100n).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${intPart}.${fracPart}`;
}

export enum AccountType {
  ASSET = "ASSET",
  LIABILITY = "LIABILITY",
  EQUITY = "EQUITY",
  REVENUE = "REVENUE",
  EXPENSE = "EXPENSE",
}

export enum RewardCategory {
  CASH = "CASH",
  PLATFORM_CREDIT = "PLATFORM_CREDIT",
  ROYALTY = "ROYALTY",
  REVENUE_SHARE = "REVENUE_SHARE",
}

export interface JournalEntryData {
  entry_id: string;
  timestamp: string;
  description: string;
  debit_account: string;
  credit_account: string;
  amount: string;
  currency: string;
  category: string;
  project_id: string | null;
  contributor_did: string | null;
  reference: string | null;
  idempotency_key: string | null;
  reversed_entry_id: string | null;
  metadata: Record<string, unknown>;
}

export class JournalEntry implements JournalEntryData {
  entry_id: string;
  timestamp: string;
  description: string;
  debit_account: string;
  credit_account: string;
  amount: string;
  currency: string;
  category: string;
  project_id: string | null;
  contributor_did: string | null;
  reference: string | null;
  idempotency_key: string | null;
  reversed_entry_id: string | null;
  metadata: Record<string, unknown>;

  constructor(data: JournalEntryData) {
    this.entry_id = data.entry_id;
    this.timestamp = data.timestamp;
    this.description = data.description;
    this.debit_account = data.debit_account;
    this.credit_account = data.credit_account;
    this.amount = data.amount;
    this.currency = data.currency;
    this.category = data.category;
    this.project_id = data.project_id ?? null;
    this.contributor_did = data.contributor_did ?? null;
    this.reference = data.reference ?? null;
    this.idempotency_key = data.idempotency_key ?? null;
    this.reversed_entry_id = data.reversed_entry_id ?? null;
    this.metadata = data.metadata ?? {};
  }

  toDict(): JournalEntryData {
    return {
      entry_id: this.entry_id,
      timestamp: this.timestamp,
      description: this.description,
      debit_account: this.debit_account,
      credit_account: this.credit_account,
      amount: this.amount,
      currency: this.currency,
      category: this.category,
      project_id: this.project_id,
      contributor_did: this.contributor_did,
      reference: this.reference,
      idempotency_key: this.idempotency_key,
      reversed_entry_id: this.reversed_entry_id,
      metadata: { ...this.metadata },
    };
  }

  get amountCents(): bigint {
    return parseDecimalToCents(this.amount);
  }
}

export interface RoyaltyParticipant {
  contributor_did: string;
  percentage: number; // e.g. 5 means 5%
}

export interface RevenueShareParticipant {
  contributor_did: string;
  share_percentage: number; // e.g. 12.5 means 12.5%
}

export class FinancialLedger {
  private _entries: JournalEntry[] = [];
  private _balances = new Map<string, bigint>();
  private _balancesByCurrency = new Map<string, Map<string, bigint>>();
  private _idempotencyMap = new Map<string, JournalEntry>();
  private _reversedIds = new Set<string>();

  post(
    description: string,
    debitAccount: string,
    creditAccount: string,
    amount: string | number,
    currency = "INR",
    category: RewardCategory = RewardCategory.CASH,
    projectId: string | null = null,
    contributorDid: string | null = null,
    reference: string | null = null,
    idempotencyKey: string | null = null,
    reversedEntryId: string | null = null,
    metadata: Record<string, unknown> = {}
  ): JournalEntry {
    if (debitAccount === creditAccount) {
      throw new Error("Debit and credit accounts must be distinct");
    }
    if (idempotencyKey && this._idempotencyMap.has(idempotencyKey)) {
      throw new Error(
        `Duplicate operation blocked by idempotency key: ${idempotencyKey}`
      );
    }

    const cents = parseDecimalToCents(amount);
    if (cents <= 0n) {
      throw new Error("Amount must be positive");
    }

    const normCurrency = currency.trim().toUpperCase();
    const formatted = formatCents(cents);
    const entry = new JournalEntry({
      entry_id: `je-${crypto.randomUUID()}`,
      timestamp: utcNow(),
      description,
      debit_account: debitAccount,
      credit_account: creditAccount,
      amount: formatted,
      currency: normCurrency,
      category,
      project_id: projectId,
      contributor_did: contributorDid,
      reference,
      idempotency_key: idempotencyKey,
      reversed_entry_id: reversedEntryId,
      metadata,
    });

    this._entries.push(entry);
    if (idempotencyKey) {
      this._idempotencyMap.set(idempotencyKey, entry);
    }

    this._balances.set(
      debitAccount,
      (this._balances.get(debitAccount) ?? 0n) + cents
    );
    this._balances.set(
      creditAccount,
      (this._balances.get(creditAccount) ?? 0n) - cents
    );

    if (!this._balancesByCurrency.has(normCurrency)) {
      this._balancesByCurrency.set(normCurrency, new Map<string, bigint>());
    }
    const cMap = this._balancesByCurrency.get(normCurrency)!;
    cMap.set(debitAccount, (cMap.get(debitAccount) ?? 0n) + cents);
    cMap.set(creditAccount, (cMap.get(creditAccount) ?? 0n) - cents);

    return entry;
  }

  recordCashObligation(
    projectId: string,
    contributorDid: string,
    amount: string | number,
    currency = "INR",
    description = "Contractual cash reward obligation",
    idempotencyKey: string | null = null
  ): JournalEntry {
    return this.post(
      description,
      `expense:project:${projectId}:rewards`,
      `liability:payable:${contributorDid}`,
      amount,
      currency,
      RewardCategory.CASH,
      projectId,
      contributorDid,
      null,
      idempotencyKey
    );
  }

  payableBalanceCents(contributorDid: string, currency = "INR"): bigint {
    const normCurrency = currency.trim().toUpperCase();
    const cMap = this._balancesByCurrency.get(normCurrency);
    if (!cMap) return 0n;
    // Payables are credit-normal (negative in debit-positive map), so owed amount = -balance
    const raw = cMap.get(`liability:payable:${contributorDid}`) ?? 0n;
    return -raw;
  }

  payableBalance(contributorDid: string, currency = "INR"): string {
    return formatCents(this.payableBalanceCents(contributorDid, currency));
  }

  recordPayment(
    contributorDid: string,
    amount: string | number,
    currency = "INR",
    reference = "",
    projectId: string | null = null,
    idempotencyKey: string | null = null,
    enforcePayableCap = true
  ): JournalEntry {
    const cents = parseDecimalToCents(amount);
    const normCurrency = currency.trim().toUpperCase();
    if (enforcePayableCap) {
      const owed = this.payableBalanceCents(contributorDid, normCurrency);
      if (cents > owed) {
        throw new Error(
          `Overpayment blocked: attempted ${formatCents(cents)} ${normCurrency}, payable balance is ${formatCents(owed)} ${normCurrency}`
        );
      }
    }
    return this.post(
      `Payment settlement to ${contributorDid}`,
      `liability:payable:${contributorDid}`,
      "asset:cash",
      amount,
      normCurrency,
      RewardCategory.CASH,
      projectId,
      contributorDid,
      reference,
      idempotencyKey
    );
  }

  issuePlatformCredits(
    contributorDid: string,
    amount: string | number,
    projectId: string | null = null,
    description = "Platform credit issuance",
    idempotencyKey: string | null = null
  ): JournalEntry {
    return this.post(
      description,
      "expense:platform_credits",
      `liability:credits:${contributorDid}`,
      amount,
      "CREDIT",
      RewardCategory.PLATFORM_CREDIT,
      projectId,
      contributorDid,
      null,
      idempotencyKey
    );
  }

  recordRoyaltyDistribution(
    projectId: string,
    agreementId: string,
    grossRevenue: string | number,
    deductions: string | number,
    currency: string,
    participants: RoyaltyParticipant[]
  ): JournalEntry[] {
    const grossCents = parseDecimalToCents(grossRevenue);
    const dedCents = parseDecimalToCents(deductions);
    if (grossCents <= 0n || dedCents < 0n || dedCents > grossCents) {
      throw new Error("Invalid gross revenue or deductions for royalty calculation");
    }
    const totalPct = participants.reduce((acc, p) => acc + p.percentage, 0);
    if (totalPct <= 0 || totalPct > 100) {
      throw new Error(`Royalty percentages must be > 0 and <= 100 (got ${totalPct}%)`);
    }

    const netCents = grossCents - dedCents;
    const entries: JournalEntry[] = [];
    for (const p of participants) {
      if (p.percentage <= 0) continue;
      // Use basis points (percentage * 100) for integer precision
      const bps = BigInt(Math.round(p.percentage * 100));
      const royaltyCents = (netCents * bps + 5000n) / 10000n;
      if (royaltyCents <= 0n) continue;
      const entry = this.post(
        `Contractual royalty (${p.percentage}% of net ${formatCents(netCents)})`,
        `expense:project:${projectId}:royalties`,
        `liability:royalty:${p.contributor_did}`,
        formatCents(royaltyCents),
        currency,
        RewardCategory.ROYALTY,
        projectId,
        p.contributor_did,
        agreementId,
        null,
        null,
        {
          agreement_id: agreementId,
          gross_revenue: formatCents(grossCents),
          deductions: formatCents(dedCents),
          net_revenue: formatCents(netCents),
          rate_percent: p.percentage,
        }
      );
      entries.push(entry);
    }
    return entries;
  }

  recordRevenueShareDistribution(
    projectId: string,
    poolName: string,
    poolAmount: string | number,
    currency: string,
    participants: RevenueShareParticipant[],
    agreementId: string | null = null
  ): JournalEntry[] {
    const poolCents = parseDecimalToCents(poolAmount);
    if (poolCents <= 0n) {
      throw new Error("Revenue share pool amount must be positive");
    }
    const totalPct = participants.reduce(
      (acc, p) => acc + p.share_percentage,
      0
    );
    if (totalPct <= 0 || totalPct > 100) {
      throw new Error(
        `Revenue share total percentage must be > 0 and <= 100 (got ${totalPct}%)`
      );
    }

    const entries: JournalEntry[] = [];
    for (const p of participants) {
      if (p.share_percentage <= 0) continue;
      const bps = BigInt(Math.round(p.share_percentage * 100));
      const shareCents = (poolCents * bps + 5000n) / 10000n;
      if (shareCents <= 0n) continue;
      const entry = this.post(
        `Revenue share (${p.share_percentage}% of pool "${poolName}")`,
        `expense:project:${projectId}:revenue_share`,
        `liability:revshare:${p.contributor_did}`,
        formatCents(shareCents),
        currency,
        RewardCategory.REVENUE_SHARE,
        projectId,
        p.contributor_did,
        agreementId ?? poolName,
        null,
        null,
        {
          pool_name: poolName,
          pool_amount: formatCents(poolCents),
          share_percentage: p.share_percentage,
        }
      );
      entries.push(entry);
    }
    return entries;
  }

  reverseEntry(entryId: string, reason = "Accounting reversal / refund"): JournalEntry {
    const orig = this._entries.find((e) => e.entry_id === entryId);
    if (!orig) {
      throw new Error(`Journal entry not found: ${entryId}`);
    }
    if (this._reversedIds.has(entryId)) {
      throw new Error(`Journal entry already reversed: ${entryId}`);
    }
    if (orig.reversed_entry_id) {
      throw new Error("Cannot reverse a reversal entry");
    }
    this._reversedIds.add(entryId);
    return this.post(
      `REVERSAL (${reason}): ${orig.description}`,
      orig.credit_account,
      orig.debit_account,
      orig.amount,
      orig.currency,
      orig.category as RewardCategory,
      orig.project_id,
      orig.contributor_did,
      orig.reference,
      null,
      orig.entry_id
    );
  }

  totalDebits(currency?: string): string {
    let total = 0n;
    for (const e of this._entries) {
      if (!currency || e.currency === currency.toUpperCase()) {
        total += e.amountCents;
      }
    }
    return formatCents(total);
  }

  isBalanced(): boolean {
    // Independent per-currency verification: sum of all account balances per currency must equal 0
    for (const currencyMap of this._balancesByCurrency.values()) {
      let net = 0n;
      for (const bal of currencyMap.values()) {
        net += bal;
      }
      if (net !== 0n) {
        return false;
      }
    }
    // Also check aggregate debit == credit across entries
    const perCurrencyDebits = new Map<string, bigint>();
    const perCurrencyCredits = new Map<string, bigint>();
    for (const entry of this._entries) {
      const cents = entry.amountCents;
      perCurrencyDebits.set(
        entry.currency,
        (perCurrencyDebits.get(entry.currency) ?? 0n) + cents
      );
      perCurrencyCredits.set(
        entry.currency,
        (perCurrencyCredits.get(entry.currency) ?? 0n) + cents
      );
    }
    for (const [curr, debits] of perCurrencyDebits.entries()) {
      if (debits !== perCurrencyCredits.get(curr)) {
        return false;
      }
    }
    return true;
  }

  entriesForContributor(did: string): JournalEntry[] {
    return this._entries.filter((e) => e.contributor_did === did);
  }

  allEntries(): JournalEntry[] {
    return [...this._entries];
  }

  balanceOf(account: string): string {
    return formatCents(this._balances.get(account) ?? 0n);
  }

  allBalances(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [acct, bal] of this._balances.entries()) {
      out[acct] = formatCents(bal);
    }
    return out;
  }

  currencySummary(): Record<string, { total_debits: string; balanced: boolean }> {
    const summary: Record<string, { total_debits: string; balanced: boolean }> =
      {};
    for (const [curr, map] of this._balancesByCurrency.entries()) {
      let net = 0n;
      for (const v of map.values()) net += v;
      summary[curr] = {
        total_debits: this.totalDebits(curr),
        balanced: net === 0n,
      };
    }
    return summary;
  }

  /**
   * Issues an explicit cash + platform-credits incentive package.
   * Rejects $0 recognition-only submissions so every contributor/node-owner/IP incentive
   * is backed by real cash and/or platform credits.
   */
  issueIncentivePackage(params: {
    projectId: string;
    contributorDid: string;
    cashAmount?: string | number;
    platformCredits?: string | number;
    currency?: string;
    incentiveLabel?: string;
    idempotencyKey?: string | null;
  }): JournalEntry[] {
    const cashCents =
      params.cashAmount !== undefined &&
      params.cashAmount !== null &&
      String(params.cashAmount).trim() !== ""
        ? parseDecimalToCents(params.cashAmount)
        : 0n;
    const creditCents =
      params.platformCredits !== undefined &&
      params.platformCredits !== null &&
      String(params.platformCredits).trim() !== ""
        ? parseDecimalToCents(params.platformCredits)
        : 0n;

    if (cashCents < 0n || creditCents < 0n) {
      throw new Error("Incentive amounts cannot be negative");
    }
    if (cashCents === 0n && creditCents === 0n) {
      throw new Error(
        "Recognition-only $0 economy is not allowed: cash_amount or platform_credits must be greater than 0"
      );
    }

    const label =
      params.incentiveLabel?.trim() || "Verified cash & credits incentive";
    const entries: JournalEntry[] = [];

    if (cashCents > 0n) {
      entries.push(
        this.recordCashObligation(
          params.projectId,
          params.contributorDid,
          formatCents(cashCents),
          params.currency || "INR",
          `${label} (Cash)`,
          params.idempotencyKey ? `${params.idempotencyKey}:cash` : null
        )
      );
    }

    if (creditCents > 0n) {
      entries.push(
        this.issuePlatformCredits(
          params.contributorDid,
          formatCents(creditCents),
          params.projectId,
          `${label} (Platform Credits)`,
          params.idempotencyKey ? `${params.idempotencyKey}:credits` : null
        )
      );
    }

    return entries;
  }

  getContributorEconomicSummary(
    contributorDid: string,
    projectId?: string
  ): {
    contributor_did: string;
    cash_obligated: string;
    cash_paid: string;
    platform_credits: string;
    royalties: string;
    revenue_share: string;
    has_cash_or_credits: boolean;
  } {
    let cashObligated = 0n;
    let cashPaid = 0n;
    let credits = 0n;
    let royalties = 0n;
    let revShare = 0n;

    for (const e of this._entries) {
      if (e.contributor_did !== contributorDid) continue;
      if (projectId && e.project_id && e.project_id !== projectId) continue;
      if (e.reversed_entry_id || this._reversedIds.has(e.entry_id)) continue;

      const cents = e.amountCents;
      if (e.category === RewardCategory.CASH) {
        if (e.debit_account.startsWith("expense:")) {
          cashObligated += cents;
        } else if (e.credit_account === "asset:cash") {
          cashPaid += cents;
        }
      } else if (e.category === RewardCategory.PLATFORM_CREDIT) {
        credits += cents;
      } else if (e.category === RewardCategory.ROYALTY) {
        royalties += cents;
      } else if (e.category === RewardCategory.REVENUE_SHARE) {
        revShare += cents;
      }
    }

    const hasCashOrCredits =
      cashObligated > 0n || credits > 0n || royalties > 0n || revShare > 0n;

    return {
      contributor_did: contributorDid,
      cash_obligated: formatCents(cashObligated),
      cash_paid: formatCents(cashPaid),
      platform_credits: formatCents(credits),
      royalties: formatCents(royalties),
      revenue_share: formatCents(revShare),
      has_cash_or_credits: hasCashOrCredits,
    };
  }
}
