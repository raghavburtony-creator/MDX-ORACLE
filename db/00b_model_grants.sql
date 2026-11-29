-- Lets CROPAPP download Oracle's text model and load it (needed by 04_embeddings.sql).
-- Run ONCE, signed in as ADMIN (Database Actions > SQL > Run script, F5).
-- Then sign out CROPAPP and sign in again, so the new rights apply.
--
-- Grants as in Oracle's setup page for a vector search user:
-- https://docs.oracle.com/en/cloud/paas/autonomous-database/vcapi/setup/autonomous-ai-database-free-container.html
-- CREATE MINING MODEL, also listed there, was already granted by 00_app_user.sql.
-- DB_DEVELOPER_ROLE is wider than this one task needs.

GRANT DB_DEVELOPER_ROLE TO cropapp;
GRANT EXECUTE ON DBMS_CLOUD TO cropapp;
GRANT READ, WRITE ON DIRECTORY DATA_PUMP_DIR TO cropapp;
