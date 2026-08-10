"""Sequential human-readable codes (S001, SH001, EMP001).

The UUID primary key stays the identifier; these exist purely because the UI
shows a short code and "a2f9c1e4-..." is unusable in a table cell.

Derived from the current maximum rather than a DB sequence so a re-seeded or
partially cleared table does not leave a sequence stranded ahead of the data.
Two simultaneous creates could theoretically pick the same number; the unique
constraint rejects the loser, and at this volume that is the right trade.
"""

import re

from sqlalchemy import func, select
from sqlalchemy.orm import Session


def next_code(db: Session, column, prefix: str, width: int = 3) -> str:
    """Return prefix + the next free number, zero-padded.

    Only codes matching `prefix + digits` are considered, so a hand-entered
    oddity like "TEMP-SITE" cannot poison the sequence.
    """
    pattern = re.compile(rf"^{re.escape(prefix)}(\d+)$")
    highest = 0
    for value in db.scalars(select(column).where(column.isnot(None))):
        match = pattern.match(value or "")
        if match:
            highest = max(highest, int(match.group(1)))
    return f"{prefix}{highest + 1:0{width}d}"


def count_rows(db: Session, column) -> int:
    return db.scalar(select(func.count(column))) or 0
