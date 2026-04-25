"""Estuda+ AI - FastAPI backend.

All routes are prefixed with /api. Auth is JWT (email/password) and most
endpoints require Authorization: Bearer <token>.
"""
import logging
import os
import uuid
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, List, Literal, Optional

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

from auth import (  # noqa: E402
    create_access_token,
    current_user_id,
    hash_password,
    verify_password,
)
from ai_service import (  # noqa: E402
    correct_essay,
    generate_explanation,
    generate_flashcards,
    generate_mind_map,
    generate_quiz,
    generate_study_plan,
    generate_summary,
    mentor_reply,
    ocr_image_base64,
    transcribe_audio_base64,
)
from spaced_rep import XP_BY_RATING, next_review  # noqa: E402

# ----------------------------------------------------------------------- setup
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI(title="Estuda+ AI API")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("estuda")

# --------------------------------------------------------------------- helpers
GRADE_LITERAL = Literal["9ano", "1em", "2em", "3em"]
GRADE_LABELS = {
    "9ano": "9º ano",
    "1em": "1º ano do Ensino Médio",
    "2em": "2º ano do Ensino Médio",
    "3em": "3º ano do Ensino Médio",
}

DEFAULT_SUBJECTS_9 = [
    ("Matemática", "math"),
    ("Português", "languages"),
    ("Redação", "languages"),
    ("História", "humanities"),
    ("Geografia", "humanities"),
    ("Ciências", "sciences"),
    ("Inglês", "languages"),
    ("Artes", "arts"),
    ("Educação Física", "other"),
]
DEFAULT_SUBJECTS_EM = [
    ("Matemática", "math"),
    ("Português", "languages"),
    ("Literatura", "languages"),
    ("Redação", "languages"),
    ("História", "humanities"),
    ("Geografia", "humanities"),
    ("Biologia", "sciences"),
    ("Física", "sciences"),
    ("Química", "sciences"),
    ("Inglês", "languages"),
    ("Filosofia", "humanities"),
    ("Sociologia", "humanities"),
    ("Artes", "arts"),
    ("Educação Física", "other"),
]


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def iso(dt: Any) -> Optional[str]:
    if not dt:
        return None
    if isinstance(dt, str):
        return dt
    if isinstance(dt, datetime):
        return dt.astimezone(timezone.utc).isoformat()
    return str(dt)


def clean(doc: dict) -> dict:
    """Remove _id and convert datetimes to iso strings."""
    if not doc:
        return doc
    out = {}
    for k, v in doc.items():
        if k == "_id":
            continue
        if isinstance(v, datetime):
            out[k] = iso(v)
        else:
            out[k] = v
    return out


def level_for_xp(xp: int) -> int:
    # 100 XP per level, easy and motivating
    return max(1, xp // 100 + 1)


async def add_xp(user_id: str, amount: int) -> dict:
    profile = await db.profiles.find_one({"user_id": user_id})
    if not profile:
        return {"xp": 0, "level": 1}
    new_xp = int(profile.get("xp", 0)) + amount
    new_level = level_for_xp(new_xp)
    await db.profiles.update_one(
        {"user_id": user_id},
        {"$set": {"xp": new_xp, "level": new_level, "updated_at": now_utc()}},
    )
    return {"xp": new_xp, "level": new_level, "delta": amount}


async def update_streak(user_id: str) -> int:
    profile = await db.profiles.find_one({"user_id": user_id})
    if not profile:
        return 0
    today = date.today()
    last_str = profile.get("last_active_date")
    last = date.fromisoformat(last_str) if last_str else None
    streak = int(profile.get("streak", 0))
    if last == today:
        return streak
    if last == today - timedelta(days=1):
        streak += 1
    else:
        streak = 1
    await db.profiles.update_one(
        {"user_id": user_id},
        {"$set": {"streak": streak, "last_active_date": today.isoformat(),
                  "updated_at": now_utc()}},
    )
    return streak


async def seed_default_subjects(user_id: str, grade: str):
    items = DEFAULT_SUBJECTS_9 if grade == "9ano" else DEFAULT_SUBJECTS_EM
    docs = []
    for name, color in items:
        docs.append({
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "name": name,
            "grade": grade,
            "color": color,
            "is_active": True,
            "created_at": now_utc(),
        })
    if docs:
        await db.subjects.insert_many(docs)


# =========================================================== schemas: auth ===
class SignupIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str
    grade: GRADE_LITERAL
    school: Optional[str] = None
    goal: Optional[str] = None
    weekly_hours: Optional[int] = 5
    tutor_style: Optional[str] = "Professor paciente"
    favorite_subjects: Optional[List[str]] = []
    difficult_subjects: Optional[List[str]] = []


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class TokenOut(BaseModel):
    access_token: str
    user: dict


class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    grade: Optional[GRADE_LITERAL] = None
    school: Optional[str] = None
    goal: Optional[str] = None
    weekly_hours: Optional[int] = None
    tutor_style: Optional[str] = None
    favorite_subjects: Optional[List[str]] = None
    difficult_subjects: Optional[List[str]] = None
    theme: Optional[str] = None  # light / dark / system


# =========================================================== /auth routes ===
@api.get("/")
async def root():
    return {"app": "Estuda+ AI", "status": "ok"}


@api.post("/auth/signup", response_model=TokenOut)
async def signup(data: SignupIn):
    existing = await db.users.find_one({"email": data.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="E-mail já cadastrado")
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "email": data.email.lower(),
        "password_hash": hash_password(data.password),
        "created_at": now_utc(),
    }
    await db.users.insert_one(user_doc)

    profile = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "name": data.name,
        "email": data.email.lower(),
        "grade": data.grade,
        "school": data.school,
        "goal": data.goal,
        "weekly_hours": data.weekly_hours or 5,
        "tutor_style": data.tutor_style or "Professor paciente",
        "favorite_subjects": data.favorite_subjects or [],
        "difficult_subjects": data.difficult_subjects or [],
        "theme": "system",
        "xp": 0,
        "level": 1,
        "streak": 0,
        "last_active_date": None,
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    await db.profiles.insert_one(profile)
    await seed_default_subjects(user_id, data.grade)

    token = create_access_token(user_id, data.email.lower())
    return TokenOut(access_token=token, user=clean(profile))


@api.post("/auth/login", response_model=TokenOut)
async def login(data: LoginIn):
    user = await db.users.find_one({"email": data.email.lower()})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="E-mail ou senha inválidos")
    profile = await db.profiles.find_one({"user_id": user["id"]})
    if not profile:
        raise HTTPException(status_code=500, detail="Perfil não encontrado")
    token = create_access_token(user["id"], user["email"])
    return TokenOut(access_token=token, user=clean(profile))


