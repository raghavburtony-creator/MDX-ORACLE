-- APEX select list LOV for :P1_PERIOD: each reporting month as YYYY-MM.
-- The item shows 'All reporting periods' as its null entry (return value 'ALL'); 05 and 06 treat NULL and ALL the same.
SELECT TO_CHAR(report_month, 'Mon YYYY', 'NLS_DATE_LANGUAGE=ENGLISH') AS display_value,
       TO_CHAR(report_month, 'YYYY-MM') AS return_value
  FROM v_apex_residue_monthly
 ORDER BY report_month
