-- TEMPORARY: lets CROPAPP download Oracle's text model for 04_embeddings.sql.
-- Run as ADMIN only when the model must be downloaded/loaded (first setup or recovery).
-- Sign CROPAPP out and back in after granting. After 04_embeddings.sql succeeds, run
-- 00c_revoke_model_grants.sql as ADMIN to remove these elevated privileges.
-- If the already-loaded model is present, do not restore these grants just to rebuild
-- embeddings after a data seed; the embedding block can run without DBMS_CLOUD.
--
-- Grants as in Oracle's setup page for a vector search user:
-- https://docs.oracle.com/en/cloud/paas/autonomous-database/vcapi/setup/autonomous-ai-database-free-container.html
-- CREATE MINING MODEL was already granted directly by 00_app_user.sql.
-- DB_DEVELOPER_ROLE is broad and must not remain granted to the backend account.

GRANT DB_DEVELOPER_ROLE TO cropapp;
GRANT EXECUTE ON DBMS_CLOUD TO cropapp;
GRANT READ, WRITE ON DIRECTORY DATA_PUMP_DIR TO cropapp;
