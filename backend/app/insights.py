"""ReturnIQ 3.0 advanced NLP insight endpoints.

Adds: word-level explainability, sentiment + urgency scoring, keyword/phrase
extraction, side-by-side model comparison, analytics summary and a
human-in-the-loop feedback queue. All logic is local (no external APIs).
"""
import re
from collections import Counter

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from .database import get_db
from .db_models import Feedback, Prediction

router = APIRouter(prefix="/api", tags=["insights"])

CLASSES = ["Sizing", "Damaged Item", "Wrong Product", "Late Delivery"]

POSITIVE = {
    "good", "great", "excellent", "happy", "love", "loved", "perfect", "satisfied", "nice",
    "amazing", "awesome", "wonderful", "bueno", "bien", "accha", "acha", "badiya",
    "अच्छा", "बढ़िया", "మంచి", "ਚੰਗਾ",
}
NEGATIVE = {
    "bad", "poor", "broken", "damaged", "wrong", "late", "delay", "delayed", "refund", "disappointed",
    "terrible", "cracked", "defective", "worst", "awful", "useless", "torn", "missing", "angry",
    "kharab", "galat", "toota", "dair", "खराब", "टूटा", "गलत", "देर", "చెడు", "ਮਾੜਾ",
}
NEGATORS = {"not", "no", "never", "isn't", "wasn't", "don't", "didn't", "nahi", "nahin", "नहीं"}
INTENSIFIERS = {"very", "extremely", "totally", "completely", "really", "so", "too", "bahut", "बहुत"}
URGENT = {
    "urgent", "immediately", "asap", "refund", "complaint", "legal", "fraud", "scam", "cheat",
    "worst", "unacceptable", "furious", "angry", "never again", "consumer court", "chargeback",
}
STOP = set(
    "the a an and or but if of to in on at for from with by is are was were be been it this that these those "
    "i me my we our you your they their he she him her as so than then too very just have has had do did does "
    "not no yes can could would should will am im i'm its it's order ordered item product received get got "
    "also because when after before again still ho hai tha the ka ki ke se ko ne mein par".split()
)


def _tokens(text: str) -> list[str]:
    return re.findall(r"[\w']+", text.lower())


def sentiment(text: str) -> dict:
    """Lexicon sentiment with negation and intensifier handling. Score in [-1, 1]."""
    toks = _tokens(text)
    score = 0.0
    hits: list[str] = []
    for i, tok in enumerate(toks):
        weight = 0.0
        if tok in POSITIVE:
            weight = 1.0
        elif tok in NEGATIVE:
            weight = -1.0
        if not weight:
            continue
        negated = boosted = False
        for prev in reversed(toks[max(0, i - 3):i]):  # scan back, stop at another sentiment word
            if prev in POSITIVE or prev in NEGATIVE:
                break
            negated = negated or prev in NEGATORS
            boosted = boosted or prev in INTENSIFIERS
        if negated:
            weight = -weight * 0.8
        if boosted:
            weight *= 1.5
        score += weight
        hits.append(tok)
    norm = max(-1.0, min(1.0, score / 3))
    label = "Positive" if norm > 0.15 else "Negative" if norm < -0.15 else "Neutral"
    return {"label": label, "score": round(norm, 3), "evidence": hits[:8]}


def urgency(text: str, conf: float | None = None) -> dict:
    low = text.lower()
    found = [w for w in URGENT if w in low]
    exclam = low.count("!")
    caps = sum(1 for w in text.split() if len(w) > 3 and w.isupper())
    s = len(found) * 22 + min(exclam, 3) * 8 + min(caps, 3) * 8
    sent = sentiment(text)
    if sent["label"] == "Negative":
        s += 15
    if conf is not None and conf < 0.55:
        s += 10
    s = min(100, s)
    level = "Critical" if s >= 70 else "High" if s >= 45 else "Medium" if s >= 20 else "Low"
    return {"score": s, "level": level, "signals": found[:6]}


def keywords(text: str, n: int = 6) -> list[str]:
    toks = [t for t in _tokens(text) if t not in STOP and len(t) > 2 and not t.isdigit()]
    return [w for w, _ in Counter(toks).most_common(n)]


def tfidf_parts():
    """Return (vectorizer, classifier) if the saved artifact exposes them."""
    from .main import get_tfidf, clean_for_tfidf  # lazy import avoids a cycle
    art = get_tfidf()
    if art is None:
        return None, None, clean_for_tfidf
    if isinstance(art, dict):
        return art.get("vectorizer"), art.get("classifier"), clean_for_tfidf
    if hasattr(art, "named_steps"):
        steps = list(art.named_steps.values())
        return steps[0], steps[-1], clean_for_tfidf
    return None, None, clean_for_tfidf


class TextIn(BaseModel):
    text: str = Field(min_length=3, max_length=3000)


class CompareIn(TextIn):
    pass


class BulkIn(BaseModel):
    items: list[dict] = Field(min_length=1, max_length=15000)


class FeedbackIn(BaseModel):
    text: str = Field(min_length=3, max_length=3000)
    predicted_category: str
    corrected_category: str
    note: str | None = None


@router.post("/analyze")
def analyze(payload: TextIn):
    """Full NLP profile of one comment (sentiment, urgency, keywords)."""
    return {
        "sentiment": sentiment(payload.text),
        "urgency": urgency(payload.text),
        "keywords": keywords(payload.text),
        "word_count": len(_tokens(payload.text)),
    }