@api.get("/auth/me")
async def me(user_id: str = Depends(current_user_id)):
    profile = await db.profiles.find_one({"user_id": user_id})
    if not profile:
        raise HTTPException(status_code=404, detail="Perfil não encontrado")
    return clean(profile)


@api.patch("/auth/me")
async def update_me(payload: ProfileUpdate,
                    user_id: str = Depends(current_user_id)):
    update = {k: v for k, v in payload.dict(exclude_unset=True).items()
              if v is not None}
    if not update:
        return await me(user_id)
    update["updated_at"] = now_utc()
    await db.profiles.update_one({"user_id": user_id}, {"$set": update})
    return await me(user_id)


@api.delete("/auth/me")
async def delete_account(user_id: str = Depends(current_user_id)):
    cols = ["users", "profiles", "subjects", "notebooks", "source_files",
            "notes", "flashcards", "review_logs", "quizzes", "quiz_questions",
            "quiz_attempts", "study_blocks", "exams", "achievements",
            "mentor_conversations", "mentor_messages", "essays"]
    for col in cols:
        await db[col].delete_many({"user_id": user_id})
    return {"ok": True}


# ========================================================== subjects =========
class SubjectIn(BaseModel):
    name: str
    color: Optional[str] = "other"
    is_active: bool = True


@api.get("/subjects")
async def list_subjects(user_id: str = Depends(current_user_id)):
    items = await db.subjects.find({"user_id": user_id}).to_list(200)
    return [clean(s) for s in items]


@api.post("/subjects")
async def create_subject(data: SubjectIn,
                         user_id: str = Depends(current_user_id)):
    profile = await db.profiles.find_one({"user_id": user_id})
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "name": data.name,
        "color": data.color or "other",
        "grade": profile.get("grade") if profile else None,
        "is_active": data.is_active,
        "created_at": now_utc(),
    }
    await db.subjects.insert_one(doc)
    return clean(doc)


@api.patch("/subjects/{subject_id}")
async def update_subject(subject_id: str, data: SubjectIn,
                         user_id: str = Depends(current_user_id)):
    res = await db.subjects.update_one(
        {"id": subject_id, "user_id": user_id},
        {"$set": {"name": data.name, "color": data.color or "other",
                  "is_active": data.is_active}},
    )
    if res.matched_count == 0:
        raise HTTPException(404, "Matéria não encontrada")
    s = await db.subjects.find_one({"id": subject_id, "user_id": user_id})
    return clean(s)


@api.delete("/subjects/{subject_id}")
async def delete_subject(subject_id: str,
                         user_id: str = Depends(current_user_id)):
    await db.subjects.delete_one({"id": subject_id, "user_id": user_id})
    return {"ok": True}


# =========================================================== notebooks ======
class NotebookIn(BaseModel):
    title: str
    subject_id: Optional[str] = None
    description: Optional[str] = ""
    tags: Optional[List[str]] = []
    status: Literal["nao_iniciado", "estudando", "revisar", "dominado"] = "nao_iniciado"


@api.get("/notebooks")
async def list_notebooks(
    user_id: str = Depends(current_user_id),
    subject_id: Optional[str] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    q: Optional[str] = None,
    tag: Optional[str] = None,
):
    query = {"user_id": user_id, "deleted_at": None}
    if subject_id:
        query["subject_id"] = subject_id
    if status_filter:
        query["status"] = status_filter
    if tag:
        query["tags"] = tag
    if q:
        query["title"] = {"$regex": q, "$options": "i"}
    items = await db.notebooks.find(query).sort("updated_at", -1).to_list(500)
    return [clean(n) for n in items]


@api.get("/notebooks/counts")
async def notebook_counts(user_id: str = Depends(current_user_id)):
    pipeline = [
        {"$match": {"user_id": user_id, "deleted_at": None}},
        {"$group": {"_id": "$subject_id", "count": {"$sum": 1}}},
    ]
    out = {}
    async for r in db.notebooks.aggregate(pipeline):
        out[r["_id"] or "_none"] = r["count"]
    return out


@api.post("/notebooks")
async def create_notebook(data: NotebookIn,
                          user_id: str = Depends(current_user_id)):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "subject_id": data.subject_id,
        "title": data.title,
        "description": data.description or "",
        "tags": data.tags or [],
        "status": data.status,
        "deleted_at": None,
        "archived": False,
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    await db.notebooks.insert_one(doc)
    await add_xp(user_id, 10)
    return clean(doc)


@api.get("/notebooks/{nid}")
async def get_notebook(nid: str, user_id: str = Depends(current_user_id)):
    n = await db.notebooks.find_one({"id": nid, "user_id": user_id})
    if not n:
        raise HTTPException(404, "Notebook não encontrado")
    files = await db.source_files.find(
        {"notebook_id": nid, "user_id": user_id}).to_list(200)
    notes = await db.notes.find(
        {"notebook_id": nid, "user_id": user_id}).to_list(200)
    flashcards = await db.flashcards.find(
        {"notebook_id": nid, "user_id": user_id}).to_list(500)
    quizzes = await db.quizzes.find(
        {"notebook_id": nid, "user_id": user_id}).to_list(100)
    return {
        "notebook": clean(n),
        "files": [clean(f) for f in files],
        "notes": [clean(x) for x in notes],
        "flashcards": [clean(x) for x in flashcards],
        "quizzes": [clean(x) for x in quizzes],
    }


@api.patch("/notebooks/{nid}")
async def update_notebook(nid: str, data: NotebookIn,
                          user_id: str = Depends(current_user_id)):
    res = await db.notebooks.update_one(
        {"id": nid, "user_id": user_id},
        {"$set": {**data.dict(exclude_unset=True), "updated_at": now_utc()}},
    )
    if res.matched_count == 0:
        raise HTTPException(404, "Notebook não encontrado")
    n = await db.notebooks.find_one({"id": nid, "user_id": user_id})
    return clean(n)


@api.delete("/notebooks/{nid}")
async def delete_notebook(nid: str, user_id: str = Depends(current_user_id)):
    await db.notebooks.update_one(
        {"id": nid, "user_id": user_id},
        {"$set": {"deleted_at": now_utc()}},
    )
    return {"ok": True}


@api.post("/notebooks/{nid}/duplicate")
async def duplicate_notebook(nid: str, user_id: str = Depends(current_user_id)):
    n = await db.notebooks.find_one({"id": nid, "user_id": user_id})
    if not n:
        raise HTTPException(404, "Notebook não encontrado")
    copy_doc = {**n}
    copy_doc.pop("_id", None)
    copy_doc["id"] = str(uuid.uuid4())
    copy_doc["title"] = n["title"] + " (cópia)"
    copy_doc["created_at"] = now_utc()
    copy_doc["updated_at"] = now_utc()
    await db.notebooks.insert_one(copy_doc)
    return clean(copy_doc)


