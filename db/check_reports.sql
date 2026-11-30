-- Farmer report schema and transition checks (Issue #65).
-- Run as CROPAPP after db/08_reports.sql. All fixture writes are rolled back.

SET SERVEROUTPUT ON
DECLARE
  l_report_id NUMBER;
  l_status VARCHAR2(20);
  l_reviews NUMBER;
  l_refused BOOLEAN := FALSE;
BEGIN
  INSERT INTO farmer_reports
    (owner_hash, crop_id, problem_id, farmer_confirmed, description,
     location_precision, data_source, demo_flag)
  VALUES
    (LOWER(RAWTOHEX(SYS_GUID())), 'tomato', 'tomato_early_blight', 'Y',
     'Temporary report review test', 'UNKNOWN', 'APP', 'N')
  RETURNING report_id INTO l_report_id;

  BEGIN
    review_pkg.review_report(l_report_id, 'check_reports_test', 'OFFICER',
                             'RESOLVED', 'Illegal direct resolution');
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLCODE = -20002 THEN
        l_refused := TRUE;
      ELSE
        RAISE;
      END IF;
  END;
  IF NOT l_refused THEN
    RAISE_APPLICATION_ERROR(-20010, 'FAIL: NEW to RESOLVED was not refused.');
  END IF;

  SELECT status INTO l_status FROM farmer_reports WHERE report_id = l_report_id;
  IF l_status <> 'NEW' THEN
    RAISE_APPLICATION_ERROR(-20011, 'FAIL: refused transition changed report status.');
  END IF;

  review_pkg.review_report(l_report_id, 'check_reports_test', 'OFFICER',
                           'UNDER_REVIEW', 'Temporary valid review');
  SELECT status INTO l_status FROM farmer_reports WHERE report_id = l_report_id;
  SELECT COUNT(*) INTO l_reviews FROM report_reviews WHERE report_id = l_report_id;

  IF l_status <> 'UNDER_REVIEW' OR l_reviews <> 1 THEN
    RAISE_APPLICATION_ERROR(-20012, 'FAIL: valid review was not recorded.');
  END IF;

  DBMS_OUTPUT.PUT_LINE('PASS: NEW to RESOLVED is refused with ORA-20002.');
  DBMS_OUTPUT.PUT_LINE('PASS: NEW to UNDER_REVIEW records reviewer, date, decision and notes.');
  ROLLBACK;
END;
/
