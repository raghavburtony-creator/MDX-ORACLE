-- Checks the loaded residue results. Run as CROPAPP after 06_seed_residue.sql (Run script, F5).
-- Needs advice_pkg (02_advice_pkg.sql) for the list at the end.
-- Every PASS/FAIL line should say PASS. Nothing is changed. The list at the end is for information.
-- PASS means the data loaded as typed. Whether it is right is checked against the reports.
-- Months print as 'Oct 2025': Database Actions shows output holding '2025-10:' as an error.

SET SERVEROUTPUT ON

DECLARE
  found NUMBER;
  PROCEDURE report(passed BOOLEAN, label VARCHAR2) IS
  BEGIN
    DBMS_OUTPUT.PUT_LINE(CASE WHEN passed THEN 'PASS' ELSE 'FAIL' END || '  ' || label);
  END;
  -- Expected for one report month: samples, samples with nothing found, samples with a pesticide
  -- above the limit, samples with a pesticide not recommended for the crop.
  PROCEDURE count_month(p_month DATE, p_samples NUMBER, p_clean NUMBER, p_above NUMBER,
                        p_not_recommended NUMBER) IS
    v_samples NUMBER;
    v_clean NUMBER;
    v_above NUMBER;
    v_not_recommended NUMBER;
  BEGIN
    SELECT COUNT(*),
           COUNT(CASE WHEN d.sample_id IS NULL THEN 1 END),
           COUNT(CASE WHEN d.over_flag = 'Y' THEN 1 END),
           COUNT(CASE WHEN d.not_recommended_flag = 'Y' THEN 1 END)
      INTO v_samples, v_clean, v_above, v_not_recommended
      FROM residue_samples s
      LEFT JOIN (SELECT sample_id,
                        MAX(above_limit) AS over_flag,
                        MAX(not_recommended) AS not_recommended_flag
                   FROM residue_detections
                  GROUP BY sample_id) d ON d.sample_id = s.sample_id
     WHERE s.report_month = p_month;
    report(v_samples = p_samples AND v_clean = p_clean AND v_above = p_above
             AND v_not_recommended = p_not_recommended,
           TO_CHAR(p_month, 'Mon YYYY', 'NLS_DATE_LANGUAGE=ENGLISH') || ': samples ' || v_samples || ' of ' || p_samples
           || ', nothing found ' || v_clean || ' of ' || p_clean
           || ', above limit ' || v_above || ' of ' || p_above
           || ', not recommended ' || v_not_recommended || ' of ' || p_not_recommended);
  END;
  -- A result read from a report, which the report marks as above the legal limit.
  PROCEDURE excess(p_month DATE, p_crop VARCHAR2, p_locality VARCHAR2, p_pesticide VARCHAR2,
                   p_amount NUMBER, p_limit NUMBER) IS
    v_rows NUMBER;
  BEGIN
    SELECT COUNT(*) INTO v_rows
      FROM residue_samples s
      JOIN residue_detections d ON d.sample_id = s.sample_id
     WHERE s.report_month = p_month AND s.crop = p_crop
       AND NVL(s.locality, '-') = NVL(p_locality, '-')
       AND d.pesticide = p_pesticide AND d.amount_mgkg = p_amount AND d.mrl_mgkg = p_limit
       AND d.above_limit = 'Y';
    report(v_rows = 1, TO_CHAR(p_month, 'Mon YYYY', 'NLS_DATE_LANGUAGE=ENGLISH') || ': ' || p_pesticide || ' on ' || p_crop
           || ' above the limit (found ' || v_rows || ', expected 1)');
  END;
BEGIN
  SELECT COUNT(DISTINCT report_month) INTO found FROM residue_samples;
  report(found = 3, 'months loaded: ' || found || ', expected 3');
  SELECT COUNT(*) INTO found FROM residue_detections
   WHERE above_limit IS NULL OR not_recommended IS NULL;
  report(found = 0, 'detections with a flag missing: ' || found || ', expected 0');
  SELECT COUNT(*) INTO found FROM residue_detections;
  report(found = 133, 'detections loaded: ' || found || ', expected 133');
  -- month, samples, nothing found, above the limit, not recommended
  count_month(DATE '2025-10-01', 29, 21, 1, 4);
  count_month(DATE '2026-05-01', 34, 16, 1, 14);
  count_month(DATE '2026-06-01', 44, 15, 6, 20);
  excess(DATE '2026-06-01', 'Chilli', 'Triolet', 'Chlorothalonil', 3.175, 0.01);
  excess(DATE '2026-05-01', 'Chinese white cabbage (Brede Tom Pouce)', 'Gros Cailloux',
         'Cyromazine', 0.210, 0.01);
  excess(DATE '2025-10-01', 'Lemon', NULL, 'Difenoconazole', 0.640, 0.6);
END;
/

-- Information, not PASS/FAIL: pesticides that match no legal list and no treatment ingredient.
-- Capitals, accents, spaces and punctuation are ignored. Look here for typing slips.
SELECT d.pesticide, COUNT(*) AS detections
  FROM residue_detections d
 WHERE NOT EXISTS (
         SELECT 1
           FROM (SELECT active_ingredient AS name FROM substance_status
                 UNION ALL SELECT active_ingredient FROM treatments
                 UNION ALL SELECT active_ingredient_2 FROM treatments
                 UNION ALL SELECT partner_active_ingredient FROM treatments) k
          WHERE advice_pkg.norm_name(k.name) = advice_pkg.norm_name(d.pesticide))
 GROUP BY d.pesticide
 ORDER BY d.pesticide;