# ============================================================ source files ==
class SourceFileIn(BaseModel):
    notebook_id: str
    file_name: str
    file_type: Literal["text", "pdf", "image", "audio", "video", "link", "note"]
    mime_type: Optional[str] = None
    file_size: Optional[int] = 0
    base64_data: Optional[str] = None  # only for image/audio/pdf small files
    url: Optional[str] = None  # for link / video
    extracted_text: Optional[str] = ""
    transcript: Optional[str] = ""


@api.post("/source-files")
async def create_source_file(data: SourceFileIn,
                             user_id: str = Depends(current_user_id)):
    nb = await db.notebooks.find_one(
        {"id": data.notebook_id, "user_id": user_id})
    if not nb:
        raise HTTPException(404, "Notebook não encontrado")
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "notebook_id": data.notebook_id,
        "file_name": data.file_name,
        "file_type": data.file_type,
        "mime_type": data.mime_type,
        "file_size": data.file_size or 0,
        "storage_b64": data.base64_data or "",
        "url": data.url,
        "extracted_text": data.extracted_text or "",
        "transcript": data.transcript or "",
        "processing_status": "processed",
        "created_at": now_utc(),
    }
    await db.source_files.insert_one(doc)
    await db.notebooks.update_one(
        {"id": data.notebook_id, "user_id": user_id},
        {"$set": {"updated_at": now_utc()}})
    return clean(doc)


@api.delete("/source-files/{fid}")
async def delete_file(fid: str, user_id: str = Depends(current_user_id)):
    await db.source_files.delete_one({"id": fid, "user_id": user_id})
    return {"ok": True}


@api.post("/source-files/{fid}/transcribe")
async def transcribe_file(fid: str, user_id: str = Depends(current_user_id)):
    f = await db.source_files.find_one({"id": fid, "user_id": user_id})
    if not f:
        raise HTTPException(404, "Arquivo não encontrado")
    if not f.get("storage_b64"):
        raise HTTPException(400, "Arquivo sem dados base64")
    text = await transcribe_audio_base64(f["storage_b64"], f.get("mime_type") or "audio/mp3")
    await db.source_files.update_one(
        {"id": fid, "user_id": user_id},
        {"$set": {"transcript": text, "processing_status": "processed"}},
    )
    return {"transcript": text}


@api.post("/source-files/{fid}/ocr")
async def ocr_file(fid: str, user_id: str = Depends(current_user_id)):
    f = await db.source_files.find_one({"id": fid, "user_id": user_id})
    if not f:
        raise HTTPException(404, "Arquivo não encontrado")
    if not f.get("storage_b64"):
        raise HTTPException(400, "Arquivo sem dados base64")
    text = await ocr_image_base64(
        f["storage_b64"], f.get("mime_type") or "image/png")
    await db.source_files.update_one(
        {"id": fid, "user_id": user_id},
        {"$set": {"extracted_text": text, "processing_status": "processed"}},
    )
    return {"extracted_text": text}


# =========================================================== notes (resumos)
class NoteIn(BaseModel):
    notebook_id: str
    title: Optional[str] = ""
    content: str
    note_type: Literal["resumo", "explicacao", "mapa_mental", "anotacao"] = "anotacao"


@api.post("/notes")
async def create_note(data: NoteIn, user_id: str = Depends(current_user_id)):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "notebook_id": data.notebook_id,
        "title": data.title or "",
        "content": data.content,
        "note_type": data.note_type,
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    await db.notes.insert_one(doc)
    return clean(doc)


@api.delete("/notes/{nid}")
async def delete_note(nid: str, user_id: str = Depends(current_user_id)):
    await db.notes.delete_one({"id": nid, "user_id": user_id})
    return {"ok": True}


# =========================================================== AI generation ==
async def _gather_notebook_text(notebook_id: str, user_id: str) -> str:
    parts: list[str] = []
    nb = await db.notebooks.find_one(
        {"id": notebook_id, "user_id": user_id})
    if nb and nb.get("description"):
        parts.append(nb["description"])
    files = await db.source_files.find(
        {"notebook_id": notebook_id, "user_id": user_id}).to_list(50)
    for f in files:
        if f.get("extracted_text"):
            parts.append(f["extracted_text"])
        if f.get("transcript"):
            parts.append(f["transcript"])
    notes = await db.notes.find(
        {"notebook_id": notebook_id, "user_id": user_id}).to_list(50)
    for n in notes:
        if n.get("content"):
            parts.append(n["content"])
    return "\n\n".join(parts)[:12000]


class AIGenerateIn(BaseModel):
    notebook_id: str
    extra_text: Optional[str] = ""
    style: Optional[str] = "school"  # 'school' | 'enem' | 'simple'
    count: Optional[int] = 8


@api.post("/ai/summary")
async def ai_summary(data: AIGenerateIn,
                     user_id: str = Depends(current_user_id)):
    profile = await db.profiles.find_one({"user_id": user_id})
    text = await _gather_notebook_text(data.notebook_id, user_id)
    if data.extra_text:
        text = (text + "\n\n" + data.extra_text)[:12000]
    if not text.strip():
        raise HTTPException(400, "Adicione conteúdo ao notebook antes de resumir")
    summary = await generate_summary(text, GRADE_LABELS.get(profile.get("grade"), ""))
    note = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "notebook_id": data.notebook_id,
        "title": "Resumo gerado pela IA",
        "content": summary,
        "note_type": "resumo",
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    await db.notes.insert_one(note)
    return clean(note)


@api.post("/ai/explain")
async def ai_explain(data: AIGenerateIn,
                     user_id: str = Depends(current_user_id)):
    profile = await db.profiles.find_one({"user_id": user_id})
    text = await _gather_notebook_text(data.notebook_id, user_id)
    if data.extra_text:
        text += "\n\n" + data.extra_text
    if not text.strip():
        raise HTTPException(400, "Adicione conteúdo ao notebook antes de explicar")
    mode = "enem" if data.style == "enem" else "simple"
    answer = await generate_explanation(
        text, mode, GRADE_LABELS.get(profile.get("grade"), ""))
    note = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "notebook_id": data.notebook_id,
        "title": "Explicação gerada pela IA",
        "content": answer,
        "note_type": "explicacao",
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    await db.notes.insert_one(note)
    return clean(note)


