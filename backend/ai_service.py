"""AI service wrapper around emergentintegrations.

Uses Claude Sonnet 4.5 by default for chat / generation.
Falls back gracefully if EMERGENT_LLM_KEY is missing.
"""
import json
import logging
import os
import re
import uuid
from typing import List, Optional

from emergentintegrations.llm.chat import LlmChat, UserMessage

logger = logging.getLogger(__name__)

DEFAULT_MODEL = ("anthropic", "claude-sonnet-4-5-20250929")
EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY", "")


def _new_chat(session_id: str, system_message: str) -> Optional[LlmChat]:
    if not EMERGENT_KEY:
        return None
    chat = LlmChat(
        api_key=EMERGENT_KEY,
        session_id=session_id,
        system_message=system_message,
    ).with_model(*DEFAULT_MODEL)
    return chat


async def chat_once(system_message: str, user_text: str) -> str:
    """Single-turn helper that creates a fresh session every call."""
    chat = _new_chat(str(uuid.uuid4()), system_message)
    if chat is None:
        return "[IA indisponível: configure EMERGENT_LLM_KEY no servidor.]"
    try:
        return await chat.send_message(UserMessage(text=user_text))
    except Exception as exc:  # noqa: BLE001
        logger.exception("AI chat_once failed")
        return f"[Erro ao consultar IA: {exc}]"


async def mentor_reply(
    session_id: str,
    student_context: str,
    history: List[dict],
    user_text: str,
    tutor_style: str = "Professor paciente",
) -> str:
    """Multi-turn mentor with a per-conversation session id.

    history: list of {role: 'user'|'assistant', content: str}
    """
    system = f"""Você é o Mentor Escolar AI do app Estuda+ AI, um tutor brasileiro \
para estudantes do 9º ano e ensino médio (14-18 anos). Estilo: {tutor_style}.

Regras:
- Sempre responda em português do Brasil.
- Seja motivador, claro e use linguagem que adolescente entende, sem ser infantil.
- Use os dados reais do aluno abaixo. NÃO invente notas, provas ou matérias que \
não estejam listados. Se faltar dado, peça para o aluno cadastrar.
- Sugestões devem ser práticas e específicas (ex: "faça 25 min de revisão e 10 \
questões de Biologia hoje").
- Quando explicar conteúdo, adapte a profundidade à série do aluno.
- Para alunos de ensino médio, conecte com ENEM/vestibular quando fizer sentido.

Dados do aluno:
{student_context}
"""
    chat = _new_chat(session_id, system)
    if chat is None:
        return ("[Mentor IA indisponível: o servidor precisa da chave EMERGENT_LLM_KEY. "
                "Avise seu responsável técnico.]")
    try:
        # Replay history so the model has full context
        for msg in history[-10:]:  # cap context
            if msg.get("role") == "user":
                await chat.send_message(UserMessage(text=msg["content"]))
            # assistant messages are reconstructed by the library via session id
        return await chat.send_message(UserMessage(text=user_text))
    except Exception as exc:  # noqa: BLE001
        logger.exception("mentor_reply failed")
        return f"[Erro do Mentor IA: {exc}]"


def _extract_json(text: str):
    """Best-effort JSON extraction from LLM output."""
    text = text.strip()
    # strip code fences
    fence = re.search(r"```(?:json)?\s*(.*?)\s*```", text, re.DOTALL)
    if fence:
        text = fence.group(1)
    # find first { or [
    start_obj = text.find("{")
    start_arr = text.find("[")
    starts = [s for s in [start_obj, start_arr] if s != -1]
    if not starts:
        raise ValueError("No JSON in response")
    start = min(starts)
    text = text[start:]
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        # try to trim trailing junk
        for end in range(len(text), 0, -1):
            try:
                return json.loads(text[:end])
            except json.JSONDecodeError:
                continue
        raise


