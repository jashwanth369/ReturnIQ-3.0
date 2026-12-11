from app.insights import sentiment, urgency, keywords


def test_negative_sentiment():
    assert sentiment("The glass arrived cracked and damaged")["label"] == "Negative"


def test_negation_is_scoped():
    assert sentiment("This is not good, very bad quality")["label"] == "Negative"
    assert sentiment("not damaged, works great")["label"] == "Positive"


def test_urgency_flags_refund_demands():
    assert urgency("I want a REFUND immediately!!")["level"] in {"High", "Critical"}


def test_keywords_skip_stopwords():
    assert "the" not in keywords("the shirt is too tight")
