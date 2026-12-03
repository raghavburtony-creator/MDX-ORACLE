-- APEX Chart region: two numeric series over report month.
-- The Y/N flags come from the Ministry data as stored; they are not recalculated.
SELECT TO_CHAR(report_month, 'Mon YYYY', 'NLS_DATE_LANGUAGE=ENGLISH') AS month_label,
       TO_CHAR(report_month, 'Mon YYYY', 'NLS_DATE_LANGUAGE=ENGLISH')
         || ' (' || sample_count || ' tested)' AS month_with_count,
       sample_count,
       no_detection_samples,
       above_limit_samples,
       not_recommended_samples
  FROM v_apex_residue_monthly
 ORDER BY report_month;
