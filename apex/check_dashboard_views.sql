-- Read-only parity checks for the APEX dashboard views.
-- Run as CROPAPP after 00_dashboard_views.sql. Each query must return no rows.
-- Compare in both directions so missing and extra rows are both detected.

-- Monthly sample totals and per-sample flags must match the source tables.
WITH flags_per_sample AS (
  SELECT sample_id,
         MAX(CASE WHEN above_limit = 'Y' THEN 1 ELSE 0 END) AS above_limit_flag,
         MAX(CASE WHEN not_recommended = 'Y' THEN 1 ELSE 0 END) AS not_recommended_flag
    FROM residue_detections
   GROUP BY sample_id
),
expected AS (
  SELECT TRUNC(s.report_month, 'MM') AS report_month,
         COUNT(*) AS sample_count,
         SUM(CASE WHEN f.sample_id IS NULL THEN 1 ELSE 0 END) AS no_detection_samples,
         SUM(NVL(f.above_limit_flag, 0)) AS above_limit_samples,
         SUM(NVL(f.not_recommended_flag, 0)) AS not_recommended_samples
    FROM residue_samples s
    LEFT JOIN flags_per_sample f ON f.sample_id = s.sample_id
   GROUP BY TRUNC(s.report_month, 'MM')
)
SELECT 'MISSING_OR_DIFFERENT' AS issue, e.report_month
  FROM expected e
  LEFT JOIN v_apex_residue_monthly v ON v.report_month = e.report_month
 WHERE v.report_month IS NULL
    OR v.sample_count <> e.sample_count
    OR v.no_detection_samples <> e.no_detection_samples
    OR v.above_limit_samples <> e.above_limit_samples
    OR v.not_recommended_samples <> e.not_recommended_samples
UNION ALL
SELECT 'UNEXPECTED_VIEW_ROW' AS issue, v.report_month
  FROM v_apex_residue_monthly v
  LEFT JOIN expected e ON e.report_month = v.report_month
 WHERE e.report_month IS NULL;

-- Pesticide/crop detections must equal the rows stored in residue_detections.
WITH expected AS (
  SELECT s.crop, NVL(d.pesticide, 'Not recorded') AS pesticide,
         COUNT(*) AS detection_count,
         COUNT(DISTINCT s.sample_id) AS sample_count,
         SUM(CASE WHEN d.above_limit = 'Y' THEN 1 ELSE 0 END) AS above_limit_detections,
         SUM(CASE WHEN d.not_recommended = 'Y' THEN 1 ELSE 0 END) AS not_recommended_detections
    FROM residue_samples s
    JOIN residue_detections d ON d.sample_id = s.sample_id
   GROUP BY s.crop, NVL(d.pesticide, 'Not recorded')
)
SELECT 'MISSING_OR_DIFFERENT' AS issue, e.crop, e.pesticide
  FROM expected e
  LEFT JOIN v_apex_pesticides_by_crop v
    ON v.crop = e.crop AND v.pesticide = e.pesticide
 WHERE v.pesticide IS NULL
    OR v.detection_count <> e.detection_count
    OR v.sample_count <> e.sample_count
    OR v.above_limit_detections <> e.above_limit_detections
    OR v.not_recommended_detections <> e.not_recommended_detections
UNION ALL
SELECT 'UNEXPECTED_VIEW_ROW' AS issue, v.crop, v.pesticide
  FROM v_apex_pesticides_by_crop v
  LEFT JOIN expected e ON e.crop = v.crop AND e.pesticide = v.pesticide
 WHERE e.pesticide IS NULL;

-- Locality totals must also match the sample table; no ranking or comparison is introduced.
WITH flags_per_sample AS (
  SELECT sample_id,
         MAX(CASE WHEN above_limit = 'Y' THEN 1 ELSE 0 END) AS above_limit_flag,
         MAX(CASE WHEN not_recommended = 'Y' THEN 1 ELSE 0 END) AS not_recommended_flag
    FROM residue_detections
   GROUP BY sample_id
),
expected AS (
  SELECT NVL(s.locality, 'Not recorded') AS locality_label,
         COUNT(*) AS sample_count,
         SUM(CASE WHEN f.sample_id IS NULL THEN 1 ELSE 0 END) AS no_detection_samples,
         SUM(NVL(f.above_limit_flag, 0)) AS above_limit_samples,
         SUM(NVL(f.not_recommended_flag, 0)) AS not_recommended_samples
    FROM residue_samples s
    LEFT JOIN flags_per_sample f ON f.sample_id = s.sample_id
   GROUP BY NVL(s.locality, 'Not recorded')
)
SELECT 'MISSING_OR_DIFFERENT' AS issue, e.locality_label
  FROM expected e
  LEFT JOIN v_apex_locality_summary v ON v.locality_label = e.locality_label
 WHERE v.locality_label IS NULL
    OR v.sample_count <> e.sample_count
    OR v.no_detection_samples <> e.no_detection_samples
    OR v.above_limit_samples <> e.above_limit_samples
    OR v.not_recommended_samples <> e.not_recommended_samples
UNION ALL
SELECT 'UNEXPECTED_VIEW_ROW' AS issue, v.locality_label
  FROM v_apex_locality_summary v
  LEFT JOIN expected e ON e.locality_label = v.locality_label
 WHERE e.locality_label IS NULL;

-- Demo reports must match only the scans explicitly marked demo.
WITH expected AS (
  SELECT NVL(c.name_en, 'Crop not recorded') AS crop,
         NVL(s.chosen_problem_id, 'Not confirmed') AS problem_id,
         COUNT(*) AS report_count,
         'DEMO DATA' AS data_label
    FROM scans s
    LEFT JOIN crops c ON c.crop_id = s.crop_id
   WHERE s.demo_flag = 'Y'
   GROUP BY NVL(c.name_en, 'Crop not recorded'),
            NVL(s.chosen_problem_id, 'Not confirmed')
)
SELECT 'MISSING_OR_DIFFERENT' AS issue, e.crop, e.problem_id
  FROM expected e
  LEFT JOIN v_apex_demo_reports v
    ON v.crop = e.crop AND v.problem_id = e.problem_id
 WHERE v.problem_id IS NULL
    OR v.report_count <> e.report_count
    OR v.data_label <> e.data_label
UNION ALL
SELECT 'UNEXPECTED_VIEW_ROW' AS issue, v.crop, v.problem_id
  FROM v_apex_demo_reports v
  LEFT JOIN expected e ON e.crop = v.crop AND e.problem_id = v.problem_id
 WHERE e.problem_id IS NULL;
