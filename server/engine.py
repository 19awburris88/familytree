"""
Relationship Engine — given two member IDs, calculates how they are related.

Algorithm:
  1. BFS upward from each person to collect all ancestors + depths.
  2. If one person IS an ancestor of the other → direct line (grandfather, son, etc.)
  3. Otherwise → find the Lowest Common Ancestor and compute lateral terms
     (sibling, uncle, cousin, etc.)
"""

from collections import deque
from typing import Optional


def _get_member(conn, member_id: int) -> Optional[dict]:
    row = conn.execute("SELECT * FROM members WHERE id = ?", (member_id,)).fetchone()
    return dict(row) if row else None


def _get_ancestors(conn, member_id: int) -> dict[int, int]:
    """BFS upward. Returns {ancestor_id: steps_up}."""
    ancestors: dict[int, int] = {}
    queue = deque([(member_id, 0)])
    visited = {member_id}
    while queue:
        current_id, depth = queue.popleft()
        for row in conn.execute(
            "SELECT related_id FROM relationships WHERE member_id = ? AND type = 'child_of'",
            (current_id,),
        ).fetchall():
            pid = row[0]
            if pid not in visited:
                visited.add(pid)
                ancestors[pid] = depth + 1
                queue.append((pid, depth + 1))
    return ancestors


def _ancestor_term(depth: int, gender: str) -> str:
    """Robert → Darnell is 1 step, Robert → Austin is 2 steps, etc."""
    if depth == 1:
        return "father" if gender == "M" else "mother"
    if depth == 2:
        return "grandfather" if gender == "M" else "grandmother"
    prefix = "great-" * (depth - 2)
    base = "grandfather" if gender == "M" else "grandmother"
    return f"{prefix}{base}"


def _descendant_term(depth: int, gender: str) -> str:
    if depth == 1:
        return "son" if gender == "M" else "daughter"
    if depth == 2:
        return "grandson" if gender == "M" else "granddaughter"
    prefix = "great-" * (depth - 2)
    base = "grandson" if gender == "M" else "granddaughter"
    return f"{prefix}{base}"


def _lateral_term(from_depth: int, to_depth: int, gender: str) -> str:
    """Lateral relationship through a common ancestor."""
    if from_depth == 1 and to_depth == 1:
        return "brother" if gender == "M" else "sister"
    if from_depth == 1 and to_depth == 2:
        return "uncle" if gender == "M" else "aunt"
    if from_depth == 2 and to_depth == 1:
        return "nephew" if gender == "M" else "niece"
    if from_depth == 2 and to_depth == 2:
        return "first cousin"
    if from_depth == 1 and to_depth >= 3:
        prefix = "great-" * (to_depth - 2)
        return f"{prefix}uncle" if gender == "M" else f"{prefix}aunt"
    if from_depth >= 3 and to_depth == 1:
        prefix = "great-" * (from_depth - 2)
        return f"{prefix}nephew" if gender == "M" else f"{prefix}niece"
    return "distant relative"


def calculate_relationship(conn, from_id: int, to_id: int) -> dict:
    if from_id == to_id:
        m = _get_member(conn, from_id)
        return {"relationship": f"{m['name']} is the same person", "path": [m["name"]]}

    from_m = _get_member(conn, from_id)
    to_m = _get_member(conn, to_id)
    if not from_m or not to_m:
        return {"relationship": "Member not found", "path": []}

    # Spouse
    if conn.execute(
        "SELECT 1 FROM relationships WHERE member_id = ? AND related_id = ? AND type = 'spouse'",
        (from_id, to_id),
    ).fetchone():
        return {
            "relationship": f"{from_m['name']} and {to_m['name']} are spouses",
            "path": [from_m["name"], to_m["name"]],
        }

    from_ancestors = _get_ancestors(conn, from_id)
    to_ancestors = _get_ancestors(conn, to_id)

    # to_id is a direct ancestor of from_id  (e.g. from=Austin, to=Robert → "Austin is Robert's grandson")
    if to_id in from_ancestors:
        depth = from_ancestors[to_id]
        term = _descendant_term(depth, from_m["gender"])
        return {
            "relationship": f"{from_m['name']} is {to_m['name']}'s {term}",
            "path": _trace_path(conn, from_id, to_id),
        }

    # from_id is a direct ancestor of to_id  (e.g. from=Robert, to=Austin → "Robert is Austin's grandfather")
    if from_id in to_ancestors:
        depth = to_ancestors[from_id]
        term = _ancestor_term(depth, from_m["gender"])
        return {
            "relationship": f"{from_m['name']} is {to_m['name']}'s {term}",
            "path": _trace_path(conn, to_id, from_id),
        }

    # Lateral — find Lowest Common Ancestor
    common = set(from_ancestors.keys()) & set(to_ancestors.keys())
    if not common:
        return {
            "relationship": f"{from_m['name']} and {to_m['name']} have no known common ancestor",
            "path": [],
        }

    lca_id = min(common, key=lambda x: from_ancestors[x] + to_ancestors[x])
    from_depth = from_ancestors[lca_id]
    to_depth = to_ancestors[lca_id]
    term = _lateral_term(from_depth, to_depth, to_m["gender"])
    lca = _get_member(conn, lca_id)

    return {
        "relationship": f"{from_m['name']} is {to_m['name']}'s {term}",
        "path": [from_m["name"], f"via {lca['name']}", to_m["name"]],
    }


def _trace_path(conn, descendant_id: int, ancestor_id: int) -> list[str]:
    """Walk upward from descendant to ancestor, collecting names."""
    names = []
    current = descendant_id
    seen: set[int] = set()
    while current not in seen:
        seen.add(current)
        row = conn.execute("SELECT name FROM members WHERE id = ?", (current,)).fetchone()
        if not row:
            break
        names.append(row[0])
        if current == ancestor_id:
            break
        parent = conn.execute(
            "SELECT related_id FROM relationships WHERE member_id = ? AND type = 'child_of' LIMIT 1",
            (current,),
        ).fetchone()
        if not parent:
            break
        current = parent[0]
    return names
