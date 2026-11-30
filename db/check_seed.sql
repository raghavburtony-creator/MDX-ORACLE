-- Checks the loaded data. Run as CROPAPP after 03_seed.sql (Run script, F5).
-- Every line should say PASS. Nothing is changed.
-- PASS means the data loaded as typed. Whether it is right is checked against the PDF.

SET SERVEROUTPUT ON

DECLARE
  found NUMBER;
  PROCEDURE report(passed BOOLEAN, label VARCHAR2) IS
  BEGIN
    DBMS_OUTPUT.PUT_LINE(CASE WHEN passed THEN 'PASS' ELSE 'FAIL' END || '  ' || label);
  END;
  PROCEDURE count_rows(table_name VARCHAR2, expected NUMBER) IS
    actual NUMBER;
  BEGIN
    EXECUTE IMMEDIATE 'SELECT COUNT(*) FROM ' || table_name INTO actual;
    report(actual = expected, table_name || ': ' || actual || ' rows, expected ' || expected);
  END;
BEGIN
  count_rows('sources', 7);
  count_rows('crops', 3);
  count_rows('problems', 35);
  count_rows('treatments', 178);
  count_rows('symptoms', 49);
  count_rows('trade_names', 111);
  count_rows('substance_status', 110);
  SELECT COUNT(*) INTO found FROM problems WHERE crop_id = 'chilli';
  report(found = 9, 'chilli: 9 problem records');
  SELECT COUNT(*) INTO found FROM problems WHERE crop_id = 'cabbage';
  report(found = 9, 'cabbage: 9 problem records');
  SELECT COUNT(*) INTO found FROM treatments
   WHERE problem_id = 'tomato_early_blight' AND active_ingredient = 'Azoxystrobin'
     AND dose_value = 1 AND dose_unit = 'mL/L' AND phi_days = 3;
  report(found = 1, 'early blight: azoxystrobin 1 mL per litre, 3 days before harvest');
  SELECT COUNT(*) INTO found FROM treatments
   WHERE problem_id = 'tomato_early_blight' AND active_ingredient = 'Difenoconazole'
     AND phi_days = 7;
  report(found = 1, 'early blight: difenoconazole, 7 days before harvest');
  SELECT COUNT(*) INTO found FROM treatments t
    JOIN substance_status s ON LOWER(s.active_ingredient) = LOWER(t.active_ingredient)
   WHERE t.problem_id = 'tomato_whitefly' AND t.active_ingredient = 'Acetamiprid'
     AND s.status = 'PHASE_OUT';
  report(found = 1, 'whitefly: acetamiprid is on the phase-out list');
  SELECT COUNT(*) INTO found FROM treatments t
   WHERE t.product_type = 'chemical'
     AND NOT EXISTS (SELECT 1 FROM trade_names n WHERE n.active_ingredient = t.active_ingredient);
  report(found = 0, 'every chemical treatment is spelled as in the trade name table');
  SELECT COUNT(*) INTO found FROM trade_names WHERE trade_name LIKE '%Match%';
  report(found = 2, 'both products called Match are there');
END;
/
