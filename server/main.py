from contextlib import asynccontextmanager
import os
import shutil
import uuid
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, Depends, File, Form, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from database import get_db, init_db
from engine import calculate_relationship
from auth import hash_password, verify_password, create_token, decode_token

_default_uploads = Path(__file__).parent / "uploads"
UPLOADS_DIR = Path(os.getenv("UPLOADS_DIR", str(_default_uploads)))
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:5174").split(",")


# ── App setup ──────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


_prod = os.getenv("ENVIRONMENT") == "production"
app = FastAPI(
    title="Family Legacy API",
    lifespan=lifespan,
    docs_url=None if _prod else "/docs",
    redoc_url=None if _prod else "/redoc",
    openapi_url=None if _prod else "/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=UPLOADS_DIR), name="uploads")

_bearer = HTTPBearer()


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(_bearer)):
    payload = decode_token(credentials.credentials)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return payload


# ── Pydantic models ────────────────────────────────────────────────────────

INVITE_CODE = os.getenv("INVITE_CODE", "")

class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    invite_code: str = ""

class LoginRequest(BaseModel):
    email: str
    password: str

class CreateMemberRequest(BaseModel):
    name: str
    birth_year: Optional[int] = None
    role: Optional[str] = None
    generation: Optional[int] = None
    location: Optional[str] = None
    gender: str = "M"

class CreateMemoryRequest(BaseModel):
    title: str
    date: Optional[str] = None
    category: str = "General"


# ── Auth ───────────────────────────────────────────────────────────────────

