-- My Reports checks (Issue #78). Run as CROPAPP after db/09_my_reports.sql.
-- All fixture writes are rolled back. Expect 5 PASS lines.

SET SERVEROUTPUT ON
DECLARE
  l_owner     VARCHAR2(64) := LOWER(RAWTOHEX(SYS_GUID()));
  l_other     VARCHAR2(64) := LOWER(RAWTOHEX(SYS_GUID()));
  l_report_id NUMBER;
  l_report2   NUMBER;
  l_refused   BOOLEAN := FALSE;
  l_replies   NUMBER;
  l_status    VARCHAR2(20);
BEGIN
  INSERT INTO farmer_reports
    (owner_hash, crop_id, problem_id, farmer_confirmed, description,
     location_precision, data_source, demo_flag, client_submission_id)
  VALUES
    (l_owner, 'tomato', 'tomato_early_blight', 'Y', 'Temporary my-reports test',
     'UNKNOWN', 'APP', 'N', 'check-my-reports-1')
  RETURNING report_id INTO l_report_id;

  -- The same farmer and the same key: refused.
  BEGIN
    INSERT INTO farmer_reports
      (owner_hash, crop_id, problem_id, farmer_confirmed, description,
       location_precision, data_source, demo_flag, client_submission_id)
    VALUES
      (l_owner, 'tomato', 'tomato_early_blight', 'Y', 'Temporary duplicate',
       'UNKNOWN', 'APP', 'N', 'check-my-reports-1');
  EXCEPTION
    WHEN DUP_VAL_ON_INDEX THEN l_refused := TRUE;
  END;
  IF NOT l_refused THEN
    RAISE_APPLICATION_ERROR(-20020, 'FAIL: a repeated key from the same farmer was accepted.');
  END IF;

  -- Another farmer may use the same key.
  INSERT INTO farmer_reports
    (owner_hash, crop_id, problem_id, farmer_confirmed, description,
     location_precision, data_source, demo_flag, client_submission_id)
  VALUES
    (l_other, 'tomato', 'tomato_early_blight', 'Y', 'Temporary other farmer',
     'UNKNOWN', 'APP', 'N', 'check-my-reports-1');

  -- Reports sent without a key are never treated as repeats of each other.
  FOR l_n IN 1 .. 2 LOOP
    INSERT INTO farmer_reports
      (owner_hash, crop_id, problem_id, farmer_confirmed, description,
       location_precision, data_source, demo_flag)
    VALUES
      (l_owner, 'tomato', 'tomato_early_blight', 'Y', 'Temporary no-key report ' || l_n,
       'UNKNOWN', 'APP', 'N');
  END LOOP;

  -- A reply is stored and does not change the status.
  INSERT INTO report_replies (report_id, body) VALUES (l_report_id, 'Temporary answer');
  SELECT COUNT(*) INTO l_replies FROM report_replies WHERE report_id = l_report_id;
  SELECT status INTO l_status FROM farmer_reports WHERE report_id = l_report_id;
  IF l_replies <> 1 OR l_status <> 'NEW' THEN
    RAISE_APPLICATION_ERROR(-20021, 'FAIL: a reply was not stored or changed the status.');
  END IF;

  -- The reply guard of POST /api/farmer-reports/{ref}/reply: no row while the status is NEW,
  -- one row while NEEDS_INFO, none for another farmer's report.
  INSERT INTO report_replies (report_id, body)
  SELECT report_id, 'Guard test' FROM farmer_reports
   WHERE report_id = l_report_id AND owner_hash = l_owner AND status = 'NEEDS_INFO';
  IF SQL%ROWCOUNT <> 0 THEN
    RAISE_APPLICATION_ERROR(-20022, 'FAIL: the reply guard accepted a NEW report.');
  END IF;
  UPDATE farmer_reports SET status = 'NEEDS_INFO' WHERE report_id = l_report_id;
  INSERT INTO report_replies (report_id, body)
  SELECT report_id, 'Guard test' FROM farmer_reports
   WHERE report_id = l_report_id AND owner_hash = l_owner AND status = 'NEEDS_INFO';
  IF SQL%ROWCOUNT <> 1 THEN
    RAISE_APPLICATION_ERROR(-20023, 'FAIL: the reply guard refused a NEEDS_INFO report.');
  END IF;
  INSERT INTO report_replies (report_id, body)
  SELECT report_id, 'Guard test' FROM farmer_reports
   WHERE report_id = l_report_id AND owner_hash = l_other AND status = 'NEEDS_INFO';
  IF SQL%ROWCOUNT <> 0 THEN
    RAISE_APPLICATION_ERROR(-20024, 'FAIL: the reply guard accepted another farmer.');
  END IF;

  -- One answer per officer request: a second reply is refused until the officer asks again.
  INSERT INTO farmer_reports
    (owner_hash, crop_id, problem_id, farmer_confirmed, description,
     location_precision, data_source, demo_flag, client_submission_id, status)
  VALUES
    (l_owner, 'tomato', 'tomato_early_blight', 'Y', 'Temporary one-reply test',
     'UNKNOWN', 'APP', 'N', 'check-my-reports-2', 'NEEDS_INFO')
  RETURNING report_id INTO l_report2;
  INSERT INTO report_reviews
    (report_id, reviewer_id, reviewer_role, reviewed_at, previous_status, decision, notes)
  VALUES
    (l_report2, 'check_my_reports_test', 'OFFICER', SYSTIMESTAMP - INTERVAL '1' HOUR,
     'NEW', 'NEEDS_INFO', 'Temporary question');
  FOR l_try IN 1 .. 2 LOOP
    INSERT INTO report_replies (report_id, body)
    SELECT r.report_id, 'One-reply test' FROM farmer_reports r
     WHERE r.report_id = l_report2 AND r.owner_hash = l_owner AND r.status = 'NEEDS_INFO'
       AND NOT EXISTS (
         SELECT 1 FROM report_replies p
          WHERE p.report_id = r.report_id
            AND p.created_at > (SELECT MAX(v.reviewed_at) FROM report_reviews v
                                 WHERE v.report_id = r.report_id AND v.decision = 'NEEDS_INFO'));
    IF (l_try = 1 AND SQL%ROWCOUNT <> 1) OR (l_try = 2 AND SQL%ROWCOUNT <> 0) THEN
      RAISE_APPLICATION_ERROR(-20025, 'FAIL: the one-reply rule is wrong at try ' || l_try || '.');
    END IF;
  END LOOP;

  DBMS_OUTPUT.PUT_LINE('PASS: the reply guard allows only the owner while NEEDS_INFO.');
  DBMS_OUTPUT.PUT_LINE('PASS: a second reply is refused until the officer asks again.');
  DBMS_OUTPUT.PUT_LINE('PASS: a repeated key from the same farmer is refused; another farmer may reuse it.');
  DBMS_OUTPUT.PUT_LINE('PASS: two reports without a key are both accepted.');
  DBMS_OUTPUT.PUT_LINE('PASS: a farmer reply is stored and leaves the status unchanged.');
  ROLLBACK;
END;
/
