-- Remove temporary model-download privileges after 04_embeddings.sql succeeds.
-- Run as ADMIN (Database Actions > SQL > Run script, F5).
--
-- CROPAPP keeps the CREATE MINING MODEL privilege granted by 00_app_user.sql.
-- The registered model and its embeddings remain available to the app; only the
-- privileges used to download/load model files are removed.
--
-- To download/load the model again later, temporarily run 00b_model_grants.sql,
-- sign CROPAPP out and back in, run 04_embeddings.sql, then run this script again.

REVOKE DB_DEVELOPER_ROLE FROM cropapp;
REVOKE EXECUTE ON DBMS_CLOUD FROM cropapp;
REVOKE READ, WRITE ON DIRECTORY DATA_PUMP_DIR FROM cropapp;
