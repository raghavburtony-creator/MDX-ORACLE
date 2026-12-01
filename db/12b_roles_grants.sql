-- Lets ANALYTICS_RO read the three Ministry views, and nothing else (#67, #21, D-39).
-- Run as CROPAPP (Run script, F5) after 12_roles.sql and apex/00_dashboard_views.sql.
-- Safe to run again. Run it again if a view is dropped and created anew.
-- v_apex_demo_reports is left out on purpose: demo data is not on the public page.

GRANT SELECT ON v_apex_residue_monthly TO analytics_ro;
GRANT SELECT ON v_apex_pesticides_by_crop TO analytics_ro;
GRANT SELECT ON v_apex_locality_summary TO analytics_ro;