@api.post("/ai/mind-map")
async def ai_mind_map(data: AIGenerateIn,
                      user_id: str = Depends(current_user_id)):
    profile = await db.profiles.find_one({"user_id": user_id})
    text = await _gather_notebook_text(data.notebook_id, user_id)
    if not text.strip():
        raise HTTPException(400, "Adicione conteúdo ao notebook antes")
    out = await generate_mind_map(text, GRADE_LABELS.get(profile.get("grade"), ""))
    note = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "notebook_id": data.notebook_id,
        "title": "Mapa mental gerado pela IA",
        "content": out,
        "note_type": "mapa_mental",
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    await db.notes.insert_one(note)
    return clean(note)


@api.post("/ai/flashcards")
async def ai_flashcards(data: AIGenerateIn,
                        user_id: str = Depends(current_user_id)):
    profile = await db.profiles.find_one({"user_id": user_id})
    nb = await db.notebooks.find_one(
        {"id": data.notebook_id, "user_id": user_id})
    if not nb:
        raise HTTPException(404, "Notebook não encontrado")
    text = await _gather_notebook_text(data.notebook_id, user_id)
    if data.extra_text:
        text += "\n\n" + data.extra_text
    if not text.strip():
        raise HTTPException(400, "Adicione conteúdo ao notebook antes")
    cards = await generate_flashcards(
        text, GRADE_LABELS.get(profile.get("grade"), ""), data.count or 8)
    docs = []
    for c in cards:
        docs.append({
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "notebook_id": data.notebook_id,
            "subject_id": nb.get("subject_id"),
            "front": c["front"],
            "back": c["back"],
            "difficulty": "media",
            "mastery_score": 0,
            "consecutive_correct": 0,
            "next_review_at": now_utc(),
            "created_at": now_utc(),
        })
    if docs:
        await db.flashcards.insert_many(docs)
        await add_xp(user_id, 10)
    return [clean(d) for d in docs]


@api.post("/ai/quiz")
async def ai_quiz(data: AIGenerateIn,
                  user_id: str = Depends(current_user_id)):
    profile = await db.profiles.find_one({"user_id": user_id})
    nb = await db.notebooks.find_one(
        {"id": data.notebook_id, "user_id": user_id})
    if not nb:
        raise HTTPException(404, "Notebook não encontrado")
    text = await _gather_notebook_text(data.notebook_id, user_id)
    if data.extra_text:
        text += "\n\n" + data.extra_text
    if not text.strip():
        raise HTTPException(400, "Adicione conteúdo ao notebook antes")
    questions = await generate_quiz(
        text, GRADE_LABELS.get(profile.get("grade"), ""),
        data.style or "school", data.count or 5)
    quiz_id = str(uuid.uuid4())
    quiz_doc = {
        "id": quiz_id,
        "user_id": user_id,
        "notebook_id": data.notebook_id,
        "subject_id": nb.get("subject_id"),
        "title": f"Quiz - {nb['title']}",
        "style": data.style or "school",
        "created_at": now_utc(),
    }
    await db.quizzes.insert_one(quiz_doc)
    qdocs = []
    for i, q in enumerate(questions):
        qdocs.append({
            "id": str(uuid.uuid4()),
            "quiz_id": quiz_id,
            "user_id": user_id,
            "order": i,
            "question": q["question"],
            "type": "multiple_choice",
            "options": q["options"],
            "correct_index": q["correct_index"],
            "explanation": q["explanation"],
        })
    if qdocs:
        await db.quiz_questions.insert_many(qdocs)
    return {"quiz": clean(quiz_doc), "questions": [clean(q) for q in qdocs]}


# ============================================================ flashcards ====
class FlashcardIn(BaseModel):
    notebook_id: str
    front: str
    back: str


@api.post("/flashcards")
async def create_flashcard(data: FlashcardIn,
                           user_id: str = Depends(current_user_id)):
    nb = await db.notebooks.find_one(
        {"id": data.notebook_id, "user_id": user_id})
    if not nb:
        raise HTTPException(404, "Notebook não encontrado")
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "notebook_id": data.notebook_id,
        "subject_id": nb.get("subject_id"),
        "front": data.front,
        "back": data.back,
        "difficulty": "media",
        "mastery_score": 0,
        "consecutive_correct": 0,
        "next_review_at": now_utc(),
        "created_at": now_utc(),
    }
    await db.flashcards.insert_one(doc)
    await add_xp(user_id, 5)
    return clean(doc)


@api.get("/flashcards")
async def list_flashcards(
    user_id: str = Depends(current_user_id),
    notebook_id: Optional[str] = None,
    due_only: bool = False,
):
    query = {"user_id": user_id}
    if notebook_id:
        query["notebook_id"] = notebook_id
    if due_only:
        query["next_review_at"] = {"$lte": now_utc()}
    items = await db.flashcards.find(query).to_list(1000)
    return [clean(f) for f in items]


@api.delete("/flashcards/{fid}")
async def delete_flashcard(fid: str, user_id: str = Depends(current_user_id)):
    await db.flashcards.delete_one({"id": fid, "user_id": user_id})
    return {"ok": True}


class ReviewIn(BaseModel):
    rating: Literal["nao_sei", "quase", "acertei", "facil"]


@api.post("/flashcards/{fid}/review")
async def review_flashcard(fid: str, data: ReviewIn,
                           user_id: str = Depends(current_user_id)):
    card = await db.flashcards.find_one({"id": fid, "user_id": user_id})
    if not card:
        raise HTTPException(404, "Flashcard não encontrado")
    sched = next_review(
        data.rating,
        int(card.get("mastery_score", 0)),
        int(card.get("consecutive_correct", 0)),
    )
    await db.flashcards.update_one(
        {"id": fid, "user_id": user_id},
        {"$set": {"next_review_at": sched["next_review_at"],
                  "mastery_score": sched["mastery_score"],
                  "consecutive_correct": sched["consecutive_correct"]}},
    )
    await db.review_logs.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "flashcard_id": fid,
        "rating": data.rating,
        "reviewed_at": now_utc(),
        "next_review_at": sched["next_review_at"],
    })
    xp_gain = XP_BY_RATING.get(data.rating, 4)
    progress = await add_xp(user_id, xp_gain)
    streak = await update_streak(user_id)
    return {
        "next_review_at": iso(sched["next_review_at"]),
        "mastery_score": sched["mastery_score"],
        "xp_gained": xp_gain,
        "xp": progress["xp"],
        "level": progress["level"],
        "streak": streak,
    }


