-- APEX KPI row: one row for the period in :P1_PERIOD ('YYYY-MM', or 'ALL' / NULL for every period).
-- Above-limit and not-recommended samples are separate counts; never add them together.
-- detection_records has no report month in v_apex_pesticides_by_crop, so it always covers all periods.
SELECT NVL(SUM(m.sample_count), 0) AS samples_analysed,
       NVL(SUM(m.above_limit_samples), 0) AS above_limit_samples,
       NVL(SUM(m.not_recommended_samples), 0) AS not_recommended_samples,
       COUNT(*) AS reporting_periods,
       (SELECT NVL(SUM(p.detection_count), 0) FROM v_apex_pesticides_by_crop p) AS detection_records
  FROM v_apex_residue_monthly m
 WHERE :P1_PERIOD IS NULL
    OR :P1_PERIOD = 'ALL'
    OR TO_CHAR(m.report_month, 'YYYY-MM') = :P1_PERIOD