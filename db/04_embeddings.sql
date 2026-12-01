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

/*

Copy only the executable SQL between these delimiters into the SQL worksheet.
When using Run Script (F5), include the final `/` on its own line; Run Statement (F9)
can execute the PL/SQL block without it.

ZIP fallback (run this block separately, as CROPAPP, only when the direct .onnx
download above stops working). Oracle's 26ai SQL Quick Start links an augmented ZIP
whose documented contents are all_MiniLM_L12_v2.onnx and a README. This fallback
uses APEX_ZIP.GET_DIR_ENTRIES and the current GET_FILE_CONTENT directory-entry
overload (not the deprecated p_file_name overload), then imports the single-file
ONNX model with the BLOB overload of DBMS_VECTOR.LOAD_ONNX_MODEL.
Oracle documents the BLOB overload for files up to 2 GB; it cannot load models
that need external initializer files, and loading can still fail if PGA memory
is insufficient. The Oracle ONNX file is listed as 116.92 MB.
Source: https://docs.oracle.com/en/database/oracle/oracle-database/26/vecse/sql-quick-start-using-vector-embedding-model-uploaded-database.html

Oracle documentation:
  https://docs.oracle.com/en/database/oracle/oracle-database/26/vecse/import-pretrained-models-onnx-format-vector-generation-database.html
  https://docs.oracle.com/en/database/oracle/oracle-database/26/vecse/sql-quick-start-using-vector-embedding-model-uploaded-database.html

DECLARE
  model_zip      BLOB;
  model_onnx     BLOB;
  model_entries  APEX_ZIP.t_dir_entries;
  model_path     VARCHAR2(32767);
  models         NUMBER;
BEGIN
  SELECT COUNT(*) INTO models
    FROM user_mining_models
   WHERE model_name = 'ALL_MINILM_L12_V2';

  IF models > 0 THEN
    DBMS_OUTPUT.PUT_LINE('The model is already loaded.');
    RETURN;
  END IF;

  model_zip := DBMS_CLOUD.GET_OBJECT(
    credential_name => NULL,
    object_uri      => 'https://adwc4pm.objectstorage.us-ashburn-1.oci.customer-oci.com/p/TtH6hL2y25EypZ0-rrczRZ1aXp7v1ONbRBfCiT-BDBN8WLKQ3lgyW6RxCfIFLdA6/n/adwc4pm/b/OML-ai-models/o/all_MiniLM_L12_v2_augmented.zip'
  );

  model_entries := APEX_ZIP.GET_DIR_ENTRIES(p_zipped_blob => model_zip);
  model_path := model_entries.FIRST;
  WHILE model_path IS NOT NULL LOOP
    IF model_path = 'all_MiniLM_L12_v2.onnx'
       OR model_path LIKE '%/all_MiniLM_L12_v2.onnx' THEN
      model_onnx := APEX_ZIP.GET_FILE_CONTENT(
        p_zipped_blob => model_zip,
        p_dir_entry   => model_entries(model_path)
      );
      EXIT;
    END IF;
    model_path := model_entries.NEXT(model_path);
  END LOOP;

  IF model_onnx IS NULL OR DBMS_LOB.GETLENGTH(model_onnx) = 0 THEN
    RAISE_APPLICATION_ERROR(-20009, 'The Oracle ZIP did not contain all_MiniLM_L12_v2.onnx.');
  END IF;

  DBMS_VECTOR.LOAD_ONNX_MODEL(
    model_name => 'ALL_MINILM_L12_V2',
    model_data => model_onnx
  );
  DBMS_OUTPUT.PUT_LINE('The model is loaded from the Oracle ZIP.');

  IF DBMS_LOB.ISTEMPORARY(model_onnx) = 1 THEN
    DBMS_LOB.FREETEMPORARY(model_onnx);
  END IF;
  IF DBMS_LOB.ISTEMPORARY(model_zip) = 1 THEN
    DBMS_LOB.FREETEMPORARY(model_zip);
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    IF model_onnx IS NOT NULL AND DBMS_LOB.ISTEMPORARY(model_onnx) = 1 THEN
      DBMS_LOB.FREETEMPORARY(model_onnx);
    END IF;
    IF model_zip IS NOT NULL AND DBMS_LOB.ISTEMPORARY(model_zip) = 1 THEN
      DBMS_LOB.FREETEMPORARY(model_zip);
    END IF;
    RAISE;
END;
/
*/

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
