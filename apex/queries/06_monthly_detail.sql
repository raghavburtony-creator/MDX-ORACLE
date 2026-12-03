-- APEX Report region: one row per reporting period. This is the accessible table behind the grouped bar chart.
-- Same :P1_PERIOD filter as 05_kpi_summary.sql. Above-limit and not-recommended stay in separate columns.
SELECT TO_CHAR(report_month, 'Mon YYYY', 'NLS_DATE_LANGUAGE=ENGLISH') AS month_label,
       sample_count,
       above_limit_samples,
       not_recommended_samples,
       no_detection_samples
  FROM v_apex_residue_monthly
 WHERE :P1_PERIOD IS NULL
    OR :P1_PERIOD = 'ALL'
    OR TO_CHAR(report_month, 'YYYY-MM') = :P1_PERIOD
 ORDER BY report_month