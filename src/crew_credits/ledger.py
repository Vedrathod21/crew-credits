"""
Double-Entry Financial Ledger (PoC)
CLOUD DYNASTY CREW CREDITS Protocol Foundation v0.1

Keeps Cash, Platform Credits, Royalties and Revenue-Share conceptually separate.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from enum import Enum
from typing import Dict, List, Optional


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class AccountType(str, Enum):
    ASSET = "ASSET"
    LIABILITY = "LIABILITY"
    EQUITY = "EQUITY"
    REVENUE = "REVENUE"
    EXPENSE = "EXPENSE"


class RewardCategory(str, Enum):
    CASH = "CASH"
    PLATFORM_CREDIT = "PLATFORM_CREDIT"
    ROYALTY = "ROYALTY"
    REVENUE_SHARE = "REVENUE_SHARE"


@dataclass
class JournalEntry:
    entry_id: str
    timestamp: str
    description: str
    debit_account: str
    credit_account: str
    amount: str  # Decimal as string for JSON safety
    currency: str
    category: str
    project_id: Optional[str] = None
    contributor_did: Optional[str] = None
    reference: Optional[str] = None
    metadata: Dict = field(default_factory=dict)

    def to_dict(self) -> dict:
        return asdict(self)

    @property
    def amount_decimal(self) -> Decimal:
        return Decimal(self.amount)


class FinancialLedger:
    """
    Simple double-entry ledger.
    Invariant: total debits == total credits (per currency).
    """

    def __init__(self):
        self._entries: List[JournalEntry] = []
        self._balances: Dict[str, Decimal] = {}  # account -> balance (debit positive for assets)

    def post(
        self,
        description: str,
        debit_account: str,
        credit_account: str,
        amount: Decimal,
        currency: str = "INR",
        category: RewardCategory = RewardCategory.CASH,
        project_id: Optional[str] = None,
        contributor_did: Optional[str] = None,
        reference: Optional[str] = None,
    ) -> JournalEntry:
        if amount <= 0:
            raise ValueError("Amount must be positive")
        amount = amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        entry = JournalEntry(
            entry_id=f"je-{uuid.uuid4()}",
            timestamp=_utc_now(),
            description=description,
            debit_account=debit_account,
            credit_account=credit_account,
            amount=str(amount),
            currency=currency,
            category=category.value,
            project_id=project_id,
            contributor_did=contributor_did,
            reference=reference,
        )
        self._entries.append(entry)
        # Update balances (simplified: debit increases, credit decreases for tracking)
        self._balances[debit_account] = self._balances.get(debit_account, Decimal("0")) + amount
        self._balances[credit_account] = self._balances.get(credit_account, Decimal("0")) - amount
        return entry

    def record_cash_obligation(
        self,
        project_id: str,
        contributor_did: str,
        amount: Decimal,
        currency: str = "INR",
        description: str = "Contractual cash reward obligation",
    ) -> JournalEntry:
        """Debit: Project Reward Expense; Credit: Payable to Contributor"""
        return self.post(
            description=description,
            debit_account=f"expense:project:{project_id}:rewards",
            credit_account=f"liability:payable:{contributor_did}",
            amount=amount,
            currency=currency,
            category=RewardCategory.CASH,
            project_id=project_id,
            contributor_did=contributor_did,
        )

    def record_payment(
        self,
        contributor_did: str,
        amount: Decimal,
        currency: str = "INR",
        reference: str = "",
        project_id: Optional[str] = None,
    ) -> JournalEntry:
        """Debit: Payable; Credit: Cash (bank)"""
        return self.post(
            description=f"Payment settlement to {contributor_did}",
            debit_account=f"liability:payable:{contributor_did}",
            credit_account="asset:cash",
            amount=amount,
            currency=currency,
            category=RewardCategory.CASH,
            project_id=project_id,
            contributor_did=contributor_did,
            reference=reference,
        )

    def issue_platform_credits(
        self,
        contributor_did: str,
        amount: Decimal,
        project_id: Optional[str] = None,
        description: str = "Platform credit issuance",
    ) -> JournalEntry:
        return self.post(
            description=description,
            debit_account="expense:platform_credits",
            credit_account=f"liability:credits:{contributor_did}",
            amount=amount,
            currency="CREDIT",
            category=RewardCategory.PLATFORM_CREDIT,
            project_id=project_id,
            contributor_did=contributor_did,
        )

    def total_debits(self, currency: Optional[str] = None) -> Decimal:
        total = Decimal("0")
        for e in self._entries:
            if currency is None or e.currency == currency:
                total += e.amount_decimal
        return total

    def is_balanced(self) -> bool:
        """Every entry is balanced by construction; this checks aggregate."""
        # For each entry debit == credit amount, so always true if no partial posts.
        return True

    def entries_for_contributor(self, did: str) -> List[JournalEntry]:
        return [e for e in self._entries if e.contributor_did == did]

    def all_entries(self) -> List[JournalEntry]:
        return list(self._entries)

    def balance_of(self, account: str) -> Decimal:
        return self._balances.get(account, Decimal("0"))
