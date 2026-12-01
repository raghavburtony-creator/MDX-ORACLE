-- Checks advice_pkg. Run as CROPAPP after 03_seed_tomato.sql and 02_advice_pkg.sql
-- (Run script, F5). Every line should say PASS.
-- Some checks add test rows; they are rolled back, so nothing is changed.
-- Expected values: FAREI printed p.430, 432, 435 and 436, with a 16 L tank.

SET SERVEROUTPUT ON
SET DEFINE OFF

DECLARE
  found NUMBER;
  PROCEDURE report(passed BOOLEAN, label VARCHAR2) IS
  BEGIN
    DBMS_OUTPUT.PUT_LINE(CASE WHEN passed THEN 'PASS' ELSE 'FAIL' END || '  ' || label);
  END;
  -- One treatment, found by product name (or by ingredient when it has none).
  -- hidden NULL means shown; amount NULL means no amount.
  PROCEDURE expect_row(problem VARCHAR2, days NUMBER, item VARCHAR2,
                       hidden VARCHAR2, amount NUMBER, unit VARCHAR2, label VARCHAR2) IS
    matches NUMBER;
  BEGIN
    SELECT COUNT(*) INTO matches
      FROM TABLE(advice_pkg.allowed_treatments(problem, days, 'no', 16)) a
     WHERE NVL(a.product_name, a.active_ingredient) = item
       AND NVL(a.hide_reason, '-') = NVL(hidden, '-')
       AND NVL(a.amount_per_tank, -1) = NVL(amount, -1)
       AND NVL(a.amount_unit, '-') = NVL(unit, '-');
    report(matches = 1, label);
  END;
  PROCEDURE expect_product(typed VARCHAR2, ingredient VARCHAR2, expected_status VARCHAR2,
                           expected_rows NUMBER) IS
    all_rows NUMBER;
    matches  NUMBER;
  BEGIN
    SELECT COUNT(*),
           COUNT(CASE WHEN NVL(c.active_ingredient, '-') = NVL(ingredient, '-')
                       AND c.status = expected_status THEN 1 END)
      INTO all_rows, matches
      FROM TABLE(advice_pkg.check_product(typed)) c;
    report(all_rows = expected_rows AND matches = 1,
           'check product "' || typed || '": ' || NVL(ingredient, 'no match') || ' ' || expected_status);
  END;