async def generate_summary(content: str, grade: str) -> str:
    system = (
        "Você é um tutor brasileiro. Crie resumos claros, organizados em tópicos, "
        "para alunos do ensino fundamental/médio. Use markdown simples (##, -, **)."
    )
    prompt = (
        f"Aluno está no(a) {grade}. Resuma o conteúdo a seguir em formato de "
        f"estudo, destacando ideias principais, definições e exemplos. "
        f"Conteúdo:\n\n{content[:8000]}"
    )
    return await chat_once(system, prompt)


async def generate_explanation(content: str, mode: str, grade: str) -> str:
    """mode: 'simple' | 'enem'"""
    if mode == "enem":
        sys = ("Você é um professor preparador de ENEM. Explique de forma "
               "conectada com competências do ENEM e exemplos de questões.")
    else:
        sys = ("Você é um professor que explica de um jeito muito simples, "
               "como se o aluno estivesse no 9º ano. Use analogias do dia a dia.")
    prompt = f"Aluno: {grade}.\nExplique este conteúdo:\n\n{content[:8000]}"
    return await chat_once(sys, prompt)


async def generate_flashcards(content: str, grade: str, count: int = 8) -> list:
    sys = (
        "Você gera flashcards de estudo em JSON. Responda APENAS com um array JSON "
        "no formato: [{\"front\":\"pergunta\",\"back\":\"resposta\"}]. Sem markdown."
    )
    prompt = (
        f"Crie {count} flashcards bons para um aluno do(a) {grade}. "
        f"Frente = pergunta curta, verso = resposta clara e completa.\n"
        f"Conteúdo base:\n{content[:6000]}"
    )
    for attempt in range(2):
        raw = await chat_once(sys, prompt)
        try:
            data = _extract_json(raw)
            if isinstance(data, list) and data:
                return [{"front": str(d.get("front", "")), "back": str(d.get("back", ""))}
                        for d in data if d.get("front") and d.get("back")]
        except Exception:
            logger.exception("flashcard JSON parse failed (attempt %d); raw=%s",
                             attempt + 1, raw[:300])
    return []


async def generate_quiz(content: str, grade: str, style: str = "school",
                        count: int = 5) -> list:
    style_text = ("Use estilo ENEM (questões contextualizadas com texto-base curto)"
                  if style == "enem" else "Use estilo de prova escolar (objetivo).")
    sys = (
        "Você gera questões em JSON. Responda APENAS com um array JSON: "
        "[{\"question\":str,\"options\":[str,str,str,str],\"correct_index\":int,"
        "\"explanation\":str}]. Sem markdown."
    )
    prompt = (
        f"Aluno: {grade}. {style_text} Gere {count} questões de múltipla escolha "
        f"(4 alternativas) com base em:\n{content[:6000]}"
    )
    raw = await chat_once(sys, prompt)
    try:
        data = _extract_json(raw)
        out = []
        if isinstance(data, list):
            for q in data:
                opts = q.get("options") or []
                if len(opts) < 2:
                    continue
                out.append({
                    "question": str(q.get("question", "")),
                    "options": [str(o) for o in opts],
                    "correct_index": int(q.get("correct_index", 0)),
                    "explanation": str(q.get("explanation", "")),
                })
            return out
    except Exception:
        logger.exception("quiz JSON parse failed; raw=%s", raw[:300])
    return []


async def generate_mind_map(content: str, grade: str) -> str:
    sys = ("Você cria mapas mentais em texto markdown indentado, usando '-' para "
           "ramos e sub-ramos. Sem outras explicações.")
    prompt = (f"Aluno: {grade}. Crie um mapa mental hierárquico com 3-4 níveis "
              f"sobre:\n{content[:6000]}")
    return await chat_once(sys, prompt)


