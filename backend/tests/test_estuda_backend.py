"""Estuda+ AI backend integration tests."""
import time
import uuid
import pytest


# -------- Health
def test_health(session, base_url):
    r = session.get(f"{base_url}/api/", timeout=10)
    assert r.status_code == 200
    assert r.json().get("status") == "ok"


# -------- Auth
def test_auth_me(session, base_url, auth):
    r = session.get(f"{base_url}/api/auth/me", headers=auth["headers"], timeout=15)
    assert r.status_code == 200
    j = r.json()
    assert j["email"].lower() == auth["email"].lower()
    assert j["grade"] == "1em"
    assert "_id" not in j


def test_login(session, base_url, auth):
    r = session.post(f"{base_url}/api/auth/login",
                     json={"email": auth["email"], "password": "senha123"},
                     timeout=15)
    assert r.status_code == 200
    assert "access_token" in r.json()


def test_login_invalid(session, base_url):
    r = session.post(f"{base_url}/api/auth/login",
                     json={"email": "nope_xyz@nope.com", "password": "senha123"},
                     timeout=15)
    assert r.status_code == 401


def test_signup_duplicate(session, base_url, auth):
    r = session.post(f"{base_url}/api/auth/signup",
                     json={"email": auth["email"], "password": "senha123",
                           "name": "x", "grade": "1em"}, timeout=15)
    assert r.status_code == 400


# -------- Subjects
def test_subjects_seeded(session, base_url, auth):
    r = session.get(f"{base_url}/api/subjects", headers=auth["headers"], timeout=15)
    assert r.status_code == 200
    items = r.json()
    # 1em -> 14 default subjects
    assert len(items) >= 10
    assert all("_id" not in s for s in items)
    names = [s["name"] for s in items]
    assert "Matemática" in names


# -------- Dashboard
def test_dashboard(session, base_url, auth):
    r = session.get(f"{base_url}/api/dashboard", headers=auth["headers"], timeout=15)
    assert r.status_code == 200
    d = r.json()
    for key in ["profile", "tasks_today", "upcoming_exams", "overdue_reviews",
                "recent_notebooks", "ai_suggestion"]:
        assert key in d


# -------- Notebooks (CRUD)
@pytest.fixture(scope="module")
def notebook_ctx(session, base_url, auth):
    # pick first subject id
    subs = session.get(f"{base_url}/api/subjects", headers=auth["headers"]).json()
    sub_id = subs[0]["id"]
    r = session.post(f"{base_url}/api/notebooks", headers=auth["headers"],
                     json={"title": "TEST_Funções",
                           "subject_id": sub_id,
                           "description": (
                               "Função do 1º grau f(x)=ax+b. Coeficiente angular "
                               "indica inclinação. Coeficiente linear é o ponto "
                               "de intersecção com eixo y. A raiz é o valor de x "
                               "para o qual f(x)=0."),
                           "tags": ["matematica"],
                           "status": "estudando"})
    assert r.status_code == 200, r.text
    nb = r.json()
    yield {"notebook": nb, "subject_id": sub_id}


def test_notebook_persists(session, base_url, auth, notebook_ctx):
    nid = notebook_ctx["notebook"]["id"]
    r = session.get(f"{base_url}/api/notebooks/{nid}", headers=auth["headers"], timeout=15)
    assert r.status_code == 200
    j = r.json()
    assert j["notebook"]["title"] == "TEST_Funções"


def test_notebooks_filters(session, base_url, auth, notebook_ctx):
    sub_id = notebook_ctx["subject_id"]
    r = session.get(f"{base_url}/api/notebooks?subject_id={sub_id}",
                    headers=auth["headers"], timeout=15)
    assert r.status_code == 200
    assert len(r.json()) >= 1
    r2 = session.get(f"{base_url}/api/notebooks?status=estudando",
                     headers=auth["headers"], timeout=15)
    assert r2.status_code == 200
    r3 = session.get(f"{base_url}/api/notebooks?q=Funç",
                     headers=auth["headers"], timeout=15)
    assert r3.status_code == 200
    assert any(n["title"] == "TEST_Funções" for n in r3.json())


