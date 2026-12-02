from datetime import datetime
from fastapi.testclient import TestClient
from backend.app import app

class Cursor:
    def __init__(self, rows): self.rows = rows
    def __enter__(self): return self
    def __exit__(self, *_): pass
    def execute(self, sql): self.sql = sql
    def fetchall(self): return self.rows
class Connection:
    def __init__(self, rows): self.cursor_value = Cursor(rows)
    def __enter__(self): return self
    def __exit__(self, *_): pass
    def cursor(self): return self.cursor_value
class Pool:
    def __init__(self, rows): self.connection = Connection(rows)
    def acquire(self): return self.connection

def test_verified_notice_returns_source_provenance():
    app.state.pool=Pool([(1,"Service update","General service notice","Tomato","Moka",None,
        "Bulletin","Agricultural Services",datetime(2026,12,1),"https://example.org/source","VERIFIED")])
    try: response=TestClient(app).get("/api/notices")
    finally: del app.state.pool
    notice=response.json()["notices"][0]
    assert response.status_code==200 and notice["source"]["verification_status"]=="VERIFIED"
    assert notice["source"]["publisher"]=="Agricultural Services"

def test_unknown_and_unverified_sources_are_not_marked_checked():
    for status in ("UNKNOWN","UNVERIFIED"):
        app.state.pool=Pool([(1,"Notice","Body",None,None,None,None,None,None,None,status)])
        try: notice=TestClient(app).get("/api/notices").json()["notices"][0]
        finally: del app.state.pool
        assert notice["source"]["verification_status"]==status
        assert notice["source"]["verification_label"]!="Checked"

def test_no_records_returns_honest_empty_state():
    app.state.pool=Pool([])
    try: response=TestClient(app).get("/api/notices")
    finally: del app.state.pool
    assert response.status_code==200 and response.json()=={"notices":[]}

def test_database_failure_is_unavailable_not_stale():
    class Broken:
        def acquire(self): raise RuntimeError("private database details")
    app.state.pool=Broken()
    try: response=TestClient(app).get("/api/notices")
    finally: del app.state.pool
    assert response.status_code==503 and "private" not in response.text


def test_current_notice_query_excludes_expired_and_superseded_rows():
    pool = Pool([])
    app.state.pool = pool
    try:
        response = TestClient(app).get("/api/notices")
        sql = pool.connection.cursor_value.sql
    finally:
        del app.state.pool
    assert response.status_code == 200
    assert "n.expires_at >= TRUNC(SYSDATE)" in sql
    assert "n.superseded_by IS NULL" in sql
    assert "s.verification_status <> 'SUPERSEDED'" in sql
    assert "JOIN sources s ON s.source_id = n.source_id" in sql