# ============================================================ reviews ======
@api.get("/reviews/summary")
async def reviews_summary(user_id: str = Depends(current_user_id)):
    now = now_utc()
    today_start = datetime(now.year, now.month, now.day, tzinfo=timezone.utc)
    end_of_today = today_start + timedelta(days=1)
    overdue = await db.flashcards.count_documents(
        {"user_id": user_id, "next_review_at": {"$lt": today_start}})
    today = await db.flashcards.count_documents(
        {"user_id": user_id,
         "next_review_at": {"$gte": today_start, "$lt": end_of_today}})
    upcoming = await db.flashcards.count_documents(
        {"user_id": user_id, "next_review_at": {"$gte": end_of_today}})
    mastered = await db.flashcards.count_documents(
        {"user_id": user_id, "mastery_score": {"$gte": 80}})
    total = await db.flashcards.count_documents({"user_id": user_id})
    return {
        "overdue": overdue,
        "today": today,
        "upcoming": upcoming,
        "mastered": mastered,
        "total": total,
    }


# ============================================================ quizzes ======
class QuizManualIn(BaseModel):
    notebook_id: str
    title: str
    questions: List[dict]  # [{question, options[], correct_index, explanation}]


@api.post("/quizzes")
async def create_quiz_manual(data: QuizManualIn,
                             user_id: str = Depends(current_user_id)):
    nb = await db.notebooks.find_one(
        {"id": data.notebook_id, "user_id": user_id})
    if not nb:
        raise HTTPException(404, "Notebook não encontrado")
    quiz_id = str(uuid.uuid4())
    quiz_doc = {
        "id": quiz_id,
        "user_id": user_id,
        "notebook_id": data.notebook_id,
        "subject_id": nb.get("subject_id"),
        "title": data.title,
        "style": "manual",
        "created_at": now_utc(),
    }
    await db.quizzes.insert_one(quiz_doc)
    qdocs = []
    for i, q in enumerate(data.questions):
        qdocs.append({
            "id": str(uuid.uuid4()),
            "quiz_id": quiz_id,
            "user_id": user_id,
            "order": i,
            "question": q.get("question", ""),
            "type": "multiple_choice",
            "options": q.get("options", []),
            "correct_index": int(q.get("correct_index", 0)),
            "explanation": q.get("explanation", ""),
        })
    if qdocs:
        await db.quiz_questions.insert_many(qdocs)
    return {"quiz": clean(quiz_doc), "questions": [clean(q) for q in qdocs]}


@api.get("/quizzes/{qid}")
async def get_quiz(qid: str, user_id: str = Depends(current_user_id)):
    q = await db.quizzes.find_one({"id": qid, "user_id": user_id})
    if not q:
        raise HTTPException(404, "Quiz não encontrado")
    questions = await db.quiz_questions.find(
        {"quiz_id": qid, "user_id": user_id}).sort("order", 1).to_list(200)
    return {"quiz": clean(q), "questions": [clean(x) for x in questions]}


@api.delete("/quizzes/{qid}")
async def delete_quiz(qid: str, user_id: str = Depends(current_user_id)):
    await db.quizzes.delete_one({"id": qid, "user_id": user_id})
    await db.quiz_questions.delete_many({"quiz_id": qid, "user_id": user_id})
    await db.quiz_attempts.delete_many({"quiz_id": qid, "user_id": user_id})
    return {"ok": True}


class QuizAttemptIn(BaseModel):
    quiz_id: str
    answers: List[int]  # index per question, in order


@api.post("/quiz-attempts")
async def submit_quiz_attempt(data: QuizAttemptIn,
                              user_id: str = Depends(current_user_id)):
    quiz = await db.quizzes.find_one({"id": data.quiz_id, "user_id": user_id})
    if not quiz:
        raise HTTPException(404, "Quiz não encontrado")
    questions = await db.quiz_questions.find(
        {"quiz_id": data.quiz_id, "user_id": user_id}
    ).sort("order", 1).to_list(200)
    correct = 0
    detail = []
    for i, q in enumerate(questions):
        chosen = data.answers[i] if i < len(data.answers) else -1
        ok = (chosen == q.get("correct_index"))
        if ok:
            correct += 1
        detail.append({
            "question": q["question"],
            "chosen": chosen,
            "correct_index": q.get("correct_index"),
            "is_correct": ok,
            "explanation": q.get("explanation", ""),
            "options": q.get("options", []),
        })
    total = len(questions)
    accuracy = round(correct * 100 / max(1, total))
    attempt = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "quiz_id": data.quiz_id,
        "subject_id": quiz.get("subject_id"),
        "score": correct,
        "total_questions": total,
        "accuracy": accuracy,
        "details": detail,
        "created_at": now_utc(),
    }
    await db.quiz_attempts.insert_one(attempt)
    xp = 20 + correct * 2
    progress = await add_xp(user_id, xp)
    streak = await update_streak(user_id)
    return {
        "attempt": clean(attempt),
        "xp_gained": xp,
        "xp": progress["xp"],
        "level": progress["level"],
        "streak": streak,
    }


@api.get("/quiz-attempts")
async def list_attempts(user_id: str = Depends(current_user_id), limit: int = 50):
    items = await db.quiz_attempts.find({"user_id": user_id}).sort(
        "created_at", -1).to_list(limit)
    return [clean(x) for x in items]


# ============================================================ exams =========
class ExamIn(BaseModel):
    title: str
    subject_id: Optional[str] = None
    exam_type: Literal["prova", "simulado", "trabalho", "apresentacao",
                       "redacao", "recuperacao", "lista"] = "prova"
    date: str  # ISO
    weight: Optional[float] = 1.0
    content: Optional[str] = ""
    notebook_ids: Optional[List[str]] = []
    status: Literal["nao_comecei", "estudando", "pronto",
                    "entregue", "feito"] = "nao_comecei"


@api.get("/exams")
async def list_exams(user_id: str = Depends(current_user_id)):
    items = await db.exams.find({"user_id": user_id}).sort("date", 1).to_list(500)
    return [clean(e) for e in items]


@api.post("/exams")
async def create_exam(data: ExamIn, user_id: str = Depends(current_user_id)):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        **data.dict(),
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    await db.exams.insert_one(doc)
    return clean(doc)


@api.patch("/exams/{eid}")
async def update_exam(eid: str, data: ExamIn,
                      user_id: str = Depends(current_user_id)):
    res = await db.exams.update_one(
        {"id": eid, "user_id": user_id},
        {"$set": {**data.dict(exclude_unset=True), "updated_at": now_utc()}},
    )
    if res.matched_count == 0:
        raise HTTPException(404, "Prova não encontrada")
    e = await db.exams.find_one({"id": eid, "user_id": user_id})
    return clean(e)


@api.delete("/exams/{eid}")
async def delete_exam(eid: str, user_id: str = Depends(current_user_id)):
    await db.exams.delete_one({"id": eid, "user_id": user_id})
    await db.study_blocks.delete_many({"user_id": user_id, "exam_id": eid})
    return {"ok": True}


