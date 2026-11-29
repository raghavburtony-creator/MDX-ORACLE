-- Loads Oracle's text model (once) and turns every symptom description into numbers.
-- Run as CROPAPP after 00b_model_grants.sql (Run script, F5). Safe to run again.
-- RUN IT AGAIN after every 03_seed script: reloading data empties the numbers.
-- The first run downloads about 133 MB and can take a few minutes.
--
-- Model: all-MiniLM-L12-v2, prepared by Oracle for the database (English, 384 numbers).
-- https://blogs.oracle.com/machinelearning+selectai/use-our-prebuilt-onnx-model-now-available-for-embedding-generation-in-oracle-database-23ai
--
-- The download link below holds a token (/p/...). It is Oracle's own public link, not our
-- credential. Seen 29 Nov in Oracle's public GitHub repositories:
--   oracle-devrel/oracle-ai-developer-hub, apps/oracle-rag/seed.py (this file link)
--   oracle/dotnet-db-samples, samples/ai-vector/hotel-search/Load-model.sql (same folder link)

SET SERVEROUTPUT ON
SET DEFINE OFF

DECLARE
  model_file  CONSTANT VARCHAR2(100) := 'all_MiniLM_L12_v2.onnx';
  model_url   CONSTANT VARCHAR2(500) :=
    'https://adwc4pm.objectstorage.us-ashburn-1.oci.customer-oci.com/p/'
    || 'iPX9W0MZeRkwJKWdFmdJCemmN-iKAl_bFvNGYLW7YqIrw4kKsukL24J2q93Beb9S'
    || '/n/adwc4pm/b/OML-ai-models/o/all_MiniLM_L12_v2.onnx';
  models      NUMBER;
BEGIN
  SELECT COUNT(*) INTO models FROM user_mining_models WHERE model_name = 'ALL_MINILM_L12_V2';
  IF models > 0 THEN
    DBMS_OUTPUT.PUT_LINE('The model is already loaded.');
    RETURN;
  END IF;
  DBMS_CLOUD.GET_OBJECT(
    credential_name => NULL,
    directory_name  => 'DATA_PUMP_DIR',
    object_uri      => model_url);
  DBMS_VECTOR.LOAD_ONNX_MODEL(
    directory  => 'DATA_PUMP_DIR',
    file_name  => model_file,
    model_name => 'ALL_MINILM_L12_V2');
  -- The database keeps its own copy, so the downloaded file can go.
  DBMS_CLOUD.DELETE_FILE(directory_name => 'DATA_PUMP_DIR', file_name => model_file);
  DBMS_OUTPUT.PUT_LINE('The model is loaded.');
END;
/

DECLARE
  numbers_per_text  NUMBER;
  total             NUMBER;
  filled            NUMBER;
BEGIN
  SELECT VECTOR_DIMENSION_COUNT(VECTOR_EMBEDDING(ALL_MINILM_L12_V2 USING 'tomato' AS data))
    INTO numbers_per_text
    FROM dual;
  IF numbers_per_text <> 384 THEN
    RAISE_APPLICATION_ERROR(-20008, 'The model gives ' || numbers_per_text || ' numbers, not 384');
  END IF;
  UPDATE symptoms
     SET embedding = VECTOR_EMBEDDING(ALL_MINILM_L12_V2 USING description_en AS data);
  COMMIT;
  SELECT COUNT(*), COUNT(CASE WHEN embedding IS NOT NULL THEN 1 END) INTO total, filled FROM symptoms;
  DBMS_OUTPUT.PUT_LINE('Descriptions with an embedding: ' || filled || ' of ' || total);
END;
/

SELECT model_name, algorithm, mining_function
  FROM user_mining_models
 WHERE model_name = 'ALL_MINILM_L12_V2';
