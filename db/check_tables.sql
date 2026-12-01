-- Checks the tables and scan constraints. Run as CROPAPP after 03_seed_tomato.sql (and
-- 10_scans_fk.sql on an existing database); test rows are rolled back.

SET SERVEROUTPUT ON

DECLARE
  found NUMBER;
BEGIN
  FOR t IN (SELECT column_value AS name FROM TABLE(sys.odcivarchar2list(
              'SOURCES', 'CROPS', 'PROBLEMS', 'SYMPTOMS', 'TREATMENTS', 'TRADE_NAMES',
              'SUBSTANCE_STATUS', 'RESIDUE_SAMPLES', 'RESIDUE_DETECTIONS', 'SCANS')))
  LOOP
    SELECT COUNT(*) INTO found FROM user_tables WHERE table_name = t.name;
    DBMS_OUTPUT.PUT_LINE(CASE WHEN found = 1 THEN 'PASS' ELSE 'FAIL' END
                         || '  table ' || t.name);
  END LOOP;
END;
/

DECLARE
  status_found VARCHAR2(20 CHAR);
  PROCEDURE report(passed BOOLEAN, label VARCHAR2) IS
  BEGIN
    DBMS_OUTPUT.PUT_LINE(CASE WHEN passed THEN 'PASS' ELSE 'FAIL' END || '  ' || label);
  END;
BEGIN
  BEGIN
    INSERT INTO crops (crop_id, name_en) VALUES ('test_crop', 'Test crop');
    INSERT INTO problems (problem_id, crop_id, name_en, kind, sprayable)
    VALUES ('test_problem', 'test_crop', 'Test problem', 'fungus', 'Y');
    report(TRUE, 'accepts a crop and a problem');
  EXCEPTION WHEN OTHERS THEN
    report(FALSE, 'accepts a crop and a problem: ' || SQLERRM);
  END;
  -- Error -2290 means a check rule refused the row, which is what we want here.
  BEGIN
    INSERT INTO problems (problem_id, crop_id, name_en, kind, sprayable)
    VALUES ('test_bad', 'test_crop', 'Bad kind', 'pest', 'Y');
    report(FALSE, 'refuses the kind "pest"');
  EXCEPTION WHEN OTHERS THEN
    report(SQLCODE = -2290, 'refuses the kind "pest"');
  END;
  BEGIN
    INSERT INTO treatments (problem_id, active_ingredient, product_type, dose_value,
      dose_unit, application_method, reentry_hours, source_page)
    VALUES ('test_problem', 'Test', 'chemical', 1, 'mL/L', 'SPRAY', 24, 1);
    report(FALSE, 'refuses a spray with no harvest wait');
  EXCEPTION WHEN OTHERS THEN
    report(SQLCODE = -2290, 'refuses a spray with no harvest wait');
  END;
  BEGIN
    INSERT INTO treatments (problem_id, active_ingredient, product_type,
      application_method, instruction_text, source_page)
    VALUES ('test_problem', 'Test', 'chemical', 'BAIT', 'Test instruction', 1);
    report(TRUE, 'accepts a bait with only an instruction');
  EXCEPTION WHEN OTHERS THEN
    report(FALSE, 'accepts a bait with only an instruction: ' || SQLERRM);
  END;
  -- Provenance (D-32): nothing is verified unless someone says who checked it, and when.
  BEGIN
    SELECT verification_status INTO status_found FROM problems
     WHERE problem_id = 'test_problem';
    report(status_found = 'UNVERIFIED', 'a new row starts as UNVERIFIED');
  EXCEPTION WHEN OTHERS THEN
    report(FALSE, 'a new row starts as UNVERIFIED: ' || SQLERRM);
  END;
  BEGIN
    UPDATE problems SET verification_status = 'APPROVED' WHERE problem_id = 'test_problem';
    report(FALSE, 'refuses an unknown verification word');
  EXCEPTION WHEN OTHERS THEN
    report(SQLCODE = -2290, 'refuses an unknown verification word');
  END;
  BEGIN
    UPDATE problems SET verification_status = 'VERIFIED' WHERE problem_id = 'test_problem';
    report(FALSE, 'refuses VERIFIED with no checker and date');
  EXCEPTION WHEN OTHERS THEN
    report(SQLCODE = -2290, 'refuses VERIFIED with no checker and date');
  END;
  -- Error -2291 means the row points at a source that is not in the registry.
  BEGIN
    UPDATE problems SET source_id = 'no_such_source' WHERE problem_id = 'test_problem';
    report(FALSE, 'refuses a source that is not in the registry');
  EXCEPTION WHEN OTHERS THEN
    report(SQLCODE = -2291, 'refuses a source that is not in the registry');
  END;
  -- Scan problem references are nullable, but any supplied id must exist in problems.
  BEGIN
    INSERT INTO scans (crop_id, chosen_problem_id, photo_guess, water_nearby, demo_flag)
    VALUES ('test_crop', 'foo', NULL, NULL, 'Y');
    report(FALSE, 'refuses an unknown chosen_problem_id');
  EXCEPTION WHEN OTHERS THEN
    report(SQLCODE = -2291, 'refuses an unknown chosen_problem_id');
  END;
  BEGIN
    INSERT INTO scans (crop_id, chosen_problem_id, photo_guess, water_nearby, demo_flag)
    VALUES ('test_crop', NULL, NULL, NULL, 'Y');
    report(TRUE, 'accepts NULL chosen_problem_id and photo_guess');
  EXCEPTION WHEN OTHERS THEN
    report(FALSE, 'accepts NULL chosen_problem_id and photo_guess: ' || SQLERRM);
  END;
  BEGIN
    INSERT INTO scans (crop_id, chosen_problem_id, photo_guess, water_nearby, demo_flag)
    VALUES ('test_crop', NULL, 'chilli_anthracnose', NULL, 'Y');
    report(FALSE, 'refuses a photo_guess not loaded for this prototype');
  EXCEPTION WHEN OTHERS THEN
    report(SQLCODE = -2291, 'refuses a photo_guess not loaded for this prototype');
  END;
  BEGIN
    INSERT INTO scans (crop_id, water_nearby, demo_flag)
    VALUES ('test_crop', 'maybe', 'Y');
    report(FALSE, 'refuses an invalid water_nearby value');
  EXCEPTION WHEN OTHERS THEN
    report(SQLCODE = -2290, 'refuses an invalid water_nearby value');
  END;
  BEGIN
    FOR water_row IN (
      SELECT column_value AS water_value
        FROM TABLE(sys.odcivarchar2list('yes', 'no', 'not_sure'))
    ) LOOP
      INSERT INTO scans (crop_id, water_nearby, demo_flag)
      VALUES ('test_crop', water_row.water_value, 'Y');
    END LOOP;
    report(TRUE, 'accepts yes, no and not_sure for water_nearby');
  EXCEPTION WHEN OTHERS THEN
    report(FALSE, 'accepts documented water_nearby values: ' || SQLERRM);
  END;
  SELECT COUNT(*) INTO found
    FROM problems
   WHERE problem_id IN (
     'tomato_bacterial_spot', 'tomato_early_blight', 'tomato_healthy',
     'tomato_late_blight', 'tomato_leaf_mold', 'tomato_mosaic_virus',
     'tomato_septoria_leaf_spot', 'tomato_yellow_leaf_curl_virus'
   );
  report(found = 8, 'all 8 tomato photo labels from labels.json exist in problems');
  ROLLBACK;
END;
/
