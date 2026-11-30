import try_photo as t


def test_describe_lists_suggestions_in_plain_words():
    text = t.describe(
        {
            "state": "SUPPORTED",
            "suggestions": [
                {"problem_id": "tomato_early_blight", "confidence": 0.927},
                {"problem_id": "tomato_bacterial_spot", "confidence": 0.055},
            ],
        }
    )
    assert text.splitlines() == [
        "State: SUPPORTED",
        "1. Tomato early blight     93%",
        "2. Tomato bacterial spot    6%",
    ]


def test_describe_says_when_there_is_no_suggestion():
    assert t.describe({"state": "UNSUPPORTED", "suggestions": []}) == (
        "State: UNSUPPORTED\nNo suggestion: use typed symptoms."
    )
