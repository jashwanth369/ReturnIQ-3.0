# ReturnIQ 3.0 — Major project upgrade

## New NLP / backend features (`backend/app/insights.py`)
| Endpoint | Purpose |
|---|---|
| `POST /api/explain` | Word-level explainability: which TF-IDF terms pushed the model to its prediction (feature value × class coefficient). |
| `POST /api/analyze` | Sentiment (negation + intensifier aware, EN/HI/Hinglish lexicon), urgency score, keywords. |
| `POST /api/compare` | Runs TF-IDF and DistilBERT on the same text and reports agreement. |
| `POST /api/insights/bulk` | Keyword cloud, recurring bigram phrases, sentiment/urgency distribution, priority queue for a batch. |
| `POST/GET /api/feedback`, `GET /api/feedback/export` | Human-in-the-loop corrections stored in a new `feedback` table; export as retraining CSV. |
| `GET /api/analytics/summary` | Category mix, confidence histogram, daily trend, sentiment over saved predictions. |

## New dashboard pages
- **Analytics** – donut, confidence histogram, stacked daily trend, sentiment split (pure SVG, no new dependencies).
- **Text Mining** – keyword cloud, recurring phrases, urgency levels, negative sentiment by category, priority queue.
- **Review Queue** – active-learning loop: confirm/correct low-confidence predictions, audit trail, export corrected labels.
- **Prediction Studio → "Analyse comment"** – highlighted explanation, top terms, sentiment/urgency chips, model cross-check.

## Theme
New teal + amber palette (dark default, light option) replacing the earlier navy/violet and sage-green schemes.

## Honest limitations (say these in your viva)
- Sentiment and urgency are lexicon/rule-based, not trained models.
- Explainability works for TF-IDF + Logistic Regression only (linear coefficients).
- Reported 100% accuracy is on synthetic data; validate on real labelled returns.
- Demo sign-in is not real authentication.
