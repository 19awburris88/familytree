"""
GEDCOM 5.5.1 parser tuned for Ancestry.com exports.
Handles the varied date formats Ancestry produces and builds
a clean individual + family graph suitable for DB import.
"""
import re
from collections import deque
from typing import Optional


# ── Date parsing ────────────────────────────────────────────────────────────

MONTH_ABR = {
    'jan': 1, 'feb': 2, 'mar': 3, 'apr': 4, 'may': 5, 'jun': 6,
    'jul': 7, 'aug': 8, 'sep': 9, 'oct': 10, 'nov': 11, 'dec': 12,
}


def parse_year(raw: str) -> Optional[int]:
    """Extract a 4-digit year from a GEDCOM DATE value."""
    if not raw:
        return None
    v = re.sub(r'^(abt|about|est|circa|c\.?|bef|aft|before|after|cal|bet|btw)[.\s]*', '', raw.strip(), flags=re.I)
    # 4-digit year in range 1500-2099
    m = re.search(r'\b(1[5-9]\d{2}|20[0-2]\d)\b', v)
    if m:
        return int(m.group(1))
    # Bare 2-digit year (e.g., "3/17/43")
    m = re.search(r'\b(\d{2})\b', v)
    if m:
        yr = int(m.group(1))
        return (2000 + yr) if yr <= 30 else (1900 + yr)
    return None


def clean_name(raw: str) -> str:
    """Remove GEDCOM name slashes, collapse whitespace."""
    return re.sub(r'\s+', ' ', raw.replace('/', ' ')).strip()


def normalize_place(raw: str) -> Optional[str]:
    """Return the first component of a PLAC value (city/county)."""
    if not raw:
        return None
    city = raw.split(',')[0].strip()
    return city if city else None


# ── Main parser ─────────────────────────────────────────────────────────────

def parse_gedcom(content: str):
    """
    Parse GEDCOM content.
    Returns (individuals: dict, families: dict).

    individuals[ged_id] = {
        name, sex, birth_year, birth_place, death_year,
        famc: [fam_id, ...], fams: [fam_id, ...],
    }
    families[ged_id] = { husb, wife, chil: [indi_id, ...] }
    """
    individuals: dict = {}
    families: dict    = {}

    cur_type: Optional[str] = None
    cur_id:   Optional[str] = None
    in_birt  = False
    in_deat  = False

    for raw in content.splitlines():
        line = raw.strip()
        if not line:
            continue
        parts = line.split(' ', 2)
        try:
            level = int(parts[0])
        except (ValueError, IndexError):
            continue

        tag   = parts[1] if len(parts) > 1 else ''
        value = parts[2].strip() if len(parts) > 2 else ''

        # ── Level 0: record boundary ─────────────────────────────────────
        if level == 0:
            in_birt = in_deat = False
            if tag.startswith('@') and tag.endswith('@') and value:
                rec_id   = tag
                rec_type = value.split()[0]
                if rec_type == 'INDI':
                    cur_type = 'INDI'
                    cur_id   = rec_id
                    individuals[rec_id] = {
                        'name': '', 'sex': 'M',
                        'birth_year': None, 'birth_place': None,
                        'death_year': None,
                        'famc': [], 'fams': [],
                    }
                elif rec_type == 'FAM':
                    cur_type = 'FAM'
                    cur_id   = rec_id
                    families[rec_id] = {'husb': None, 'wife': None, 'chil': []}
                else:
                    cur_type = cur_id = None
            else:
                cur_type = cur_id = None

        # ── Level 1 within INDI ──────────────────────────────────────────
        elif level == 1 and cur_type == 'INDI' and cur_id:
            rec     = individuals[cur_id]
            in_birt = (tag == 'BIRT')
            in_deat = (tag == 'DEAT')
            if tag == 'NAME':
                name = clean_name(value)
                # First NAME tag wins; prefer the primary one
                if not rec['name']:
                    rec['name'] = name
            elif tag == 'SEX':
                v = value.upper()[:1]
                rec['sex'] = v if v in ('M', 'F') else 'M'
            elif tag == 'FAMC':
                if value and value not in rec['famc']:
                    rec['famc'].append(value)
            elif tag == 'FAMS':
                if value and value not in rec['fams']:
                    rec['fams'].append(value)

        # ── Level 2 within INDI ──────────────────────────────────────────
        elif level == 2 and cur_type == 'INDI' and cur_id:
            rec = individuals[cur_id]
            if in_birt:
                if tag == 'DATE' and rec['birth_year'] is None:
                    rec['birth_year'] = parse_year(value)
                elif tag == 'PLAC' and rec['birth_place'] is None:
                    rec['birth_place'] = normalize_place(value)
            elif in_deat:
                if tag == 'DATE' and rec['death_year'] is None:
                    rec['death_year'] = parse_year(value)

        # ── Level 1 within FAM ───────────────────────────────────────────
        elif level == 1 and cur_type == 'FAM' and cur_id:
            fam = families[cur_id]
            if tag == 'HUSB':
                fam['husb'] = value or None
            elif tag == 'WIFE':
                fam['wife'] = value or None
            elif tag == 'CHIL':
                if value and value not in fam['chil']:
                    fam['chil'].append(value)

    return individuals, families


# ── Generation assignment ────────────────────────────────────────────────────

def assign_generations(individuals: dict, families: dict) -> dict:
    """
    BFS from tree roots (individuals with no parents in this file) to
    assign integer generation numbers (root = 1, their children = 2, …).
    """
    children_of: dict = {idi: [] for idi in individuals}
    has_parents:  set  = set()

    for fam in families.values():
        parents = [
            p for p in (fam.get('husb'), fam.get('wife'))
            if p and p in individuals
        ]
        for child in fam.get('chil', []):
            if child in individuals:
                has_parents.add(child)
                for p in parents:
                    if child not in children_of[p]:
                        children_of[p].append(child)

    roots = [idi for idi in individuals if idi not in has_parents]

    generations: dict = {}
    queue = deque()
    for root in roots:
        if root not in generations:
            generations[root] = 1
            queue.append(root)

    while queue:
        idi = queue.popleft()
        for child in children_of.get(idi, []):
            new_gen = generations[idi] + 1
            if child not in generations or generations[child] < new_gen:
                generations[child] = new_gen
                queue.append(child)

    # Any disconnected individuals default to generation 1
    for idi in individuals:
        if idi not in generations:
            generations[idi] = 1

    return generations


# ── Quick-scan preview (no DB) ───────────────────────────────────────────────

def preview_gedcom(content: str) -> dict:
    """Return counts for a preview before committing the import."""
    individuals, families = parse_gedcom(content)
    valid = [
        ind for ind in individuals.values()
        if ind['name'] and ind['name'].lower() not in ('unknown unknown', 'unknown')
    ]
    min_yr = min((i['birth_year'] for i in valid if i['birth_year']), default=None)
    max_yr = max((i['birth_year'] for i in valid if i['birth_year']), default=None)
    surnames = sorted({
        ind['name'].split()[-1] for ind in valid
        if ind['name'] and len(ind['name'].split()) > 1
    })
    return {
        'total_individuals': len(valid),
        'total_families': len(families),
        'year_range': [min_yr, max_yr],
        'surnames': surnames[:20],
    }