@router.post("/explain")
def explain(payload: TextIn):
    """Word-level explanation: which terms pushed the TF-IDF model toward its prediction."""
    vec, clf, clean = tfidf_parts()
    if vec is None or clf is None or not hasattr(clf, "coef_"):
        raise HTTPException(503, "Explainability needs the TF-IDF model artifact (run nlp/src/train_baseline.py).")
    cleaned = clean(payload.text)
    X = vec.transform([cleaned])
    proba = clf.predict_proba(X)[0]
    idx = int(proba.argmax())
    names = vec.get_feature_names_out()
    row = X.tocoo()
    coefs = clf.coef_[idx] if clf.coef_.shape[0] > 1 else clf.coef_[0]
    contribs = sorted(
        ({"term": str(names[c]), "weight": round(float(v * coefs[c]), 4)} for c, v in zip(row.col, row.data)),
        key=lambda d: abs(d["weight"]), reverse=True,
    )[:10]
    return {
        "predicted_class": str(clf.classes_[idx]),
        "contributions": contribs,
        "tokens": [{"token": t, "weight": next((c["weight"] for c in contribs if c["term"] == t.lower()), 0.0)}
                   for t in cleaned.split()],
    }


@router.post("/compare")
def compare(payload: CompareIn):
    """Run both models on the same text and report agreement."""
    from .main import predict_one
    out, errors = {}, {}
    for name in ("tfidf", "distilbert"):
        try:
            out[name] = predict_one(payload.text, name)
        except HTTPException as exc:
            errors[name] = exc.detail
    agree = len({r["predicted_category"] for r in out.values()}) == 1 if len(out) == 2 else None
    return {"results": out, "errors": errors, "agreement": agree}


@router.post("/insights/bulk")
def bulk_insights(payload: BulkIn):
    """Enrich classified rows with sentiment, urgency and keywords; return aggregates."""
    rows, kw, sent_c, urg_c, cat_sent = [], Counter(), Counter(), Counter(), {c: Counter() for c in CLASSES}
    bigrams = Counter()
    for it in payload.items:
        text = str(it.get("text", ""))
        cat, conf = it.get("predicted_category"), float(it.get("confidence") or 0)
        s, u, k = sentiment(text), urgency(text, conf), keywords(text, 8)
        kw.update(k)
        toks = [t for t in _tokens(text) if t not in STOP and len(t) > 2]
        bigrams.update(zip(toks, toks[1:]))
        sent_c[s["label"]] += 1
        urg_c[u["level"]] += 1
        if cat in cat_sent:
            cat_sent[cat][s["label"]] += 1
        rows.append({"text": text, "category": cat, "confidence": conf, "sentiment": s, "urgency": u})
    rows.sort(key=lambda r: r["urgency"]["score"], reverse=True)
    return {
        "total": len(rows),
        "sentiment": dict(sent_c),
        "urgency": dict(urg_c),
        "sentiment_by_category": {c: dict(v) for c, v in cat_sent.items()},
        "top_keywords": [{"term": w, "count": c} for w, c in kw.most_common(30)],
        "top_phrases": [{"term": " ".join(p), "count": c} for p, c in bigrams.most_common(15) if c > 1],
        "priority_queue": rows[:50],
    }


@router.post("/feedback")
def add_feedback(payload: FeedbackIn, db: Session = Depends(get_db)):
    if payload.corrected_category not in CLASSES:
        raise HTTPException(400, f"corrected_category must be one of {CLASSES}")
    db.add(Feedback(input_text=payload.text, predicted_category=payload.predicted_category,
                    corrected_category=payload.corrected_category, note=payload.note))
    db.commit()
    return {"saved": True}


@router.get("/feedback")
def list_feedback(limit: int = 100, db: Session = Depends(get_db)):
    rows = db.query(Feedback).order_by(Feedback.id.desc()).limit(min(limit, 500)).all()
    total = db.query(func.count(Feedback.id)).scalar() or 0
    wrong = db.query(func.count(Feedback.id)).filter(Feedback.predicted_category != Feedback.corrected_category).scalar() or 0
    return {
        "total": total,
        "corrections": wrong,
        "items": [{"id": r.id, "text": r.input_text, "predicted": r.predicted_category,
                   "corrected": r.corrected_category, "note": r.note,
                   "created_at": r.created_at.isoformat()} for r in rows],
    }


@router.get("/feedback/export")
def export_feedback(db: Session = Depends(get_db)):
    """Corrected labels as training rows (text,label) for retraining."""
    rows = db.query(Feedback).order_by(Feedback.id).all()
    return {"rows": [{"text": r.input_text, "label": r.corrected_category} for r in rows]}


@router.get("/analytics/summary")
def analytics_summary(db: Session = Depends(get_db)):
    """Aggregates over saved prediction history for the executive dashboard."""
    preds = db.query(Prediction).order_by(Prediction.id.desc()).limit(5000).all()
    by_cat = Counter(p.predicted_category for p in preds)
    by_model = Counter(p.model_name for p in preds)
    by_day: dict[str, Counter] = {}
    for p in preds:
        by_day.setdefault(p.created_at.strftime("%Y-%m-%d"), Counter())[p.predicted_category] += 1
    bins = [0] * 10
    for p in preds:
        bins[min(9, int((p.confidence or 0) * 10))] += 1
    sents = Counter(sentiment(p.input_text)["label"] for p in preds[:1000])
    return {
        "total": len(preds),
        "by_category": dict(by_cat),
        "by_model": dict(by_model),
        "confidence_histogram": bins,
        "daily": [{"date": d, **dict(c)} for d, c in sorted(by_day.items())][-14:],
        "sentiment": dict(sents),
        "avg_confidence": round(sum(p.confidence or 0 for p in preds) / len(preds), 4) if preds else 0,
    }
