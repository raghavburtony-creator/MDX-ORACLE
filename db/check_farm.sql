-- Checks db/07_farm.sql. Run as CROPAPP after it (Run script, F5). Every line should say PASS (9).

SET SERVEROUTPUT ON

DECLARE
  found NUMBER;
BEGIN
  FOR t IN (SELECT column_value AS name FROM TABLE(sys.odcivarchar2list(
              'FARMS', 'FIELDS', 'CROP_PROFILES', 'CROP_NOTES', 'CROP_CYCLES',
              'OBSERVATIONS', 'ACTIVITIES', 'TREATMENT_RECORDS', 'HARVESTS')))
  LOOP
    SELECT COUNT(*) INTO found FROM user_tables WHERE table_name = t.name;
    DBMS_OUTPUT.PUT_LINE(CASE WHEN found = 1 THEN 'PASS' ELSE 'FAIL' END
                         || '  table ' || t.name);
  END LOOP;
END;
/
