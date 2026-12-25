import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from core.config import get_settings

settings = get_settings()


def _connect() -> sqlite3.Connection:
    Path(settings.audit_db_path).parent.mkdir(parents=True, exist_ok=True)
    return sqlite3.connect(settings.audit_db_path)


def init_db() -> None:
    con = _connect()
    con.execute(
        """CREATE TABLE IF NOT EXISTS query_audit (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created_at TEXT NOT NULL,
            question TEXT NOT NULL,
            source_used TEXT NOT NULL,
            trace_json TEXT NOT NULL
        )"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS indexed_docs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT NOT NULL,
            chunks INTEGER NOT NULL,
            indexed_at TEXT NOT NULL
        )"""
    )
    con.commit()
    con.close()


def write_audit(question: str, source_used: str, trace: list[str]) -> None:
    con = _connect()
    con.execute(
        "INSERT INTO query_audit(created_at, question, source_used, trace_json) VALUES (?, ?, ?, ?)",
        (datetime.now(timezone.utc).isoformat(), question, source_used, json.dumps(trace)),
    )
    con.commit()
    con.close()


def record_document(filename: str, chunks: int) -> None:
    con = _connect()
    con.execute(
        "INSERT INTO indexed_docs(filename, chunks, indexed_at) VALUES (?, ?, ?)",
        (filename, chunks, datetime.now(timezone.utc).isoformat()),
    )
    con.commit()
    con.close()


def list_documents() -> list[dict]:
    con = _connect()
    rows = con.execute(
        "SELECT id, filename, chunks, indexed_at FROM indexed_docs ORDER BY id DESC"
    ).fetchall()
    con.close()
    return [
        {"id": r[0], "filename": r[1], "chunks": r[2], "indexed_at": r[3]}
        for r in rows
    ]


def clear_documents() -> None:
    con = _connect()
    con.execute("DELETE FROM indexed_docs")
    con.commit()
    con.close()