@api.post("/exams/{eid}/auto-plan")
async def auto_plan_exam(eid: str, user_id: str = Depends(current_user_id)):
    exam = await db.exams.find_one({"id": eid, "user_id": user_id})
    if not exam:
        raise HTTPException(404, "Prova não encontrada")
    profile = await db.profiles.find_one({"user_id": user_id})
    grade_label = GRADE_LABELS.get(profile.get("grade"), "")
    subject = None
    if exam.get("subject_id"):
        subject = await db.subjects.find_one(
            {"id": exam["subject_id"], "user_id": user_id})
    plan_data = {
        "tipo": "prova",
        "titulo": exam["title"],
        "data_prova": exam["date"],
        "conteudo": exam.get("content", ""),
        "materia": subject["name"] if subject else "Geral",
        "serie": grade_label,
        "horas_disponiveis": profile.get("weekly_hours", 5),
        "materias_dificeis": profile.get("difficult_subjects", []),
    }
    blocks = await generate_study_plan(plan_data)
    base = datetime.now(timezone.utc)
    docs = []
    for b in blocks:
        offset = int(b.get("day_offset", 0))
        start = base.replace(hour=18, minute=0, second=0, microsecond=0) \
            + timedelta(days=offset)
        end = start + timedelta(minutes=int(b.get("duration_min", 30)))
        docs.append({
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "exam_id": eid,
            "subject_id": exam.get("subject_id"),
            "notebook_id": None,
            "title": b.get("title", "Estudo"),
            "activity_type": b.get("activity_type", "ler"),
            "start_time": start,
            "end_time": end,
            "status": "pendente",
            "priority": "alta",
            "notes": b.get("notes", ""),
            "created_at": now_utc(),
            "updated_at": now_utc(),
        })
    if docs:
        await db.study_blocks.insert_many(docs)
    return [clean(d) for d in docs]


# ===================================================== study calendar ======
class StudyBlockIn(BaseModel):
    title: str
    subject_id: Optional[str] = None
    notebook_id: Optional[str] = None
    exam_id: Optional[str] = None
    activity_type: Literal["ler", "exercicios", "flashcards", "quiz",
                           "revisao", "redacao", "simulado", "trabalho"] = "ler"
    start_time: str  # iso
    end_time: str  # iso
    priority: Literal["baixa", "media", "alta"] = "media"
    notes: Optional[str] = ""
    status: Literal["pendente", "concluido", "perdido"] = "pendente"


@api.get("/study-blocks")
async def list_blocks(
    user_id: str = Depends(current_user_id),
    start: Optional[str] = None,
    end: Optional[str] = None,
):
    query: dict = {"user_id": user_id}
    if start or end:
        rng = {}
        if start:
            rng["$gte"] = datetime.fromisoformat(start.replace("Z", "+00:00"))
        if end:
            rng["$lte"] = datetime.fromisoformat(end.replace("Z", "+00:00"))
        query["start_time"] = rng
    items = await db.study_blocks.find(query).sort("start_time", 1).to_list(500)
    return [clean(b) for b in items]


@api.post("/study-blocks")
async def create_block(data: StudyBlockIn,
                       user_id: str = Depends(current_user_id)):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        **data.dict(),
    }
    doc["start_time"] = datetime.fromisoformat(
        data.start_time.replace("Z", "+00:00"))
    doc["end_time"] = datetime.fromisoformat(
        data.end_time.replace("Z", "+00:00"))
    doc["created_at"] = now_utc()
    doc["updated_at"] = now_utc()
    await db.study_blocks.insert_one(doc)
    return clean(doc)


@api.patch("/study-blocks/{bid}")
async def update_block(bid: str, data: StudyBlockIn,
                       user_id: str = Depends(current_user_id)):
    payload = data.dict(exclude_unset=True)
    if "start_time" in payload:
        payload["start_time"] = datetime.fromisoformat(
            payload["start_time"].replace("Z", "+00:00"))
    if "end_time" in payload:
        payload["end_time"] = datetime.fromisoformat(
            payload["end_time"].replace("Z", "+00:00"))
    payload["updated_at"] = now_utc()
    res = await db.study_blocks.update_one(
        {"id": bid, "user_id": user_id}, {"$set": payload})
    if res.matched_count == 0:
        raise HTTPException(404, "Bloco não encontrado")
    b = await db.study_blocks.find_one({"id": bid, "user_id": user_id})
    return clean(b)


@api.delete("/study-blocks/{bid}")
async def delete_block(bid: str, user_id: str = Depends(current_user_id)):
    await db.study_blocks.delete_one({"id": bid, "user_id": user_id})
    return {"ok": True}


@api.post("/study-blocks/{bid}/complete")
async def complete_block(bid: str, user_id: str = Depends(current_user_id)):
    res = await db.study_blocks.update_one(
        {"id": bid, "user_id": user_id},
        {"$set": {"status": "concluido", "updated_at": now_utc()}})
    if res.matched_count == 0:
        raise HTTPException(404, "Bloco não encontrado")
    progress = await add_xp(user_id, 30)
    streak = await update_streak(user_id)
    return {"ok": True, "xp": progress["xp"], "level": progress["level"],
            "streak": streak}


@api.post("/study-blocks/generate-week")
async def generate_week(user_id: str = Depends(current_user_id)):
    profile = await db.profiles.find_one({"user_id": user_id})
    subjects = await db.subjects.find(
        {"user_id": user_id, "is_active": True}).to_list(50)
    exams = await db.exams.find({"user_id": user_id}).sort("date", 1).to_list(20)
    plan_data = {
        "tipo": "semana",
        "serie": GRADE_LABELS.get(profile.get("grade"), ""),
        "objetivo": profile.get("goal"),
        "horas_disponiveis": profile.get("weekly_hours", 5),
        "materias": [s["name"] for s in subjects],
        "materias_dificeis": profile.get("difficult_subjects", []),
        "provas_proximas": [
            {"titulo": e["title"], "data": e["date"]} for e in exams[:5]
        ],
    }
    blocks = await generate_study_plan(plan_data)
    base = datetime.now(timezone.utc).replace(
        hour=18, minute=0, second=0, microsecond=0)
    docs = []
    sub_by_name = {s["name"].lower(): s for s in subjects}
    for b in blocks:
        offset = int(b.get("day_offset", 0))
        start = base + timedelta(days=offset)
        end = start + timedelta(minutes=int(b.get("duration_min", 45)))
        sname = (b.get("subject_name") or "").lower()
        sub = sub_by_name.get(sname)
        docs.append({
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "subject_id": sub["id"] if sub else None,
            "notebook_id": None,
            "exam_id": None,
            "title": b.get("title", "Estudo"),
            "activity_type": b.get("activity_type", "ler"),
            "start_time": start,
            "end_time": end,
            "status": "pendente",
            "priority": "media",
            "notes": b.get("notes", ""),
            "created_at": now_utc(),
            "updated_at": now_utc(),
        })
    if docs:
        await db.study_blocks.insert_many(docs)
    return [clean(d) for d in docs]


