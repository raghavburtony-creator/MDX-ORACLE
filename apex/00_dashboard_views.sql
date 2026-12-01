-- Read-only projection views for the first residue-monitoring APEX page (Issue #21).
-- Run as CROPAPP after db/01_tables.sql and db/06_seed_residue.sql.
-- These views do not change the imported Ministry records or recalculate legal flags.
--
-- SECURITY: do not use CROPAPP as the APEX parsing schema. CROPAPP owns the source
-- tables and has write access. The parsing schema is analytics_ro (#67), which gets
-- SELECT on the three Ministry views only, not on v_apex_demo_reports (D-39,
-- db/12b_roles_grants.sql). Until it exists, keep any APEX application private and
-- un-deployed.

CREATE OR REPLACE VIEW v_apex_residue_monthly AS
WITH flags_per_sample AS (
  SELECT d.sample_id,
         MAX(CASE WHEN d.above_limit = 'Y' THEN 1 ELSE 0 END) AS above_limit_flag,
         MAX(CASE WHEN d.not_recommended = 'Y' THEN 1 ELSE 0 END) AS not_recommended_flag
    FROM residue_detections d
   GROUP BY d.sample_id
)
SELECT TRUNC(s.report_month, 'MM') AS report_month,
       COUNT(*) AS sample_count,
       SUM(CASE WHEN f.sample_id IS NULL THEN 1 ELSE 0 END) AS no_detection_samples,
       SUM(NVL(f.above_limit_flag, 0)) AS above_limit_samples,
       SUM(NVL(f.not_recommended_flag, 0)) AS not_recommended_samples
  FROM residue_samples s
  LEFT JOIN flags_per_sample f ON f.sample_id = s.sample_id
 GROUP BY TRUNC(s.report_month, 'MM');
/

CREATE OR REPLACE VIEW v_apex_pesticides_by_crop AS
SELECT s.crop,
       NVL(d.pesticide, 'Not recorded') AS pesticide,
       COUNT(*) AS detection_count,
       COUNT(DISTINCT s.sample_id) AS sample_count,
       SUM(CASE WHEN d.above_limit = 'Y' THEN 1 ELSE 0 END) AS above_limit_detections,
       SUM(CASE WHEN d.not_recommended = 'Y' THEN 1 ELSE 0 END) AS not_recommended_detections
  FROM residue_samples s
  JOIN residue_detections d ON d.sample_id = s.sample_id
 GROUP BY s.crop, NVL(d.pesticide, 'Not recorded');
/

CREATE OR REPLACE VIEW v_apex_locality_summary AS
WITH flags_per_sample AS (
  SELECT d.sample_id,
         MAX(CASE WHEN d.above_limit = 'Y' THEN 1 ELSE 0 END) AS above_limit_flag,
         MAX(CASE WHEN d.not_recommended = 'Y' THEN 1 ELSE 0 END) AS not_recommended_flag
    FROM residue_detections d
   GROUP BY d.sample_id
)
SELECT NVL(s.locality, 'Not recorded') AS locality_label,
       COUNT(*) AS sample_count,
       SUM(CASE WHEN f.sample_id IS NULL THEN 1 ELSE 0 END) AS no_detection_samples,
       SUM(NVL(f.above_limit_flag, 0)) AS above_limit_samples,
       SUM(NVL(f.not_recommended_flag, 0)) AS not_recommended_samples
  FROM residue_samples s
  LEFT JOIN flags_per_sample f ON f.sample_id = s.sample_id
 GROUP BY NVL(s.locality, 'Not recorded');
/

-- Deliberately separate from Ministry residue data. Only demo_flag = 'Y' is included.
CREATE OR REPLACE VIEW v_apex_demo_reports AS
SELECT NVL(c.name_en, 'Crop not recorded') AS crop,
       NVL(s.chosen_problem_id, 'Not confirmed') AS problem_id,
       COUNT(*) AS report_count,
       'DEMO DATA' AS data_label
  FROM scans s
  LEFT JOIN crops c ON c.crop_id = s.crop_id
 WHERE s.demo_flag = 'Y'
 GROUP BY NVL(c.name_en, 'Crop not recorded'),
          NVL(s.chosen_problem_id, 'Not confirmed');
/
