# ReturnIQ 2.0 — Upgrade notes

## Preserved core
- Existing FastAPI prediction, batch prediction, history, dataset and evaluation endpoints are unchanged.
- Existing TF-IDF + Logistic Regression model artifact and optional multilingual DistilBERT loading remain unchanged.
- Existing prediction studio, CSV batch workflow, dataset explorer, model laboratory and methodology walkthrough are retained.

## Added frontend features
- Dark AI dashboard theme is the default; the sun/moon control switches to light mode. Preference is stored in browser local storage.
- Updated ReturnIQ shield mark and refreshed sign-in branding.
- Demo sign-in screen accepts a name and email and remembers the display name in browser local storage.
- Customer Insights shows keyword-based positive/negative/neutral sentiment signals and a heuristic return-risk queue.
- Risk score is a screening heuristic derived from model confidence and a small category adjustment. It is NOT a calibrated probability of a return or fraud.
- Recommendations map the most common predicted return reasons to operational suggestions.
- ReturnIQ Assistant answers simple questions from the currently loaded batch/history. It is a local rule-based assistant, not an external LLM chatbot.
- PDF report: use Print / save PDF and choose “Save as PDF” in the browser print dialog.
- Multilingual NLP detection was already part of the supplied backend; this upgrade preserves it. The optional multilingual DistilBERT model must be trained/downloaded separately as described in the multilingual setup guide. Language detection is heuristic and is not translation.

## Important production limitations
- Demo sign-in is not secure authentication. It has no password, server-side session, role management or access control. Replace it with a real identity provider and protected backend routes before deployment.
- Sentiment is a lightweight keyword heuristic, not a trained sentiment model.
- Risk scoring and recommendations are explainable heuristics, not validated predictive systems.
- PDF export uses the browser print dialog rather than a server-generated PDF service.
- Validate all ML outputs with representative, independently labelled real-world data and human review.

## Run
Follow `README_MULTILINGUAL_FIXES_AND_COMMANDS.md` for Python environment, backend, frontend and model-training commands.
