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

-- KPI row for all periods (mirrors 05_kpi_summary.sql with the period filter off) must equal the source tables.
-- detection_records counts detections on stored samples, the same rows the pesticide view counts.
WITH flags_per_sample AS (
  SELECT sample_id,
         MAX(CASE WHEN above_limit = 'Y' THEN 1 ELSE 0 END) AS above_limit_flag,
         MAX(CASE WHEN not_recommended = 'Y' THEN 1 ELSE 0 END) AS not_recommended_flag
    FROM residue_detections
   GROUP BY sample_id
),
expected AS (
  SELECT COUNT(*) AS samples_analysed,
         SUM(NVL(f.above_limit_flag, 0)) AS above_limit_samples,
         SUM(NVL(f.not_recommended_flag, 0)) AS not_recommended_samples,
         (SELECT COUNT(*) FROM (SELECT TRUNC(report_month, 'MM') FROM residue_samples GROUP BY TRUNC(report_month, 'MM'))) AS reporting_periods,
         (SELECT COUNT(*) FROM residue_samples s2 JOIN residue_detections d2 ON d2.sample_id = s2.sample_id) AS detection_records
    FROM residue_samples s
    LEFT JOIN flags_per_sample f ON f.sample_id = s.sample_id
),
actual AS (
  SELECT NVL(SUM(m.sample_count), 0) AS samples_analysed,
         NVL(SUM(m.above_limit_samples), 0) AS above_limit_samples,
         NVL(SUM(m.not_recommended_samples), 0) AS not_recommended_samples,
         COUNT(*) AS reporting_periods,
         (SELECT NVL(SUM(p.detection_count), 0) FROM v_apex_pesticides_by_crop p) AS detection_records
    FROM v_apex_residue_monthly m
)
SELECT 'KPI_MISMATCH' AS issue
  FROM expected e
  CROSS JOIN actual a
 WHERE a.samples_analysed <> e.samples_analysed
    OR a.above_limit_samples <> e.above_limit_samples
    OR a.not_recommended_samples <> e.not_recommended_samples
    OR a.reporting_periods <> e.reporting_periods
    OR a.detection_records <> e.detection_records;

-- Monthly detail for all periods (mirrors 06_monthly_detail.sql with the period filter off) must match the source
-- tables, one row per month with the same label the chart uses. Missing or extra months are both reported.
WITH flags_per_sample AS (
  SELECT sample_id,
         MAX(CASE WHEN above_limit = 'Y' THEN 1 ELSE 0 END) AS above_limit_flag,
         MAX(CASE WHEN not_recommended = 'Y' THEN 1 ELSE 0 END) AS not_recommended_flag
    FROM residue_detections
   GROUP BY sample_id
),
expected AS (
  SELECT TO_CHAR(TRUNC(s.report_month, 'MM'), 'Mon YYYY', 'NLS_DATE_LANGUAGE=ENGLISH') AS month_label,
         COUNT(*) AS sample_count,
         SUM(CASE WHEN f.sample_id IS NULL THEN 1 ELSE 0 END) AS no_detection_samples,
         SUM(NVL(f.above_limit_flag, 0)) AS above_limit_samples,
         SUM(NVL(f.not_recommended_flag, 0)) AS not_recommended_samples
    FROM residue_samples s
    LEFT JOIN flags_per_sample f ON f.sample_id = s.sample_id
   GROUP BY TO_CHAR(TRUNC(s.report_month, 'MM'), 'Mon YYYY', 'NLS_DATE_LANGUAGE=ENGLISH')
),
detail AS (
  SELECT TO_CHAR(report_month, 'Mon YYYY', 'NLS_DATE_LANGUAGE=ENGLISH') AS month_label,
         sample_count,
         no_detection_samples,
         above_limit_samples,
         not_recommended_samples
    FROM v_apex_residue_monthly
)
SELECT 'MISSING_OR_DIFFERENT' AS issue, e.month_label
  FROM expected e
  LEFT JOIN detail d ON d.month_label = e.month_label
 WHERE d.month_label IS NULL
    OR d.sample_count <> e.sample_count
    OR d.no_detection_samples <> e.no_detection_samples
    OR d.above_limit_samples <> e.above_limit_samples
    OR d.not_recommended_samples <> e.not_recommended_samples
UNION ALL
SELECT 'UNEXPECTED_VIEW_ROW' AS issue, d.month_label
  FROM detail d
  LEFT JOIN expected e ON e.month_label = d.month_label
 WHERE e.month_label IS NULL;