BEGIN
  -- Amount per tank
  SELECT COUNT(*) INTO found FROM treatments
   WHERE problem_id = 'tomato_early_blight' AND active_ingredient = 'Azoxystrobin'
     AND advice_pkg.dose_per_tank(treatment_id, 16) = 16
     AND advice_pkg.dose_unit_per_tank(treatment_id) = 'mL';
  report(found = 1, 'dose per tank: azoxystrobin 16 mL');
  SELECT COUNT(*) INTO found FROM treatments
   WHERE problem_id = 'tomato_whitefly' AND active_ingredient = 'Flonicamid'
     AND advice_pkg.dose_per_tank(treatment_id, 16) = 3.2
     AND advice_pkg.dose_unit_per_tank(treatment_id) = 'g';
  report(found = 1, 'dose per tank: flonicamid 3.2 g');

  -- Early blight (demo, photo)
  expect_row('tomato_early_blight', 3, 'Azoxystrobin', NULL, 16, 'mL',
             'early blight, 3 days: azoxystrobin shown, 16 mL');
  expect_row('tomato_early_blight', 3, 'Difenoconazole', 'HARVEST_WAIT', NULL, NULL,
             'early blight, 3 days: difenoconazole hidden (7-day wait), no amount');
  expect_row('tomato_early_blight', 3, 'Fungus Leaf Control', NULL, 8, 'mL',
             'early blight, 3 days: Fungus Leaf Control shown, 8 mL');
  expect_row('tomato_early_blight', 3, 'PF Control 83', NULL, 20.8, 'mL',
             'early blight, 3 days: PF Control 83 shown, 20.8 mL');
  expect_row('tomato_early_blight', 7, 'Difenoconazole', NULL, 8, 'mL',
             'early blight, 7 days: difenoconazole shown, 8 mL');
  SELECT COUNT(*) INTO found
    FROM TABLE(advice_pkg.allowed_treatments('tomato_early_blight', 7, 'no', 16))
   WHERE partner_name = 'Complement Super' AND partner_amount_per_tank = 8
     AND partner_amount_unit = 'mL';
  report(found = 1, 'early blight, 7 days: partner Complement Super 8 mL');
  SELECT COUNT(*) INTO found
    FROM TABLE(advice_pkg.allowed_treatments('tomato_early_blight', 1, 'no', 16))
   WHERE hide_reason IS NULL AND product_type = 'biological';
  report(found = 2, 'early blight, 1 day: 2 natural products shown');
  SELECT COUNT(*) INTO found
    FROM TABLE(advice_pkg.allowed_treatments('tomato_early_blight', 1, 'no', 16))
   WHERE hide_reason = 'HARVEST_WAIT' AND product_type = 'chemical';
  report(found = 2, 'early blight, 1 day: 2 chemicals hidden');

  -- Whitefly (demo, typed)
  SELECT COUNT(*) INTO found
    FROM TABLE(advice_pkg.allowed_treatments('tomato_whitefly', 7, 'no', 16))
   WHERE hide_reason IS NULL;
  report(found = 10, 'whitefly, 7 days: 10 products shown');
  expect_row('tomato_whitefly', 7, 'Acetamiprid', 'PHASE_OUT', NULL, NULL,
             'whitefly, 7 days: acetamiprid hidden, being phased out');
  expect_row('tomato_whitefly', 0, 'Acetamiprid', 'PHASE_OUT', NULL, NULL,
             'whitefly, 0 days: the legal reason comes before the harvest wait');
  expect_row('tomato_whitefly', 7, 'Flonicamid', NULL, 3.2, 'g',
             'whitefly, 7 days: flonicamid shown, 3.2 g');
  SELECT COUNT(*) INTO found
    FROM TABLE(advice_pkg.allowed_treatments('tomato_whitefly', 7, 'no', 16))
   WHERE product_name = 'Natrasoap' AND amount_per_tank = 240
     AND partner_amount_per_tank = 32;
  report(found = 1, 'whitefly: Natrasoap 240 mL with 32 mL of its partner oil');
  SELECT COUNT(*) INTO found
    FROM TABLE(advice_pkg.allowed_treatments('tomato_whitefly', 7, 'no'))
   WHERE amount_per_tank IS NOT NULL OR partner_amount_per_tank IS NOT NULL;
  report(found = 0, 'no tank size: no amounts');

  -- Order: shown first; natural first near water
  SELECT COUNT(*) INTO found
    FROM TABLE(advice_pkg.allowed_treatments('tomato_whitefly', 7, 'not_sure', 16)) a,
         TABLE(advice_pkg.allowed_treatments('tomato_whitefly', 7, 'not_sure', 16)) b
   WHERE a.sort_order < b.sort_order
     AND ((a.hide_reason IS NOT NULL AND b.hide_reason IS NULL)
          OR (a.hide_reason IS NULL AND b.hide_reason IS NULL
              AND a.product_type = 'chemical' AND b.product_type = 'biological'));
  report(found = 0, 'order: hidden last, and natural before chemical when water is not sure');

  -- Legal filter over every problem
  SELECT COUNT(*) INTO found
    FROM problems p, TABLE(advice_pkg.allowed_treatments(p.problem_id, 365, 'no')) a,
         treatments t
   WHERE t.treatment_id = a.treatment_id AND a.hide_reason IS NULL
     AND EXISTS (SELECT 1 FROM substance_status s
                  WHERE s.status IN ('BANNED', 'PHASE_OUT')
                    AND advice_pkg.norm_name(s.active_ingredient) IN
                        (advice_pkg.norm_name(a.active_ingredient),
                         advice_pkg.norm_name(a.active_ingredient_2),
                         advice_pkg.norm_name(t.partner_active_ingredient)));
  report(found = 0, 'all problems: nothing banned or phased out is ever shown');
  SELECT COUNT(*) INTO found
    FROM problems p, TABLE(advice_pkg.allowed_treatments(p.problem_id, 365, 'no')) a
   WHERE a.hide_reason = 'PHASE_OUT'
     AND a.active_ingredient IN ('Acetamiprid', 'Lufenuron');
  report(found = 4, 'all problems: acetamiprid (3) and lufenuron (1) hidden');
  SELECT COUNT(*) INTO found
    FROM TABLE(advice_pkg.allowed_treatments('tomato_mosaic_virus', 7, 'no', 16));
  report(found = 0, 'virus: no product');

  -- Product check
  expect_product('Lindane', 'Lindane', 'BANNED', 1);
  expect_product('paraquat', 'Paraquat Dichloride', 'RESTRICTED', 1);
  expect_product('  ACETAMIPRID ', 'Acetamiprid', 'PHASE_OUT', 1);
  expect_product('Match', 'Lufenuron', 'PHASE_OUT', 2);
  expect_product('Match', 'Oxyfluorfen', 'UNKNOWN', 2);
  -- Dipel and Karate Zeon: only in treatments no person has checked, so not RECOMMENDED (D-38).
  expect_product('Dipel', 'Bacillus thuringiensis', 'UNKNOWN', 1);
  expect_product('xyz123', NULL, 'UNKNOWN', 1);
  -- Spellings as printed on the official banned list
  expect_product('D.D.T', 'D.D.T', 'BANNED', 1);
  expect_product('PCP', 'PCP', 'BANNED', 1);
  expect_product('Toxafene', 'Toxafene', 'BANNED', 1);
  SELECT COUNT(*) INTO found FROM TABLE(advice_pkg.check_product('ab'));
  report(found = 0, 'check product: under 3 characters gives nothing');
  -- Accents are ignored. UNISTR keeps this file plain text: \00E9 is e with an acute accent.
  SELECT CASE WHEN COUNT(*) = 1 AND COUNT(CASE WHEN c.status = 'PHASE_OUT' THEN 1 END) = 1
              THEN 1 ELSE 0 END
    INTO found
    FROM TABLE(advice_pkg.check_product(TO_CHAR(UNISTR('luf\00E9nuron')))) c;
  report(found = 1, 'check product: a name typed with an accent finds the listed one');
  expect_product('karate zeon', 'Lambda-cyhalothrin', 'UNKNOWN', 1);

  -- Rules the tomato data can't show, using test rows that are rolled back
  SAVEPOINT test_rows;
  INSERT INTO substance_status (active_ingredient, status) VALUES ('peppermint OIL', 'BANNED');
  expect_row('tomato_whitefly', 7, 'Ecotec', 'BANNED', NULL, NULL,
             'banned second ingredient hides the product, whatever the capitals');
  INSERT INTO substance_status (active_ingredient, status) VALUES ('Flonicamid', 'RESTRICTED');
  SELECT COUNT(*) INTO found
    FROM TABLE(advice_pkg.allowed_treatments('tomato_whitefly', 7, 'no', 16))
   WHERE active_ingredient = 'Flonicamid' AND restricted_flag = 'Y' AND hide_reason IS NULL;
  report(found = 1, 'restricted is flagged, not hidden');
  expect_product('Flonicamid', 'Flonicamid', 'RESTRICTED', 1);
  INSERT INTO treatments (problem_id, product_name, active_ingredient, product_type,
                          application_method, instruction_text, source_page)
  VALUES ('tomato_cutworm', 'Test bait', 'Test ingredient', 'chemical', 'BAIT',
          'Test instruction', 1);
  expect_row('tomato_cutworm', 0, 'Test bait', NULL, NULL, NULL,
             'bait: shown with no amount and no harvest rule');
  -- Names spelled differently from the list. BAIT needs no dose, so none is made up.
  INSERT INTO substance_status (active_ingredient, status)
  VALUES ('Lambda-cyhalothrin', 'PHASE_OUT');
  INSERT INTO treatments (problem_id, product_name, active_ingredient, product_type,
                          application_method, instruction_text, source_page)
  VALUES ('tomato_cutworm', 'Test spelling', 'Lambda cyhalothrin', 'chemical', 'BAIT',
          'Test instruction', 1);
  expect_row('tomato_cutworm', 0, 'Test spelling', 'PHASE_OUT', NULL, NULL,
             'a name without the list''s hyphen is still hidden');
  -- Both typed forms give the same rows, and every row carries the list status
  SELECT COUNT(*) INTO found FROM (
    (SELECT matched_name, match_type, active_ingredient, status, list_name
       FROM TABLE(advice_pkg.check_product('lambda-cyhalothrin'))
     MINUS
     SELECT matched_name, match_type, active_ingredient, status, list_name
       FROM TABLE(advice_pkg.check_product('Lambda Cyhalothrin')))
    UNION ALL
    (SELECT matched_name, match_type, active_ingredient, status, list_name
       FROM TABLE(advice_pkg.check_product('Lambda Cyhalothrin'))
     MINUS
     SELECT matched_name, match_type, active_ingredient, status, list_name
       FROM TABLE(advice_pkg.check_product('lambda-cyhalothrin'))));
  SELECT CASE WHEN found = 0 AND COUNT(*) = 1
               AND COUNT(CASE WHEN c.status = 'PHASE_OUT' THEN 1 END) = 1
              THEN 1 ELSE 0 END
    INTO found
    FROM TABLE(advice_pkg.check_product('lambda-cyhalothrin')) c;
  report(found = 1, 'check product: both spellings give the same single row, being phased out');
  INSERT INTO treatments (problem_id, product_name, active_ingredient, product_type,
                          application_method, instruction_text, source_page)
  VALUES ('tomato_cutworm', 'Test accent', TO_CHAR(UNISTR('Luf\00E9nuron')), 'chemical',
          'BAIT', 'Test instruction', 1);
  expect_row('tomato_cutworm', 0, 'Test accent', 'PHASE_OUT', NULL, NULL,
             'an accent in the name does not get a product past the legal list');
  INSERT INTO treatments (problem_id, product_name, active_ingredient, product_type,
                          application_method, partner_name, partner_active_ingredient,
                          instruction_text, source_page)
  VALUES ('tomato_cutworm', 'Test partner', 'Test ingredient', 'chemical', 'BAIT',
          'Test partner product', 'acetamiprid', 'Test instruction', 1);
  expect_row('tomato_cutworm', 0, 'Test partner', 'PHASE_OUT', NULL, NULL,
             'a phased-out partner ingredient hides the whole product');
  INSERT INTO substance_status (active_ingredient, status)
  VALUES ('Test restricted partner', 'RESTRICTED');
  INSERT INTO treatments (problem_id, product_name, active_ingredient, product_type,
                          application_method, partner_name, partner_active_ingredient,
                          instruction_text, source_page)
  VALUES ('tomato_cutworm', 'Test restricted', 'Test ingredient', 'chemical', 'BAIT',
          'Test partner product', 'test-restricted partner', 'Test instruction', 1);
  SELECT COUNT(*) INTO found
    FROM TABLE(advice_pkg.allowed_treatments('tomato_cutworm', 0, 'no', 16))
   WHERE product_name = 'Test restricted' AND restricted_flag = 'Y' AND hide_reason IS NULL;
  report(found = 1, 'a restricted partner ingredient flags the product');
  ROLLBACK TO test_rows;

  -- Bad input is refused
  BEGIN
    SELECT COUNT(*) INTO found
      FROM TABLE(advice_pkg.allowed_treatments('no_such_problem', 7, 'no', 16));
    report(FALSE, 'unknown problem refused');
  EXCEPTION WHEN OTHERS THEN report(SQLCODE = -20001, 'unknown problem refused');
  END;
  BEGIN
    SELECT COUNT(*) INTO found
      FROM TABLE(advice_pkg.allowed_treatments('tomato_whitefly', -1, 'no', 16));
    report(FALSE, 'negative days refused');
  EXCEPTION WHEN OTHERS THEN report(SQLCODE = -20002, 'negative days refused');
  END;
  BEGIN
    SELECT COUNT(*) INTO found
      FROM TABLE(advice_pkg.allowed_treatments('tomato_whitefly', 7, 'maybe', 16));
    report(FALSE, 'unknown water answer refused');
  EXCEPTION WHEN OTHERS THEN report(SQLCODE = -20003, 'unknown water answer refused');
  END;
  BEGIN
    SELECT COUNT(*) INTO found
      FROM TABLE(advice_pkg.allowed_treatments('tomato_whitefly', 7, 'no', 0));
    report(FALSE, 'tank of 0 litres refused');
  EXCEPTION WHEN OTHERS THEN report(SQLCODE = -20004, 'tank of 0 litres refused');
  END;
  BEGIN
    found := advice_pkg.dose_per_tank(-1, 16);
    report(FALSE, 'unknown treatment refused');
  EXCEPTION WHEN OTHERS THEN report(SQLCODE = -20005, 'unknown treatment refused');
  END;
EXCEPTION
  WHEN OTHERS THEN
    ROLLBACK;
    RAISE;
END;
/