# -------- Source files (text only)
def test_source_file_text(session, base_url, auth, notebook_ctx):
    nid = notebook_ctx["notebook"]["id"]
    r = session.post(f"{base_url}/api/source-files", headers=auth["headers"],
                     json={"notebook_id": nid, "file_name": "anotacoes.txt",
                           "file_type": "text",
                           "extracted_text": (
                               "A função quadrática f(x)=ax²+bx+c tem gráfico parabólico. "
                               "Vértice em x=-b/2a. Discriminante delta=b²-4ac.")})
    assert r.status_code == 200, r.text
    assert "_id" not in r.json()


# -------- AI summary
def test_ai_summary(session, base_url, auth, notebook_ctx):
    nid = notebook_ctx["notebook"]["id"]
    r = session.post(f"{base_url}/api/ai/summary", headers=auth["headers"],
                     json={"notebook_id": nid}, timeout=120)
    assert r.status_code == 200, r.text
    j = r.json()
    assert j.get("note_type") == "resumo"
    assert len(j.get("content", "")) > 30


# -------- AI flashcards + review
@pytest.fixture(scope="module")
def flashcards_ctx(session, base_url, auth, notebook_ctx):
    nid = notebook_ctx["notebook"]["id"]
    cards = []
    # Retry once if AI returns empty (LLM JSON parsing can be flaky)
    for attempt in range(2):
        r = session.post(f"{base_url}/api/ai/flashcards", headers=auth["headers"],
                         json={"notebook_id": nid, "count": 5}, timeout=120)
        assert r.status_code == 200, r.text
        cards = r.json()
        if len(cards) >= 2:
            break
        time.sleep(2)
    assert len(cards) >= 2, f"AI flashcards returned too few: {cards}"
    return cards


def test_flashcards_generated(flashcards_ctx):
    assert all("front" in c and "back" in c for c in flashcards_ctx)


def test_flashcard_review_updates(session, base_url, auth, flashcards_ctx):
    fid = flashcards_ctx[0]["id"]
    r = session.post(f"{base_url}/api/flashcards/{fid}/review",
                     headers=auth["headers"], json={"rating": "acertei"}, timeout=15)
    assert r.status_code == 200, r.text
    j = r.json()
    assert j.get("xp_gained", 0) > 0
    assert "next_review_at" in j
    assert j.get("mastery_score") is not None


def test_reviews_summary(session, base_url, auth):
    r = session.get(f"{base_url}/api/reviews/summary",
                    headers=auth["headers"], timeout=15)
    assert r.status_code == 200
    j = r.json()
    for k in ["overdue", "today", "upcoming", "mastered", "total"]:
        assert k in j


# -------- AI quiz + attempt
def test_ai_quiz_and_attempt(session, base_url, auth, notebook_ctx):
    nid = notebook_ctx["notebook"]["id"]
    r = session.post(f"{base_url}/api/ai/quiz", headers=auth["headers"],
                     json={"notebook_id": nid, "count": 3, "style": "school"},
                     timeout=120)
    assert r.status_code == 200, r.text
    data = r.json()
    quiz_id = data["quiz"]["id"]
    questions = data["questions"]
    assert len(questions) >= 2
    answers = [q["correct_index"] for q in questions]
    r2 = session.post(f"{base_url}/api/quiz-attempts", headers=auth["headers"],
                      json={"quiz_id": quiz_id, "answers": answers}, timeout=15)
    assert r2.status_code == 200, r2.text
    j = r2.json()
    assert j["attempt"]["accuracy"] == 100
    assert j["xp_gained"] >= 20


