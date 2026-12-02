"""Read-only, source-backed general farmer notices (Issue #168)."""
from datetime import date, datetime
import logging
from fastapi import APIRouter, HTTPException, Request

router = APIRouter()
logger = logging.getLogger(__name__)
NOTICE_SQL = """
SELECT n.notice_id, n.title, n.body, n.crop_target, n.locality_target, n.expires_at,
       s.title, s.publisher, s.publication_date, s.source_document, s.verification_status
  FROM farmer_notices n JOIN sources s ON s.source_id = n.source_id
 WHERE n.superseded_by IS NULL
   AND (n.expires_at IS NULL OR n.expires_at >= TRUNC(SYSDATE))
   AND s.verification_status <> 'SUPERSEDED'
 ORDER BY s.publication_date DESC NULLS LAST, n.notice_id DESC
"""

def _iso(value):
    return value.isoformat() if isinstance(value, (date, datetime)) else value

def _text(value):
    """Read Oracle CLOB locators while leaving ordinary strings untouched."""
    reader = getattr(value, "read", None)
    return reader() if callable(reader) else value

def _verification(status):
    labels = {"VERIFIED": "Checked", "UNDER_REVIEW": "Under review — not confirmed",
              "UNVERIFIED": "Not yet checked", "UNKNOWN": "Status not confirmed",
              "SUPERSEDED": "Historical"}
    safe = status if status in labels else "UNKNOWN"
    return safe, labels[safe]

@router.get("/api/notices")
def get_notices(request: Request):
    """Return current notices; never synthesize or reuse stale content."""
    pool = getattr(request.app.state, "pool", None)
    if pool is None:
        return {"notices": []}
    try:
        with pool.acquire() as connection:
            with connection.cursor() as cursor:
                cursor.execute(NOTICE_SQL)
                rows = cursor.fetchall()
    except Exception as error:
        logger.warning("Farmer notices unavailable (%s).", type(error).__name__)
        raise HTTPException(503, "Farmer notices are temporarily unavailable.") from None
    notices = []
    for row in rows:
        status, label = _verification(row[10])
        notices.append({"notice_id": int(row[0]), "title": row[1], "body": _text(row[2]),
            "crop": row[3], "locality": row[4], "expires_at": _iso(row[5]),
            "source": {"title": row[6], "publisher": row[7],
                "publication_date": _iso(row[8]), "url": row[9],
                "verification_status": status, "verification_label": label}})
    return {"notices": notices}
