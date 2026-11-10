"""
auth_db.py — MongoDB auth helpers

NOTE: All auth is now handled directly in main.py using the "Data" database.
This file is kept for backward compatibility in case any other code imports it.
The active collections are:
  DB: Data
  users             — user accounts
  sessions          — JWT session tracking
  refresh_tokens    — long-lived refresh tokens
  oauth_accounts    — OAuth provider links
  otp_validations   — OTP codes for email verification
"""

import os
from datetime import datetime, timedelta, timezone
from typing import Optional

from pymongo import MongoClient
from pymongo.database import Database

# ─── Config ─────────────────────────────────────────────────────────────────
MONGO_URI          = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
DB_NAME            = "Data"
USERS_COLLECTION   = "users"
OTP_COLLECTION     = "otp_validations"
JWT_SECRET         = os.getenv("JWT_SECRET", "change-me-in-production-use-env")
JWT_ALGORITHM      = "HS256"
JWT_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days (legacy — main.py uses shorter 1hr access tokens)


def get_db() -> Database:
    client = MongoClient(MONGO_URI)
    return client[DB_NAME]


def ensure_indexes(db: Database) -> None:
    db[USERS_COLLECTION].create_index("email", unique=True)
    db[OTP_COLLECTION].create_index([("email", 1), ("purpose", 1)])
    db[OTP_COLLECTION].create_index("expires_at")


# ─── Password hashing (pbkdf2 — no extra deps) ────────────────────────────
import hashlib
import hmac as _hmac

def hash_password(password: str) -> str:
    salt = os.urandom(16).hex()
    h = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 260_000).hex()
    return f"{salt}:{h}"

def verify_password(plain: str, stored: str) -> bool:
    try:
        salt, h = stored.split(":", 1)
        new_h = hashlib.pbkdf2_hmac("sha256", plain.encode(), salt.encode(), 260_000).hex()
        return _hmac.compare_digest(new_h, h)
    except Exception:
        return False


# ─── User CRUD ────────────────────────────────────────────────────────────
import uuid

def create_user(db: Database, email: str, password: str, name: str) -> dict:
    col = db[USERS_COLLECTION]
    email_lower = email.strip().lower()
    if col.find_one({"email": email_lower}):
        raise ValueError("Email already registered")
    now = datetime.now(timezone.utc)
    user_id = str(uuid.uuid4())
    doc = {
        "_id": user_id,
        "email": email_lower,
        "password_hash": hash_password(password),
        "name": (name or "").strip() or email_lower.split("@")[0],
        "avatar": None,
        "is_active": True,
        "created_at": now,
        "updated_at": now,
    }
    col.insert_one(doc)
    return {"email": doc["email"], "name": doc["name"], "created_at": doc["created_at"]}


def get_user_by_email(db: Database, email: str) -> Optional[dict]:
    col = db[USERS_COLLECTION]
    u = col.find_one({"email": email.strip().lower()})
    if not u:
        return None
    u["_id"] = str(u["_id"])
    return u


def authenticate_user(db: Database, email: str, password: str) -> Optional[dict]:
    user = get_user_by_email(db, email)
    if not user or not verify_password(password, user.get("password_hash", "")):
        return None
    return {k: v for k, v in user.items() if k != "password_hash"}


# ─── JWT (legacy — main.py uses PyJWT directly) ───────────────────────────
try:
    import jwt as _jwt

    def create_access_token(data: dict) -> str:
        to_encode = data.copy()
        to_encode["exp"] = datetime.now(timezone.utc) + timedelta(minutes=JWT_EXPIRE_MINUTES)
        return _jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALGORITHM)

    def decode_token(token: str) -> Optional[dict]:
        try:
            return _jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        except Exception:
            return None

except ImportError:
    def create_access_token(data: dict) -> str:
        raise ImportError("PyJWT not installed")

    def decode_token(token: str) -> Optional[dict]:
        return None


# ─── OTP ─────────────────────────────────────────────────────────────────
def save_otp(db: Database, email: str, otp: str, purpose: str = "signup") -> None:
    col = db[OTP_COLLECTION]
    email_lower = email.strip().lower()
    col.delete_many({"email": email_lower, "purpose": purpose})
    col.insert_one({
        "email": email_lower, "otp": otp, "purpose": purpose,
        "expires_at": datetime.now(timezone.utc) + timedelta(minutes=15),
        "created_at": datetime.now(timezone.utc),
    })


def verify_otp(db: Database, email: str, otp: str, purpose: str = "signup") -> bool:
    col = db[OTP_COLLECTION]
    rec = col.find_one({"email": email.strip().lower(), "purpose": purpose})
    if not rec or rec.get("otp") != otp:
        return False
    exp = rec["expires_at"]
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) > exp:
        return False
    col.delete_one({"_id": rec["_id"]})
    return True