# -------- Exams + auto-plan
def test_exam_create_and_autoplan(session, base_url, auth, notebook_ctx):
    sub_id = notebook_ctx["subject_id"]
    future = "2026-03-15T08:00:00Z"
    r = session.post(f"{base_url}/api/exams", headers=auth["headers"],
                     json={"title": "TEST_Prova de Matemática",
                           "subject_id": sub_id, "date": future,
                           "content": "Funções, parábolas, raízes",
                           "exam_type": "prova"})
    assert r.status_code == 200, r.text
    eid = r.json()["id"]
    r2 = session.post(f"{base_url}/api/exams/{eid}/auto-plan",
                      headers=auth["headers"], timeout=120)
    assert r2.status_code == 200, r2.text
    blocks = r2.json()
    assert isinstance(blocks, list)
    assert len(blocks) >= 1


# -------- Study blocks + complete
def test_study_block_create_and_complete(session, base_url, auth):
    start = "2026-02-10T18:00:00Z"
    end = "2026-02-10T19:00:00Z"
    r = session.post(f"{base_url}/api/study-blocks", headers=auth["headers"],
                     json={"title": "TEST_Bloco manual",
                           "start_time": start, "end_time": end,
                           "activity_type": "ler"})
    assert r.status_code == 200, r.text
    bid = r.json()["id"]
    r2 = session.post(f"{base_url}/api/study-blocks/{bid}/complete",
                      headers=auth["headers"], timeout=15)
    assert r2.status_code == 200
    assert r2.json()["xp"] >= 30


def test_study_blocks_generate_week(session, base_url, auth):
    r = session.post(f"{base_url}/api/study-blocks/generate-week",
                     headers=auth["headers"], timeout=120)
    assert r.status_code == 200, r.text
    blocks = r.json()
    assert isinstance(blocks, list)
    assert len(blocks) >= 1


# -------- Mentor
def test_mentor_message(session, base_url, auth):
    r = session.post(f"{base_url}/api/mentor/message", headers=auth["headers"],
                     json={"text": "Olá! Como devo estudar matemática para o ENEM?"},
                     timeout=120)
    assert r.status_code == 200, r.text
    j = r.json()
    assert j.get("conversation_id")
    assert isinstance(j.get("reply"), str)
    assert len(j["reply"]) > 20


# -------- Essays
def test_essay_create_and_correct(session, base_url, auth):
    r = session.post(f"{base_url}/api/essays", headers=auth["headers"],
                     json={"title": "TEST_Redação",
                           "theme": "Os desafios da educação no Brasil",
                           "intro": ("A educação brasileira enfrenta desafios "
                                     "estruturais que comprometem o desenvolvimento "
                                     "social do país."),
                           "development": ("Em primeiro lugar, a desigualdade no "
                                           "acesso à escola pública afeta milhões "
                                           "de jovens. Além disso, a falta de "
                                           "investimento em formação docente reduz "
                                           "a qualidade do ensino."),
                           "conclusion": ("Portanto, é urgente que o Estado "
                                          "implemente políticas públicas que "
                                          "ampliem o acesso e melhorem a qualidade "
                                          "da educação básica.")})
    assert r.status_code == 200, r.text
    eid = r.json()["id"]
    r2 = session.patch(f"{base_url}/api/essays/{eid}", headers=auth["headers"],
                       json={"title": "TEST_Redação V2",
                             "theme": "Os desafios da educação no Brasil",
                             "status": "concluida"})
    assert r2.status_code == 200
    r3 = session.post(f"{base_url}/api/essays/{eid}/correct",
                      headers=auth["headers"], timeout=120)
    assert r3.status_code == 200, r3.text


# -------- Analytics
def test_analytics(session, base_url, auth):
    r = session.get(f"{base_url}/api/analytics", headers=auth["headers"], timeout=15)
    assert r.status_code == 200
    j = r.json()
    for k in ["xp", "level", "streak", "flashcards_total",
              "flashcards_mastered", "quiz_attempts", "by_subject"]:
        assert k in j


# -------- Auth: delete account is run as final via fixture teardown
def test_unauthorized_access(session, base_url):
    r = session.get(f"{base_url}/api/dashboard", timeout=15)
    assert r.status_code in (401, 403)
