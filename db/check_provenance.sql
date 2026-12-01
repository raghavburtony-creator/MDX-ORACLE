-- Checks sources and verification (#58, D-32, D-38). Run as CROPAPP after 03_seed_tomato.sql,
-- 06_seed_residue.sql and 02_advice_pkg.sql (Run script, F5). Every line should say PASS.
-- Some checks change a test row; it is rolled back, so nothing is changed.
-- PASS means the records name a source and the rules use the status. Whether a value is
-- right is for the person who marks it VERIFIED.

SET SERVEROUTPUT ON
SET DEFINE OFF

DECLARE
  found    NUMBER;
  checked  NUMBER;
  PROCEDURE report(passed BOOLEAN, label VARCHAR2) IS
  BEGIN
    DBMS_OUTPUT.PUT_LINE(CASE WHEN passed THEN 'PASS' ELSE 'FAIL' END || '  ' || label);
  END;
  PROCEDURE no_source(p_table VARCHAR2) IS
    missing NUMBER;
  BEGIN
    EXECUTE IMMEDIATE 'SELECT COUNT(*) FROM ' || p_table || ' WHERE source_id IS NULL'
      INTO missing;
    report(missing = 0, p_table || ', rows with no source = ' || missing || ', expected 0');
  END;
  -- One row for the typed name, with this status, verification and source (NULL = no source).
  PROCEDURE expect_product(typed VARCHAR2, p_status VARCHAR2, p_verification VARCHAR2,
                           p_source VARCHAR2) IS
    all_rows NUMBER;
    matches  NUMBER;
  BEGIN
    SELECT COUNT(*),
           COUNT(CASE WHEN c.status = p_status
                       AND c.verification_status = p_verification
                       AND NVL(c.source_id, '-') = NVL(p_source, '-')
                       AND (p_source IS NULL OR c.source_title IS NOT NULL) THEN 1 END)
      INTO all_rows, matches
      FROM TABLE(advice_pkg.check_product(typed)) c;
    report(all_rows = 1 AND matches = 1,
           'check product "' || typed || '" is ' || p_status || ', ' || p_verification);
  END;
BEGIN
  SELECT COUNT(*) INTO found FROM sources;
  report(found = 7, 'sources loaded = ' || found || ', expected 7');
  no_source('problems');
  no_source('treatments');
  no_source('substance_status');
  no_source('residue_samples');

  -- Only the rows a person checked (data/README.md "Checked so far").
  SELECT COUNT(*),
         COUNT(CASE WHEN problem_id IN ('tomato_early_blight', 'tomato_whitefly')
                     AND verified_by IS NOT NULL AND verified_at IS NOT NULL THEN 1 END)
    INTO found, checked
    FROM treatments WHERE verification_status = 'VERIFIED';
  report(found = 15 AND checked = 15, 'verified treatments are the 15 checked rows');
  SELECT COUNT(*) INTO found FROM (
    SELECT verification_status FROM sources
    UNION ALL SELECT verification_status FROM problems
    UNION ALL SELECT verification_status FROM substance_status
    UNION ALL SELECT verification_status FROM residue_samples)
   WHERE verification_status = 'VERIFIED';
  report(found = 0, 'nothing else is marked verified');
  SELECT COUNT(*) INTO found FROM residue_samples
   WHERE NVL(demo_flag, '-') <> 'N' OR data_source IS NULL;
  report(found = 0, 'residue results are marked as official, not demo');

  -- Treatments carry their source and status to the app.
  SELECT COUNT(*) INTO found
    FROM TABLE(advice_pkg.allowed_treatments('tomato_early_blight', 3, 'no', 16))
   WHERE verification_status = 'VERIFIED' AND source_id = 'FAREI_GUIDE_2019'
     AND source_title = 'FAREI Guide Agricole 2019' AND source_page IS NOT NULL;
  report(found = 4, 'early blight, 4 treatments verified with title and page');
  SELECT COUNT(*),
         COUNT(CASE WHEN verification_status = 'UNVERIFIED' AND source_title IS NOT NULL
                    THEN 1 END)
    INTO found, checked
    FROM TABLE(advice_pkg.allowed_treatments('tomato_aphid', 7, 'no', 16));
  report(found > 0 AND found = checked, 'aphid, every treatment says UNVERIFIED');

  -- Check my product (D-17, D-38).
  expect_product('Azoxystrobin', 'RECOMMENDED', 'VERIFIED', 'FAREI_GUIDE_2019');
  expect_product('Dipel', 'UNKNOWN', 'UNVERIFIED', 'FAREI_GUIDE_2019');
  expect_product('xyz123', 'UNKNOWN', 'UNKNOWN', NULL);
  expect_product('Lindane', 'BANNED', 'UNVERIFIED', 'MU_BANNED_DCCA');
  expect_product('Acetamiprid', 'PHASE_OUT', 'UNVERIFIED', 'MU_PHASEOUT_DCCB');
  expect_product('paraquat', 'RESTRICTED', 'UNVERIFIED', 'MCAF_RESTRICTED_PRODUCTS');

  -- The rule follows the status of the row, using a test row that is rolled back.
  SAVEPOINT test_rows;
  INSERT INTO treatments (problem_id, product_name, active_ingredient, product_type,
                          application_method, instruction_text, source_page, source_id)
  VALUES ('tomato_cutworm', 'Test product', 'Test ingredient', 'chemical', 'BAIT',
          'Test instruction', 1, 'FAREI_GUIDE_2019');
  expect_product('Test ingredient', 'UNKNOWN', 'UNVERIFIED', 'FAREI_GUIDE_2019');
  UPDATE treatments
     SET verification_status = 'VERIFIED', verified_by = 'Test', verified_at = SYSDATE
   WHERE product_name = 'Test product';
  expect_product('Test ingredient', 'RECOMMENDED', 'VERIFIED', 'FAREI_GUIDE_2019');
  UPDATE treatments SET verification_status = 'SUPERSEDED' WHERE product_name = 'Test product';
  expect_product('Test ingredient', 'UNKNOWN', 'SUPERSEDED', 'FAREI_GUIDE_2019');
  ROLLBACK TO test_rows;
END;
/
