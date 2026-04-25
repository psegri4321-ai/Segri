import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL") or "https://mentor-notebook.preview.emergentagent.com"
BASE_URL = BASE_URL.rstrip("/")


@pytest.fixture(scope="session")
def base_url():
    return BASE_URL


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def auth(session, base_url):
    """Sign up a new test user and return token + user data."""
    email = f"TEST_{uuid.uuid4().hex[:8]}@estuda.com"
    payload = {
        "email": email,
        "password": "senha123",
        "name": "Aluno Teste Pytest",
        "grade": "1em",
        "school": "EE Teste",
        "goal": "ENEM",
        "weekly_hours": 8,
        "tutor_style": "Professor paciente",
        "favorite_subjects": ["Matemática"],
        "difficult_subjects": ["Química"],
    }
    r = session.post(f"{base_url}/api/auth/signup", json=payload, timeout=30)
    assert r.status_code == 200, f"signup failed: {r.status_code} {r.text}"
    data = r.json()
    token = data["access_token"]
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    yield {"email": email, "token": token, "headers": headers, "user": data["user"]}

    # Cleanup
    try:
        session.delete(f"{base_url}/api/auth/me", headers=headers, timeout=15)
    except Exception:
        pass