async def generate_study_plan(prompt_data: dict) -> list:
    """Generates a list of study blocks for a date range or for a coming exam."""
    sys = (
        "Você cria planos de estudo. Responda APENAS com array JSON: "
        "[{\"day_offset\":int,\"title\":str,\"subject_name\":str,"
        "\"activity_type\":str,\"duration_min\":int,\"notes\":str}]. "
        "activity_type ∈ ['ler','exercicios','flashcards','quiz','revisao','redacao','simulado']."
    )
    prompt = (
        f"Crie um plano para o aluno. Dados: {json.dumps(prompt_data, ensure_ascii=False)}. "
        f"day_offset 0 = hoje. Foque nas matérias fracas e provas próximas."
    )
    raw = await chat_once(sys, prompt)
    try:
        data = _extract_json(raw)
        if isinstance(data, list):
            return data
    except Exception:
        logger.exception("plan JSON parse failed; raw=%s", raw[:300])
    return []


async def correct_essay(theme: str, text: str, grade: str) -> dict:
    sys = (
        "Você é corretor de redação. Responda APENAS com JSON: "
        "{\"competencias\":[{\"nome\":str,\"nota\":int,\"comentario\":str}],"
        "\"nota_total\":int,\"pontos_fortes\":[str],\"pontos_fracos\":[str],"
        "\"sugestoes\":[str]}. Use escala ENEM 0-200 por competência se ensino médio, "
        "ou 0-10 se 9º ano."
    )
    prompt = (
        f"Aluno: {grade}. Tema: {theme}.\n\nRedação:\n{text[:6000]}\n\n"
        f"Faça correção construtiva."
    )
    raw = await chat_once(sys, prompt)
    try:
        return _extract_json(raw)
    except Exception:
        return {"erro": "Não foi possível corrigir agora", "raw": raw[:500]}


async def transcribe_audio_base64(audio_b64: str, mime: str) -> str:
    """Whisper-1 via emergentintegrations OpenAI provider.

    Note: file upload audio support depends on library. Returns placeholder
    if integration unavailable so the app keeps working with manual entry.
    """
    if not EMERGENT_KEY:
        return ""
    try:
        # The emergentintegrations library focuses on chat. For audio,
        # we use OpenAI directly via the same key.
        import base64
        import io

        from openai import AsyncOpenAI

        # Emergent key is OpenAI-compatible for whisper through the gateway
        client = AsyncOpenAI(
            api_key=EMERGENT_KEY,
            base_url="https://integrations.emergentagent.com/llm",
        )
        raw = base64.b64decode(audio_b64)
        # determine extension
        ext = "m4a"
        if "wav" in mime:
            ext = "wav"
        elif "mp3" in mime or "mpeg" in mime:
            ext = "mp3"
        elif "ogg" in mime:
            ext = "ogg"
        bio = io.BytesIO(raw)
        bio.name = f"audio.{ext}"
        resp = await client.audio.transcriptions.create(
            model="whisper-1", file=bio, response_format="text"
        )
        return str(resp)
    except Exception as exc:  # noqa: BLE001
        logger.exception("audio transcription failed")
        return f"[Transcrição automática indisponível: {exc}]"


async def ocr_image_base64(image_b64: str, mime: str = "image/png") -> str:
    """OCR using GPT-4o vision via emergentintegrations chat.

    We send a base64 data URL prompt asking the model to extract text only.
    """
    if not EMERGENT_KEY:
        return ""
    try:
        # Use OpenAI directly for vision (emergentintegrations chat library
        # supports text only in basic mode). Fall back to text prompt if
        # vision fails.
        from openai import AsyncOpenAI

        client = AsyncOpenAI(
            api_key=EMERGENT_KEY,
            base_url="https://integrations.emergentagent.com/llm",
        )
        data_url = f"data:{mime};base64,{image_b64}"
        resp = await client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{
                "role": "user",
                "content": [
                    {"type": "text", "text": (
                        "Extraia TODO o texto visível desta imagem em português. "
                        "Mantenha quebras de linha. Sem comentários adicionais.")},
                    {"type": "image_url", "image_url": {"url": data_url}},
                ],
            }],
            max_tokens=2000,
        )
        return resp.choices[0].message.content or ""
    except Exception as exc:  # noqa: BLE001
        logger.exception("OCR failed")
        return f"[OCR automático indisponível: {exc}]"
