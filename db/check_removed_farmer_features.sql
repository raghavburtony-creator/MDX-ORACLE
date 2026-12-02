-- Issue #180: verify retired farmer features and NASA metadata are absent.
SET SERVEROUTPUT ON

DECLARE
  l_count NUMBER;
BEGIN
  SELECT COUNT(*) INTO l_count
    FROM user_tables
   WHERE table_name IN (
     'FARMS','FIELDS','CROP_PROFILES','CROP_NOTES','CROP_CYCLES',
     'OBSERVATIONS','ACTIVITIES','TREATMENT_RECORDS','HARVESTS'
   );
  DBMS_OUTPUT.PUT_LINE(CASE WHEN l_count = 0
    THEN 'PASS: retired farm/field/profile/history tables are absent'
    ELSE 'FAIL: ' || l_count || ' retired tables remain' END);

  SELECT COUNT(*) INTO l_count
    FROM user_tables
   WHERE table_name = 'ENV_OBSERVATIONS';
  DBMS_OUTPUT.PUT_LINE(CASE WHEN l_count = 1
    THEN 'PASS: shared weather cache remains'
    ELSE 'FAIL: env_observations is missing' END);

  SELECT COUNT(*) INTO l_count
    FROM user_tab_columns
   WHERE table_name = 'ENV_OBSERVATIONS'
     AND column_name IN ('RETRIEVED_AT','SPATIAL_RESOLUTION');
  DBMS_OUTPUT.PUT_LINE(CASE WHEN l_count = 0
    THEN 'PASS: NASA-only cache metadata columns are absent'
    ELSE 'FAIL: ' || l_count || ' NASA-only cache columns remain' END);

  SELECT COUNT(*) INTO l_count
    FROM env_observations
   WHERE source_id = 'NASA_GPM_IMERG_EARLY';
  DBMS_OUTPUT.PUT_LINE(CASE WHEN l_count = 0
    THEN 'PASS: NASA GPM cache rows are absent'
    ELSE 'FAIL: ' || l_count || ' NASA GPM rows remain' END);

  SELECT COUNT(*) INTO l_count
    FROM env_observations
   WHERE source_id = 'OPEN_METEO';
  DBMS_OUTPUT.PUT_LINE('INFO: Open-Meteo weather rows currently present: ' || l_count);
END;
/
