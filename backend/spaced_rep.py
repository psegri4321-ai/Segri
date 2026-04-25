"""Spaced repetition algorithm for flashcards.

Ratings:
- nao_sei  -> review today (in 4 hours)
- quase    -> tomorrow
- acertei  -> +3 days, increase mastery
- facil    -> +7 days, larger increase

Mastery score: 0-100. Each correct answer raises it; wrong answers decrease.
"""
from datetime import datetime, timedelta, timezone


def next_review(rating: str, current_mastery: int = 0,
                consecutive_correct: int = 0) -> dict:
    now = datetime.now(timezone.utc)
    rating = (rating or "").lower()

    if rating in ("nao_sei", "não_sei", "nao sei"):
        delta = timedelta(hours=4)
        mastery = max(0, current_mastery - 15)
        streak = 0
    elif rating == "quase":
        delta = timedelta(days=1)
        mastery = max(0, current_mastery - 5)
        streak = 0
    elif rating == "acertei":
        # base 3 days, double for each consecutive correct beyond 1
        days = 3 * max(1, consecutive_correct + 1)
        delta = timedelta(days=min(days, 21))
        mastery = min(100, current_mastery + 15)
        streak = consecutive_correct + 1
    elif rating in ("facil", "fácil"):
        days = 7 * max(1, consecutive_correct + 1)
        delta = timedelta(days=min(days, 60))
        mastery = min(100, current_mastery + 25)
        streak = consecutive_correct + 1
    else:
        delta = timedelta(days=1)
        mastery = current_mastery
        streak = consecutive_correct

    return {
        "next_review_at": now + delta,
        "mastery_score": mastery,
        "consecutive_correct": streak,
    }


XP_BY_RATING = {
    "nao_sei": 2,
    "quase": 4,
    "acertei": 8,
    "facil": 5,
}
