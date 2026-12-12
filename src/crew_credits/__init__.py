"""
CLOUD DYNASTY — CREW CREDITS
Protocol Foundation v0.1 (Proof of Concept)

Universal Contribution Ownership & Reward Ecosystem
Brand: Cloud Dynasty — Beyond Boundaries. Beyond Time.
"""

__version__ = "0.1.0"
__brand__ = "Cloud Dynasty"
__project__ = "CREW CREDITS"

from .identity import IdentityManager, ContributorIdentity
from .events import Event, EventType, EventStore
from .contribution import Contribution, Evidence, ContributionRegistry
from .verification import VerificationEngine, ReviewDecision
from .node import Node, NodeType
from .ledger import FinancialLedger, JournalEntry

__all__ = [
    "IdentityManager",
    "ContributorIdentity",
    "Event",
    "EventType",
    "EventStore",
    "Contribution",
    "Evidence",
    "ContributionRegistry",
    "VerificationEngine",
    "ReviewDecision",
    "Node",
    "NodeType",
    "FinancialLedger",
    "JournalEntry",
]
