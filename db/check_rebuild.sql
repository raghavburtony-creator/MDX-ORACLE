-- Read-only rebuild count check. Run as CROPAPP after all seed scripts.
-- Counts describe the repository seed data, not the runtime scans table.
-- This script does not modify data. A mismatch is a stop condition.

SET SERVEROUTPUT ON

DECLARE
  actual NUMBER;

  PROCEDURE count_rows(p_table VARCHAR2, p_expected NUMBER) IS
  BEGIN
    EXECUTE IMMEDIATE 'SELECT COUNT(*) FROM ' || p_table INTO actual;
    DBMS_OUTPUT.PUT_LINE(
      CASE WHEN actual = p_expected THEN 'PASS' ELSE 'FAIL' END
      || '  ' || p_table || ': ' || actual || ' rows; expected ' || p_expected
    );
  END;
BEGIN
  count_rows('sources', 6);
  count_rows('crops', 1);
  count_rows('problems', 17);
  count_rows('treatments', 91);
  count_rows('symptoms', 33);
  count_rows('trade_names', 89);
  count_rows('substance_status', 109);
  count_rows('residue_samples', 107);
  count_rows('residue_detections', 133);

  SELECT COUNT(*) INTO actual FROM scans;
  DBMS_OUTPUT.PUT_LINE(
    'INFO  scans: ' || actual
    || ' rows; runtime data is not seeded from the repository'
  );
END;
/
