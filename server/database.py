import os
import sqlite3
from pathlib import Path

_default = Path(__file__).parent / "family.db"
DB_PATH = Path(os.getenv("DB_PATH", str(_default)))


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()

    conn.executescript("""
        CREATE TABLE IF NOT EXISTS members (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            birth_year INTEGER,
            role TEXT,
            generation INTEGER,
            location TEXT,
            gender TEXT DEFAULT 'M'
        );

        CREATE TABLE IF NOT EXISTS memories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            date TEXT,
            category TEXT,
            likes INTEGER DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS relationships (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            member_id INTEGER NOT NULL,
            related_id INTEGER NOT NULL,
            type TEXT NOT NULL,
            FOREIGN KEY (member_id) REFERENCES members(id),
            FOREIGN KEY (related_id) REFERENCES members(id)
        );

        CREATE TABLE IF NOT EXISTS photos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            category TEXT,
            url TEXT NOT NULL,
            date TEXT,
            description TEXT
        );

        CREATE TABLE IF NOT EXISTS documents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            category TEXT,
            description TEXT,
            date TEXT,
            added_by TEXT
        );

        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT DEFAULT 'member',
            created_at TEXT DEFAULT (datetime('now'))
        );
    """)

    # Migrations: add columns if the table existed before they were added
    existing_cols = {row[1] for row in conn.execute("PRAGMA table_info(members)").fetchall()}
    if "gender" not in existing_cols:
        conn.execute("ALTER TABLE members ADD COLUMN gender TEXT DEFAULT 'M'")
        conn.commit()
    if "death_year" not in existing_cols:
        conn.execute("ALTER TABLE members ADD COLUMN death_year INTEGER")
        conn.commit()
    if "photo_url" not in existing_cols:
        conn.execute("ALTER TABLE members ADD COLUMN photo_url TEXT")
        conn.commit()

    # ── Seed members ───────────────────────────────────────────────────────
    if not conn.execute("SELECT 1 FROM members LIMIT 1").fetchone():
        conn.executemany(
            "INSERT INTO members (name, birth_year, role, generation, location, gender) VALUES (?, ?, ?, ?, ?, ?)",
            [
                ("Robert Burris",  1948, "Grandfather", 1, "Indianapolis, IN", "M"),
                ("Linda Burris",   1952, "Grandmother", 1, "Indianapolis, IN", "F"),
                ("Darnell Burris", 1975, "Father",      2, "Dallas, TX",       "M"),
                ("Austin Burris",  1999, "Son",         3, "Dallas, TX",       "M"),
                ("Jaylen Burris",  2001, "Son",         3, "Dallas, TX",       "M"),
            ],
        )
        conn.commit()
    else:
        conn.execute("UPDATE members SET gender = 'F' WHERE name = 'Linda Burris' AND gender != 'F'")
        conn.commit()

    # ── Seed memories ──────────────────────────────────────────────────────
    if not conn.execute("SELECT 1 FROM memories LIMIT 1").fetchone():
        conn.executemany(
            "INSERT INTO memories (title, date, category, likes) VALUES (?, ?, ?, ?)",
            [
                ("Family Cookout '24",  "May 26, 2024", "Gathering", 24),
                ("Thanksgiving Vibes",  "Nov 23, 2023", "Holiday",   18),
                ("Graduation Day",      "May 12, 2023", "Milestone", 31),
                ("Family Reunion '22",  "Aug 6, 2022",  "Gathering", 42),
            ],
        )
        conn.commit()

    # ── Seed relationships ─────────────────────────────────────────────────
    if not conn.execute("SELECT 1 FROM relationships LIMIT 1").fetchone():
        def mid(name):
            row = conn.execute("SELECT id FROM members WHERE name = ?", (name,)).fetchone()
            return row[0] if row else None

        r, l, d, a, j = (
            mid("Robert Burris"), mid("Linda Burris"), mid("Darnell Burris"),
            mid("Austin Burris"), mid("Jaylen Burris"),
        )
        if all([r, l, d, a, j]):
            conn.executemany(
                "INSERT INTO relationships (member_id, related_id, type) VALUES (?, ?, ?)",
                [
                    (r, l, "spouse"),   (l, r, "spouse"),
                    (d, r, "child_of"), (d, l, "child_of"),
                    (a, d, "child_of"),
                    (j, d, "child_of"),
                ],
            )
            conn.commit()

    # ── Seed photos ────────────────────────────────────────────────────────
    if not conn.execute("SELECT 1 FROM photos LIMIT 1").fetchone():
        conn.executemany(
            "INSERT INTO photos (title, category, url, date, description) VALUES (?, ?, ?, ?, ?)",
            [
                (
                    "Summer Cookout",
                    "Gatherings",
                    "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=800&q=80",
                    "Jul 4, 2023",
                    "Fourth of July at the house",
                ),
                (
                    "Family Portrait",
                    "Portraits",
                    "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=800&q=80",
                    "Dec 25, 2022",
                    "Christmas day photo",
                ),
                (
                    "Thanksgiving Dinner",
                    "Holidays",
                    "https://images.unsplash.com/photo-1574484284002-952d92456975?auto=format&fit=crop&w=800&q=80",
                    "Nov 23, 2023",
                    "The whole crew around the table",
                ),
                (
                    "Backyard BBQ",
                    "Gatherings",
                    "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80",
                    "May 26, 2024",
                    "Memorial Day cookout",
                ),
                (
                    "Graduation Day",
                    "Milestones",
                    "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=800&q=80",
                    "May 12, 2023",
                    "We made it",
                ),
                (
                    "Family Reunion",
                    "Gatherings",
                    "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=800&q=80",
                    "Aug 6, 2022",
                    "Everybody in one place",
                ),
            ],
        )
        conn.commit()

    # ── Seed documents ─────────────────────────────────────────────────────
    if not conn.execute("SELECT 1 FROM documents LIMIT 1").fetchone():
        conn.executemany(
            "INSERT INTO documents (title, category, description, date, added_by) VALUES (?, ?, ?, ?, ?)",
            [
                (
                    "Grandma Linda's Mac & Cheese",
                    "Recipe",
                    "The original handwritten recipe card, passed down since 1982.",
                    "1982",
                    "Linda Burris",
                ),
                (
                    "Robert & Linda Wedding Certificate",
                    "Legal",
                    "Official marriage certificate from Indianapolis, Indiana.",
                    "Jun 14, 1974",
                    "Robert Burris",
                ),
                (
                    "Burris Family History Notes",
                    "History",
                    "Handwritten notes documenting the family's roots and migration from Indianapolis.",
                    "2018",
                    "Robert Burris",
                ),
                (
                    "Darnell's Diploma — Indiana University",
                    "Education",
                    "Bachelor of Science, Class of 1997.",
                    "May 1997",
                    "Darnell Burris",
                ),
                (
                    "Family Reunion Planning Doc '22",
                    "General",
                    "Guest list, schedule, and food assignments for the 2022 reunion.",
                    "Jul 2022",
                    "Darnell Burris",
                ),
                (
                    "Grandma Linda's Sweet Potato Pie",
                    "Recipe",
                    "Holiday staple. Do not lose this recipe.",
                    "1990",
                    "Linda Burris",
                ),
            ],
        )
        conn.commit()

    conn.close()
