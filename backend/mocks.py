"""Made-up replies when no database is set (no DB_USER, DB_PASSWORD, DB_DSN in .env).

The fields are the advice_pkg columns in db/README.md. Treatment, symptom and legal values are
copied from data/*.csv (checked by backend/tests); never type a new dose or waiting time here.
"""

# One fixed case: problem, tank litres, days to harvest. Water doesn't change its rows.
CASE = ("tomato_early_blight", 16, 3)
_EMPTY = dict.fromkeys(
    (
        "product_name", "active_ingredient_2", "formulation", "organic_certified",
        "partner_name", "partner_dose_value", "partner_dose_unit", "instruction_text",
        "chemical_family", "notes", "legal_status", "hide_reason", "amount_per_tank",
        "amount_unit", "partner_amount_per_tank", "partner_amount_unit",
    )
) | {"application_method": "SPRAY", "restricted_flag": "N"}
# All four early blight rows were checked by a person (data/README.md "Checked so far").
_EMPTY |= {"source_id": "FAREI_GUIDE_2019", "source_title": "FAREI Guide Agricole 2019",
           "verification_status": "VERIFIED"}

EARLY_BLIGHT = [
    _EMPTY | {
        "sort_order": 1, "treatment_id": 1, "product_name": "Fungus Leaf Control",
        "active_ingredient": "Enzymes", "product_type": "biological",
        "dose_value": 0.5, "dose_unit": "mL/L", "interval_min_days": 7, "interval_max_days": 14,
        "reentry_hours": 4, "phi_days": 1, "source_page": 435,
        "notes": "Alternate with PF Control 83. Use to prevent, or at the first symptoms.",
        "amount_per_tank": 8.0, "amount_unit": "mL",
    },
    _EMPTY | {
        "sort_order": 2, "treatment_id": 2, "product_name": "PF Control 83",
        "active_ingredient": "Oxymatrine", "active_ingredient_2": "Thymol",
        "product_type": "biological",
        "dose_value": 1.3, "dose_unit": "mL/L", "interval_min_days": 7, "interval_max_days": 14,
        "reentry_hours": 4, "phi_days": 1, "source_page": 435,
        "notes": "Alternate with Fungus Leaf Control. Use to prevent, or at the first symptoms.",
        "amount_per_tank": 20.8, "amount_unit": "mL",
    },
    _EMPTY | {
        "sort_order": 3, "treatment_id": 3, "active_ingredient": "Azoxystrobin",
        "formulation": "250 SC", "product_type": "chemical",
        "dose_value": 1.0, "dose_unit": "mL/L", "interval_min_days": 10, "interval_max_days": 10,
        "reentry_hours": 24, "phi_days": 3, "chemical_family": "Strobilurin", "source_page": 436,
        "amount_per_tank": 16.0, "amount_unit": "mL",
    },
    _EMPTY | {
        "sort_order": 4, "treatment_id": 4, "active_ingredient": "Difenoconazole",
        "formulation": "250 EC", "product_type": "chemical",
        "dose_value": 0.5, "dose_unit": "mL/L", "partner_name": "Complement Super",
        "partner_dose_value": 0.5, "partner_dose_unit": "mL/L",
        "interval_min_days": 10, "interval_max_days": 10, "reentry_hours": 24, "phi_days": 7,
        "chemical_family": "Triazole", "source_page": 436,
        "notes": "Complement Super is an adjuvant (a helper product).",
        "hide_reason": "HARVEST_WAIT",
    },
]

EARLY_BLIGHT_ADVICE = "Clean up the crop well (sanitation) before treating. (FAREI p.435)"

# The distances are made up.
SYMPTOM_MATCHES = [
    {
        "match_rank": 1, "problem_id": "tomato_whitefly", "name_en": "Whitefly", "kind": "insect",
        "best_sentence": "Tiny yellowish insects with white wings under the leaves that fly up "
                         "when the plant is disturbed.",
        "distance": 0.21,
    },
    {
        "match_rank": 2, "problem_id": "tomato_early_blight", "name_en": "Early blight",
        "kind": "fungus",
        "best_sentence": "Round brown spots on the leaves and stems, starting at the bottom of "
                         "the plant.",
        "distance": 0.55,
    },
]

LINDANE = {
    "matched_name": "Lindane", "match_type": "ingredient", "active_ingredient": "Lindane",
    "status": "BANNED", "list_name": "Banned, Dangerous Chemicals Control Act 2004 (SAPReF copy)",
    "source_id": "MU_BANNED_DCCA",
    "source_title": "Banned pesticides in Mauritius, Dangerous Chemicals Control Act 2004 "
                    "(SAPReF copy)",
    "verification_status": "UNVERIFIED",
}


def check_product(typed):
    typed = typed.strip()
    if len(typed) < 3:
        return []
    if typed.lower() == "lindane":
        return [LINDANE]
    unknown = dict.fromkeys(LINDANE) | {"matched_name": typed, "status": "UNKNOWN",
                                        "verification_status": "UNKNOWN"}
    return [unknown]
