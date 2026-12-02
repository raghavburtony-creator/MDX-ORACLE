-- Issue #70: verify the additive environmental cache and D-42 locality shape.
SET SERVEROUTPUT ON

DECLARE
  l_count NUMBER;
BEGIN
  SELECT COUNT(*) INTO l_count
    FROM user_tables WHERE table_name = 'ENV_OBSERVATIONS';
  DBMS_OUTPUT.PUT_LINE(CASE WHEN l_count = 1 THEN 'PASS: env_observations exists' ELSE 'FAIL: env_observations missing' END);

  SELECT COUNT(*) INTO l_count
    FROM user_tab_columns
   WHERE table_name = 'ENV_OBSERVATIONS'
     AND column_name IN ('LOCALITY','OBSERVED_AT','SOURCE_ID','METRIC','VALUE','UNIT','QUALITY','LOCATION_PRECISION','RETRIEVED_AT','SPATIAL_RESOLUTION');
  DBMS_OUTPUT.PUT_LINE(CASE WHEN l_count = 10 THEN 'PASS: all 10 expected columns exist' ELSE 'FAIL: expected 10 columns, found ' || l_count END);

  SELECT COUNT(*) INTO l_count
    FROM user_constraints
   WHERE table_name = 'ENV_OBSERVATIONS'
     AND constraint_name = 'ENV_OBSERVATIONS_PK'
     AND constraint_type = 'P';
  DBMS_OUTPUT.PUT_LINE(CASE WHEN l_count = 1 THEN 'PASS: composite primary key exists' ELSE 'FAIL: composite primary key missing' END);

  SELECT COUNT(*) INTO l_count
    FROM user_indexes
   WHERE table_name = 'ENV_OBSERVATIONS'
     AND index_name = 'ENV_OBSERVATIONS_TIME_IX';
  DBMS_OUTPUT.PUT_LINE(CASE WHEN l_count = 1 THEN 'PASS: locality/time index exists' ELSE 'FAIL: locality/time index missing' END);

  SELECT COUNT(*) INTO l_count
    FROM user_tab_columns
   WHERE table_name = 'ENV_OBSERVATIONS'
     AND column_name IN ('LOCALITY_ID','GEOM','LATITUDE','LONGITUDE');
  DBMS_OUTPUT.PUT_LINE(CASE WHEN l_count = 0 THEN 'PASS: no spatial key, geometry or coordinate columns (D-42)' ELSE 'FAIL: unexpected spatial columns found' END);
END;
/
