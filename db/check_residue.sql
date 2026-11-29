-- Checks the loaded residue results. Run as CROPAPP after 06_seed_residue.sql (Run script, F5).
-- Needs advice_pkg (02_advice_pkg.sql) for the list at the end.
-- Every PASS/FAIL line should say PASS. Nothing is changed. The list at the end is for information.
-- PASS means the data loaded as typed. Whether it is right is checked against the reports.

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
           TO_CHAR(p_month, 'YYYY-MM') || ': samples ' || v_samples || '/' || p_samples
           || ', nothing found ' || v_clean || '/' || p_clean
           || ', above limit ' || v_above || '/' || p_above
           || ', not recommended ' || v_not_recommended || '/' || p_not_recommended
           || ' (loaded/expected)');
  END;
BEGIN
  SELECT COUNT(DISTINCT report_month) INTO found FROM residue_samples;
  report(found = 3, 'report months loaded: ' || found || ', expected 3');
  SELECT COUNT(*) INTO found FROM residue_detections
   WHERE above_limit IS NULL OR not_recommended IS NULL;
  report(found = 0, 'detections with a flag missing: ' || found || ', expected 0');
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
