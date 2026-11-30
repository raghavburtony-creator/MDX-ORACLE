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
  count_rows('sources', 7);
  count_rows('crops', 3);
  count_rows('problems', 35);
  count_rows('treatments', 178);
  count_rows('symptoms', 49);
  count_rows('trade_names', 111);
  count_rows('substance_status', 110);
  count_rows('residue_samples', 107);
  count_rows('residue_detections', 133);

  SELECT COUNT(*) INTO actual FROM scans;
  DBMS_OUTPUT.PUT_LINE(
    'INFO  scans: ' || actual
    || ' rows; runtime data is not seeded from the repository'
  );
END;
/
