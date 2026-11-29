-- Checks the tables. Run as CROPAPP after 01_tables.sql (Run script, F5).
-- Every line should say PASS. The test rows are rolled back.

SET SERVEROUTPUT ON

DECLARE
  found NUMBER;
BEGIN
  FOR t IN (SELECT column_value AS name FROM TABLE(sys.odcivarchar2list(
              'CROPS', 'PROBLEMS', 'SYMPTOMS', 'TREATMENTS', 'TRADE_NAMES',
              'SUBSTANCE_STATUS', 'RESIDUE_SAMPLES', 'RESIDUE_DETECTIONS', 'SCANS')))
  LOOP
    SELECT COUNT(*) INTO found FROM user_tables WHERE table_name = t.name;
    DBMS_OUTPUT.PUT_LINE(CASE WHEN found = 1 THEN 'PASS' ELSE 'FAIL' END
                         || '  table ' || t.name);
  END LOOP;
END;
/

DECLARE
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
  ROLLBACK;
END;
/
