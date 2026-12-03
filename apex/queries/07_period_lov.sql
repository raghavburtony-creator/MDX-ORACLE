-- APEX select list LOV for :P1_PERIOD: 'All reporting periods' returns 'ALL', then each reporting month as YYYY-MM.
-- The YYYY-MM values are the ones 05_kpi_summary.sql and 06_monthly_detail.sql compare against.
SELECT display_value,
       return_value
  FROM (SELECT 0 AS sort_key,
               'All reporting periods' AS display_value,
               'ALL' AS return_value
          FROM dual
        UNION ALL
        SELECT 1,
               TO_CHAR(report_month, 'Mon YYYY', 'NLS_DATE_LANGUAGE=ENGLISH'),
               TO_CHAR(report_month, 'YYYY-MM')
          FROM v_apex_residue_monthly)
 ORDER BY sort_key, return_value