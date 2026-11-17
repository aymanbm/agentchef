import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from app.config import settings


def _path() -> Path:
    path = Path(settings.database_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def _connect() -> sqlite3.Connection:
    connection = sqlite3.connect(_path())
    connection.row_factory = sqlite3.Row
    return connection


def init_db() -> None:
    with _connect() as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                id TEXT PRIMARY KEY,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                stage TEXT,
                title TEXT,
                snapshot_json TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
                role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
                text TEXT NOT NULL,
                source TEXT,
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id, id);
            """
        )


def save_snapshot(snapshot: dict[str, Any]) -> None:
    now = datetime.now(timezone.utc).isoformat()
    title = snapshot.get("selected_recipe", {}).get("name") if snapshot.get("selected_recipe") else "جلسة جديدة"
    with _connect() as connection:
        connection.execute(
            """INSERT INTO sessions (id, created_at, updated_at, stage, title, snapshot_json)
               VALUES (?, ?, ?, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET updated_at=excluded.updated_at,
               stage=excluded.stage, title=excluded.title, snapshot_json=excluded.snapshot_json""",
            (snapshot["session_id"], now, now, snapshot.get("stage"), title, json.dumps(snapshot, ensure_ascii=False)),
        )


def add_message(session_id: str, role: str, text: str, source: str | None = None) -> None:
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as connection:
        connection.execute(
            "INSERT INTO messages (session_id, role, text, source, created_at) VALUES (?, ?, ?, ?, ?)",
            (session_id, role, text, source, now),
        )
        connection.execute("UPDATE sessions SET updated_at=? WHERE id=?", (now, session_id))


def list_sessions() -> list[dict[str, Any]]:
    with _connect() as connection:
        rows = connection.execute(
            """SELECT id, created_at, updated_at, stage, title FROM sessions
               WHERE EXISTS (
                   SELECT 1 FROM messages
                   WHERE messages.session_id = sessions.id
                     AND messages.role IN ('user', 'assistant')
               )
               ORDER BY updated_at DESC"""
        ).fetchall()
    return [dict(row) for row in rows]


def get_messages(session_id: str) -> list[dict[str, Any]]:
    with _connect() as connection:
        rows = connection.execute(
            "SELECT role, text, source, created_at FROM messages WHERE session_id=? ORDER BY id",
            (session_id,),
        ).fetchall()
    return [dict(row) for row in rows]


def get_snapshot(session_id: str) -> dict[str, Any] | None:
    with _connect() as connection:
        row = connection.execute("SELECT snapshot_json FROM sessions WHERE id=?", (session_id,)).fetchone()
    return json.loads(row["snapshot_json"]) if row else None


def delete_session_record(session_id: str) -> bool:
    with _connect() as connection:
        exists = connection.execute(
            "SELECT 1 FROM sessions WHERE id=?",
            (session_id,),
        ).fetchone()
        if exists is None:
            return False
        connection.execute("DELETE FROM messages WHERE session_id=?", (session_id,))
        connection.execute("DELETE FROM sessions WHERE id=?", (session_id,))
    return True