# ============================================================== mentor =====
class MentorMessageIn(BaseModel):
    conversation_id: Optional[str] = None
    text: str


async def _build_student_context(user_id: str) -> str:
    profile = await db.profiles.find_one({"user_id": user_id})
    if not profile:
        return ""
    subjects = await db.subjects.find(
        {"user_id": user_id, "is_active": True}).to_list(50)
    notebooks = await db.notebooks.find(
        {"user_id": user_id, "deleted_at": None}).to_list(50)
    exams = await db.exams.find(
        {"user_id": user_id}).sort("date", 1).to_list(10)
    overdue = await db.flashcards.count_documents(
        {"user_id": user_id, "next_review_at": {"$lt": now_utc()}})
    attempts = await db.quiz_attempts.find(
        {"user_id": user_id}).sort("created_at", -1).to_list(5)

    lines = [
        f"Nome: {profile.get('name')}",
        f"Série: {GRADE_LABELS.get(profile.get('grade'), profile.get('grade'))}",
        f"Escola: {profile.get('school') or 'não informada'}",
        f"Objetivo principal: {profile.get('goal') or 'não definido'}",
        f"Horas disponíveis por semana: {profile.get('weekly_hours', 0)}",
        f"XP atual: {profile.get('xp', 0)} | Nível: {profile.get('level', 1)} | "
        f"Streak: {profile.get('streak', 0)} dias",
        f"Matérias favoritas: {', '.join(profile.get('favorite_subjects', [])) or '—'}",
        f"Matérias com dificuldade: "
        f"{', '.join(profile.get('difficult_subjects', [])) or '—'}",
        f"Matérias ativas: {', '.join(s['name'] for s in subjects) or '—'}",
        f"Notebooks ({len(notebooks)}): " +
        ", ".join(n["title"] for n in notebooks[:10]),
        f"Flashcards atrasados: {overdue}",
    ]
    if exams:
        lines.append("Próximas provas/trabalhos:")
        for e in exams[:5]:
            lines.append(f" - {e['title']} ({e.get('exam_type','prova')}) "
                         f"em {e.get('date','?')} - status {e.get('status')}")
    if attempts:
        lines.append("Últimos quizzes:")
        for a in attempts:
            lines.append(f" - acurácia {a.get('accuracy',0)}% "
                         f"({a.get('score',0)}/{a.get('total_questions',0)})")
    return "\n".join(lines)


@api.get("/mentor/conversations")
async def list_conversations(user_id: str = Depends(current_user_id)):
    items = await db.mentor_conversations.find(
        {"user_id": user_id}).sort("updated_at", -1).to_list(50)
    return [clean(c) for c in items]


@api.get("/mentor/conversations/{cid}")
async def get_conversation(cid: str,
                           user_id: str = Depends(current_user_id)):
    conv = await db.mentor_conversations.find_one(
        {"id": cid, "user_id": user_id})
    if not conv:
        raise HTTPException(404, "Conversa não encontrada")
    msgs = await db.mentor_messages.find(
        {"conversation_id": cid, "user_id": user_id}
    ).sort("created_at", 1).to_list(500)
    return {"conversation": clean(conv), "messages": [clean(m) for m in msgs]}


@api.post("/mentor/message")
async def mentor_send(data: MentorMessageIn,
                      user_id: str = Depends(current_user_id)):
    profile = await db.profiles.find_one({"user_id": user_id})
    cid = data.conversation_id
    if not cid:
        cid = str(uuid.uuid4())
        await db.mentor_conversations.insert_one({
            "id": cid,
            "user_id": user_id,
            "title": data.text[:60],
            "created_at": now_utc(),
            "updated_at": now_utc(),
        })
    # store user message
    await db.mentor_messages.insert_one({
        "id": str(uuid.uuid4()),
        "conversation_id": cid,
        "user_id": user_id,
        "role": "user",
        "content": data.text,
        "created_at": now_utc(),
    })
    history_docs = await db.mentor_messages.find(
        {"conversation_id": cid, "user_id": user_id}
    ).sort("created_at", 1).to_list(200)
    history = [{"role": m["role"], "content": m["content"]}
               for m in history_docs[:-1]]  # exclude latest user msg
    ctx = await _build_student_context(user_id)
    reply = await mentor_reply(
        cid, ctx, history, data.text,
        profile.get("tutor_style") if profile else "Professor paciente",
    )
    msg_doc = {
        "id": str(uuid.uuid4()),
        "conversation_id": cid,
        "user_id": user_id,
        "role": "assistant",
        "content": reply,
        "created_at": now_utc(),
    }
    await db.mentor_messages.insert_one(msg_doc)
    await db.mentor_conversations.update_one(
        {"id": cid, "user_id": user_id},
        {"$set": {"updated_at": now_utc()}},
    )
    return {"conversation_id": cid, "reply": reply, "message": clean(msg_doc)}


@api.delete("/mentor/conversations/{cid}")
async def delete_conversation(cid: str,
                              user_id: str = Depends(current_user_id)):
    await db.mentor_conversations.delete_one({"id": cid, "user_id": user_id})
    await db.mentor_messages.delete_many(
        {"conversation_id": cid, "user_id": user_id})
    return {"ok": True}


# ============================================================== essays =====
class EssayIn(BaseModel):
    title: str
    theme: str
    content: Optional[str] = ""
    intro: Optional[str] = ""
    development: Optional[str] = ""
    conclusion: Optional[str] = ""
    repertoire: Optional[List[str]] = []
    status: Literal["rascunho", "concluida", "corrigida"] = "rascunho"


@api.get("/essays")
async def list_essays(user_id: str = Depends(current_user_id)):
    items = await db.essays.find({"user_id": user_id}).sort(
        "updated_at", -1).to_list(200)
    return [clean(e) for e in items]


@api.post("/essays")
async def create_essay(data: EssayIn,
                       user_id: str = Depends(current_user_id)):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        **data.dict(),
        "feedback": None,
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    await db.essays.insert_one(doc)
    return clean(doc)


@api.get("/essays/{eid}")
async def get_essay(eid: str, user_id: str = Depends(current_user_id)):
    e = await db.essays.find_one({"id": eid, "user_id": user_id})
    if not e:
        raise HTTPException(404, "Redação não encontrada")
    return clean(e)


@api.patch("/essays/{eid}")
async def update_essay(eid: str, data: EssayIn,
                       user_id: str = Depends(current_user_id)):
    res = await db.essays.update_one(
        {"id": eid, "user_id": user_id},
        {"$set": {**data.dict(exclude_unset=True), "updated_at": now_utc()}},
    )
    if res.matched_count == 0:
        raise HTTPException(404, "Redação não encontrada")
    e = await db.essays.find_one({"id": eid, "user_id": user_id})
    return clean(e)