@app.post("/api/auth/register")
def register(req: RegisterRequest):
    if INVITE_CODE and req.invite_code != INVITE_CODE:
        raise HTTPException(status_code=403, detail="Invalid invite code")
    if len(req.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    conn = get_db()
    if conn.execute("SELECT 1 FROM users WHERE email = ?", (req.email.lower(),)).fetchone():
        conn.close()
        raise HTTPException(status_code=400, detail="An account with that email already exists")
    conn.execute(
        "INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)",
        (req.email.lower(), req.name, hash_password(req.password)),
    )
    conn.commit()
    user_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
    conn.close()
    token = create_token(user_id, req.email.lower())
    return {"token": token, "user": {"id": user_id, "name": req.name, "email": req.email.lower()}}


@app.post("/api/auth/login")
def login(req: LoginRequest):
    conn = get_db()
    row = conn.execute("SELECT * FROM users WHERE email = ?", (req.email.lower(),)).fetchone()
    conn.close()
    if not row or not verify_password(req.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    user = dict(row)
    token = create_token(user["id"], user["email"])
    return {"token": token, "user": {"id": user["id"], "name": user["name"], "email": user["email"]}}


@app.get("/api/auth/me")
def get_me(current_user: dict = Depends(get_current_user)):
    conn = get_db()
    row = conn.execute(
        "SELECT id, email, name, role, created_at FROM users WHERE id = ?",
        (int(current_user["sub"]),),
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="User not found")
    return dict(row)


# ── Core ───────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {"message": "Family Legacy API is running"}


# ── Members ────────────────────────────────────────────────────────────────

@app.get("/api/members")
def get_members(q: Optional[str] = None):
    conn = get_db()
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        rows = [dict(r) for r in conn.execute(
            "SELECT * FROM members WHERE name LIKE ? OR location LIKE ? OR role LIKE ? ORDER BY generation, name LIMIT 30",
            (pattern, pattern, pattern),
        ).fetchall()]
    else:
        rows = [dict(r) for r in conn.execute("SELECT * FROM members ORDER BY generation, id").fetchall()]
    conn.close()
    return rows


@app.post("/api/members")
def create_member(req: CreateMemberRequest, current_user: dict = Depends(get_current_user)):
    conn = get_db()
    conn.execute(
        "INSERT INTO members (name, birth_year, role, generation, location, gender) VALUES (?, ?, ?, ?, ?, ?)",
        (req.name, req.birth_year, req.role, req.generation, req.location, req.gender),
    )
    conn.commit()
    member_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
    row = conn.execute("SELECT * FROM members WHERE id = ?", (member_id,)).fetchone()
    conn.close()
    return dict(row)


@app.get("/api/members/{member_id}")
def get_member(member_id: int):
    conn = get_db()
    row = conn.execute("SELECT * FROM members WHERE id = ?", (member_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Member not found")
    member = dict(row)
    conn.close()
    return member


@app.post("/api/members/{member_id}/photo")
async def upload_member_photo(
    member_id: int,
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    conn = get_db()
    if not conn.execute("SELECT 1 FROM members WHERE id = ?", (member_id,)).fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="Member not found")

    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image files are allowed")

    ext = Path(file.filename).suffix.lower() if file.filename else ".jpg"
    if ext not in (".jpg", ".jpeg", ".png", ".webp", ".gif"):
        ext = ".jpg"

    filename = f"member_{member_id}_{uuid.uuid4().hex[:8]}{ext}"
    dest = UPLOADS_DIR / filename
    with open(dest, "wb") as f:
        shutil.copyfileobj(file.file, f)

    url = f"/uploads/{filename}"
    conn.execute("UPDATE members SET photo_url = ? WHERE id = ?", (url, member_id))
    conn.commit()
    row = conn.execute("SELECT * FROM members WHERE id = ?", (member_id,)).fetchone()
    conn.close()
    return dict(row)


@app.get("/api/members/{member_id}/relatives")
def get_relatives(member_id: int):
    conn = get_db()
    if not conn.execute("SELECT 1 FROM members WHERE id = ?", (member_id,)).fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="Member not found")
    rows = conn.execute(
        """
        SELECT m.*, r.type AS rel_type
        FROM relationships r
        JOIN members m ON r.related_id = m.id
        WHERE r.member_id = ?
        """,
        (member_id,),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


# ── Memories ───────────────────────────────────────────────────────────────

@app.get("/api/memories")
def get_memories():
    conn = get_db()
    rows = [dict(r) for r in conn.execute("SELECT * FROM memories ORDER BY id DESC").fetchall()]
    conn.close()
    return rows


@app.post("/api/memories")
def create_memory(req: CreateMemoryRequest, current_user: dict = Depends(get_current_user)):
    conn = get_db()
    conn.execute(
        "INSERT INTO memories (title, date, category, likes) VALUES (?, ?, ?, 0)",
        (req.title, req.date or None, req.category),
    )
    conn.commit()
    mem_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
    row = conn.execute("SELECT * FROM memories WHERE id = ?", (mem_id,)).fetchone()
    conn.close()
    return dict(row)


# ── Stats ──────────────────────────────────────────────────────────────────

@app.get("/api/stats")
def get_stats():
    conn = get_db()
    members   = conn.execute("SELECT COUNT(*) FROM members").fetchone()[0]
    gens      = conn.execute("SELECT COUNT(DISTINCT generation) FROM members").fetchone()[0]
    memories  = conn.execute("SELECT COUNT(*) FROM memories").fetchone()[0]
    locations = conn.execute("SELECT COUNT(DISTINCT location) FROM members WHERE location IS NOT NULL").fetchone()[0]
    conn.close()
    return {"family_members": members, "generations": gens, "memories": memories, "locations": locations}


# ── Relationship engine ────────────────────────────────────────────────────

@app.get("/api/relationship")
def get_relationship(from_id: int, to_id: int):
    conn = get_db()
    for mid in (from_id, to_id):
        if not conn.execute("SELECT 1 FROM members WHERE id = ?", (mid,)).fetchone():
            conn.close()
            raise HTTPException(status_code=404, detail=f"Member {mid} not found")
    result = calculate_relationship(conn, from_id, to_id)
    conn.close()
    return result


# ── Tree ───────────────────────────────────────────────────────────────────

@app.get("/api/tree")
def get_tree():
    conn = get_db()
    members = [dict(r) for r in conn.execute(
        "SELECT * FROM members ORDER BY generation, id"
    ).fetchall()]
    edges = [dict(r) for r in conn.execute(
        "SELECT member_id as child_id, related_id as parent_id FROM relationships WHERE type = 'child_of'"
    ).fetchall()]
    conn.close()
    return {"members": members, "edges": edges}


# ── Timeline ───────────────────────────────────────────────────────────────

@app.get("/api/timeline")
def get_timeline():
    conn = get_db()
    events = []
    for row in conn.execute("SELECT * FROM members WHERE birth_year IS NOT NULL").fetchall():
        m = dict(row)
        events.append({"year": m["birth_year"], "title": f"{m['name']} was born", "category": "Birth", "member_id": m["id"]})
    for row in conn.execute("SELECT * FROM memories").fetchall():
        mem = dict(row)
        try:
            year = int(mem["date"].split(", ")[-1])
        except (ValueError, IndexError, AttributeError):
            year = 0
        events.append({"year": year, "title": mem["title"], "category": mem["category"], "memory_id": mem["id"]})
    conn.close()
    events.sort(key=lambda e: e["year"])
    return events


# ── Gallery ────────────────────────────────────────────────────────────────

@app.get("/api/gallery")
def get_gallery():
    conn = get_db()
    rows = [dict(r) for r in conn.execute("SELECT * FROM photos ORDER BY id DESC").fetchall()]
    conn.close()
    return rows


@app.post("/api/gallery/upload")
async def upload_photo(
    title: str = Form(...),
    category: str = Form(...),
    date: str = Form(""),
    description: str = Form(""),
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image files are allowed")
    ext = file.filename.rsplit(".", 1)[-1].lower() if file.filename and "." in file.filename else "jpg"
    if ext not in {"jpg", "jpeg", "png", "gif", "webp", "avif"}:
        raise HTTPException(status_code=400, detail="Unsupported image format")
    filename = f"{uuid.uuid4().hex}.{ext}"
    dest = UPLOADS_DIR / filename
    with dest.open("wb") as out:
        shutil.copyfileobj(file.file, out)
    url = f"/uploads/{filename}"
    conn = get_db()
    conn.execute(
        "INSERT INTO photos (title, category, url, date, description) VALUES (?, ?, ?, ?, ?)",
        (title, category, url, date or None, description or None),
    )
    conn.commit()
    photo_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
    conn.close()
    return {
        "id": photo_id, "title": title, "category": category,
        "url": url, "date": date, "description": description,
    }


# ── GEDCOM import ──────────────────────────────────────────────────────────

@app.post("/api/import/gedcom/preview")
async def preview_gedcom_upload(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    from gedcom_parser import preview_gedcom
    content = (await file.read()).decode("utf-8", errors="replace")
    return preview_gedcom(content)


@app.post("/api/import/gedcom")
async def import_gedcom(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    from gedcom_parser import parse_gedcom, assign_generations

    if not (file.filename or "").lower().endswith((".ged", ".gedcom")):
        raise HTTPException(400, "File must be a .ged or .gedcom file")

    content = (await file.read()).decode("utf-8", errors="replace")
    individuals, families = parse_gedcom(content)
    generations = assign_generations(individuals, families)

    # Drop "Unknown" placeholder entries
    valid = {
        ged_id: ind for ged_id, ind in individuals.items()
        if ind["name"] and ind["name"].lower() not in ("unknown unknown", "unknown")
    }

    conn = get_db()

    # Build dedup index from existing members
    existing: dict = {}
    for row in conn.execute("SELECT id, name, birth_year FROM members").fetchall():
        key = (row["name"].strip().lower(), row["birth_year"])
        existing[key] = row["id"]

    gedcom_to_db: dict = {}
    imported = 0
    skipped  = 0

    for ged_id, ind in valid.items():
        name       = ind["name"]
        birth_year = ind["birth_year"]
        key        = (name.strip().lower(), birth_year)

        if key in existing:
            gedcom_to_db[ged_id] = existing[key]
            skipped += 1
            continue

        gen    = max(1, generations.get(ged_id, 1))
        gender = ind.get("sex", "M")
        if gender not in ("M", "F"):
            gender = "M"

        conn.execute(
            "INSERT INTO members (name, birth_year, death_year, generation, location, gender) VALUES (?, ?, ?, ?, ?, ?)",
            (name, birth_year, ind.get("death_year"), gen, ind.get("birth_place"), gender),
        )
        conn.commit()
        new_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        gedcom_to_db[ged_id] = new_id
        existing[key] = new_id
        imported += 1

    # Build relationships from FAM records
    existing_rels: set = {
        (r["member_id"], r["related_id"], r["type"])
        for r in conn.execute("SELECT member_id, related_id, type FROM relationships").fetchall()
    }
    new_rels = []

    for fam in families.values():
        husb_db   = gedcom_to_db.get(fam.get("husb") or "")
        wife_db   = gedcom_to_db.get(fam.get("wife") or "")
        child_dbs = [gedcom_to_db[c] for c in fam.get("chil", []) if c in gedcom_to_db]

        if husb_db and wife_db:
            for pair in [(husb_db, wife_db, "spouse"), (wife_db, husb_db, "spouse")]:
                if pair not in existing_rels:
                    new_rels.append(pair)
                    existing_rels.add(pair)

        parents = [p for p in (husb_db, wife_db) if p]
        for child in child_dbs:
            for parent in parents:
                pair = (child, parent, "child_of")
                if pair not in existing_rels:
                    new_rels.append(pair)
                    existing_rels.add(pair)

    if new_rels:
        conn.executemany(
            "INSERT INTO relationships (member_id, related_id, type) VALUES (?, ?, ?)",
            new_rels,
        )
        conn.commit()

    conn.close()

    return {
        "imported":      imported,
        "skipped":       skipped,
        "relationships": len(new_rels),
        "total_in_file": len(valid),
    }


# ── Documents ──────────────────────────────────────────────────────────────

@app.get("/api/documents")
def get_documents():
    conn = get_db()
    rows = [dict(r) for r in conn.execute("SELECT * FROM documents ORDER BY id DESC").fetchall()]
    conn.close()
    return rows


# ── Fun facts ──────────────────────────────────────────────────────────────

@app.get("/api/fun-facts")
def get_fun_facts():
    conn = get_db()
    members  = [dict(r) for r in conn.execute(
        "SELECT * FROM members WHERE birth_year IS NOT NULL ORDER BY birth_year"
    ).fetchall()]
    memories = [dict(r) for r in conn.execute("SELECT * FROM memories").fetchall()]
    oldest   = members[0]  if members else None
    youngest = members[-1] if members else None
    locations = list({m["location"] for m in members if m.get("location")})
    span = (youngest["birth_year"] - oldest["birth_year"]) if oldest and youngest else 0
    top_memory = max(memories, key=lambda m: m["likes"]) if memories else None
    loc_counts: dict = {}
    for m in members:
        if m.get("location"):
            loc_counts[m["location"]] = loc_counts.get(m["location"], 0) + 1
    top_location = max(loc_counts, key=loc_counts.get) if loc_counts else None
    stats = [
        {"label": "Years of History",  "value": str(span),
         "sub": f"{oldest['birth_year']} — present" if oldest else "", "icon": "clock"},
        {"label": "Oldest Member",     "value": oldest["name"].split()[0] if oldest else "—",
         "sub": f"Born {oldest['birth_year']}" if oldest else "", "icon": "crown"},
        {"label": "Youngest Member",   "value": youngest["name"].split()[0] if youngest else "—",
         "sub": f"Born {youngest['birth_year']}" if youngest else "", "icon": "star"},
        {"label": "Home Base",         "value": top_location.split(",")[0] if top_location else "—",
         "sub": top_location or "", "icon": "map"},
        {"label": "Cities Represented","value": str(len(locations)),
         "sub": " · ".join(loc.split(",")[0] for loc in locations), "icon": "globe"},
        {"label": "Most Loved Memory", "value": f"{top_memory['likes']} likes" if top_memory else "—",
         "sub": top_memory["title"] if top_memory else "", "icon": "heart"},
    ]
    conn.close()
    return stats
