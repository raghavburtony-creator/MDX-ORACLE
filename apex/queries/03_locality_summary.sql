-- APEX Report region: source locality values, alphabetically only.
-- No rank, map, percentage comparison or claim that these values are verified village boundaries.
SELECT locality_label AS locality,
       sample_count,
       no_detection_samples,
       above_limit_samples,
       not_recommended_samples
  FROM v_apex_locality_summary
 ORDER BY locality_label;