@api.delete("/essays/{eid}")
async def delete_essay(eid: str, user_id: str = Depends(current_user_id)):
    await db.essays.delete_one({"id": eid, "user_id": user_id})
    return {"ok": True}


@api.post("/essays/{eid}/correct")
async def correct_essay_route(eid: str,
                              user_id: str = Depends(current_user_id)):
    e = await db.essays.find_one({"id": eid, "user_id": user_id})
    if not e:
        raise HTTPException(404, "Redação não encontrada")
    text = "\n".join(filter(None, [
        e.get("intro"), e.get("development"), e.get("conclusion"),
        e.get("content")]))
    profile = await db.profiles.find_one({"user_id": user_id})
    feedback = await correct_essay(
        e.get("theme", ""), text,
        GRADE_LABELS.get(profile.get("grade"), ""),
    )
    await db.essays.update_one(
        {"id": eid, "user_id": user_id},
        {"$set": {"feedback": feedback, "status": "corrigida",
                  "updated_at": now_utc()}},
    )
    return feedback


# ========================================================= dashboard =======
@api.get("/dashboard")
async def dashboard(user_id: str = Depends(current_user_id)):
    profile = await db.profiles.find_one({"user_id": user_id})
    if not profile:
        raise HTTPException(404, "Perfil não encontrado")
    now = now_utc()
    today_start = datetime(now.year, now.month, now.day, tzinfo=timezone.utc)
    end_today = today_start + timedelta(days=1)

    # tasks today
    tasks_today = await db.study_blocks.find(
        {"user_id": user_id,
         "start_time": {"$gte": today_start, "$lt": end_today}}
    ).sort("start_time", 1).to_list(50)

    # exams next 14d
    exams = await db.exams.find(
        {"user_id": user_id}).sort("date", 1).to_list(20)
    upcoming_exams = []
    for e in exams:
        try:
            d = datetime.fromisoformat(e["date"].replace("Z", "+00:00"))
            if d >= today_start:
                upcoming_exams.append(clean(e))
        except Exception:
            upcoming_exams.append(clean(e))
    upcoming_exams = upcoming_exams[:5]

    overdue_reviews = await db.flashcards.count_documents(
        {"user_id": user_id, "next_review_at": {"$lt": today_start}})
    today_reviews = await db.flashcards.count_documents(
        {"user_id": user_id,
         "next_review_at": {"$gte": today_start, "$lt": end_today}})

    recent_notebooks = await db.notebooks.find(
        {"user_id": user_id, "deleted_at": None}
    ).sort("updated_at", -1).to_list(6)

    # weak/strong subjects from quiz attempts (last 30d)
    cutoff = now - timedelta(days=30)
    pipeline = [
        {"$match": {"user_id": user_id, "created_at": {"$gte": cutoff}}},
        {"$group": {
            "_id": "$subject_id",
            "avg": {"$avg": "$accuracy"},
            "count": {"$sum": 1},
        }},
    ]
    by_subject = []
    async for r in db.quiz_attempts.aggregate(pipeline):
        if not r["_id"]:
            continue
        subj = await db.subjects.find_one(
            {"id": r["_id"], "user_id": user_id})
        if not subj:
            continue
        by_subject.append({
            "subject_id": r["_id"],
            "subject_name": subj["name"],
            "color": subj.get("color"),
            "avg_accuracy": round(r["avg"]),
            "attempts": r["count"],
        })
    by_subject.sort(key=lambda x: x["avg_accuracy"])
    weak = by_subject[:3]
    strong = list(reversed(by_subject))[:3]

    # AI suggestion (cheap heuristic; mentor handles deep stuff)
    suggestion = ""
    if overdue_reviews > 0:
        suggestion = (f"Você tem {overdue_reviews} flashcards atrasados. "
                      "Comece com 10 minutos de revisão hoje.")
    elif upcoming_exams:
        ex = upcoming_exams[0]
        suggestion = (f"Sua próxima prova é \"{ex['title']}\". "
                      "Que tal gerar um plano de estudos para ela?")
    elif weak:
        suggestion = (f"Sua maior dificuldade hoje é {weak[0]['subject_name']}. "
                      "Faça um quiz de 5 questões para destravar.")
    else:
        suggestion = "Crie seu primeiro notebook e adicione um material para começar!"

    return {
        "profile": clean(profile),
        "tasks_today": [clean(t) for t in tasks_today],
        "upcoming_exams": upcoming_exams,
        "overdue_reviews": overdue_reviews,
        "today_reviews": today_reviews,
        "recent_notebooks": [clean(n) for n in recent_notebooks],
        "weak_subjects": weak,
        "strong_subjects": strong,
        "ai_suggestion": suggestion,
    }


# ========================================================= analytics =======
@api.get("/analytics")
async def analytics(user_id: str = Depends(current_user_id)):
    profile = await db.profiles.find_one({"user_id": user_id})
    flash_total = await db.flashcards.count_documents({"user_id": user_id})
    flash_mastered = await db.flashcards.count_documents(
        {"user_id": user_id, "mastery_score": {"$gte": 80}})
    reviews_done = await db.review_logs.count_documents({"user_id": user_id})
    quiz_count = await db.quiz_attempts.count_documents({"user_id": user_id})
    pipeline = [
        {"$match": {"user_id": user_id}},
        {"$group": {"_id": "$subject_id",
                    "avg": {"$avg": "$accuracy"},
                    "count": {"$sum": 1}}},
    ]
    rows = []
    async for r in db.quiz_attempts.aggregate(pipeline):
        if not r["_id"]:
            continue
        subj = await db.subjects.find_one({"id": r["_id"], "user_id": user_id})
        if subj:
            rows.append({
                "subject_id": r["_id"],
                "subject_name": subj["name"],
                "avg_accuracy": round(r["avg"]),
                "attempts": r["count"],
                "color": subj.get("color"),
            })
    blocks_done = await db.study_blocks.count_documents(
        {"user_id": user_id, "status": "concluido"})
    return {
        "xp": int(profile.get("xp", 0)) if profile else 0,
        "level": int(profile.get("level", 1)) if profile else 1,
        "streak": int(profile.get("streak", 0)) if profile else 0,
        "flashcards_total": flash_total,
        "flashcards_mastered": flash_mastered,
        "reviews_done": reviews_done,
        "quiz_attempts": quiz_count,
        "blocks_done": blocks_done,
        "by_subject": rows,
    }


# ============================================================ mount =========
app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown():
    client.close()
