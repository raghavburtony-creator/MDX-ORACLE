-- APEX Chart region: top 12 pesticide/crop combinations.
-- Measure: detection frequency, not a safety ranking.
-- detection_count counts stored rows, not independent samples or a risk threshold.
-- Pairs outside the top 12 are not shown here; use the table region for the full list.
SELECT crop || ', ' || pesticide AS crop_pesticide,
       crop,
       pesticide,
       detection_count,
       sample_count,
       above_limit_detections,
       not_recommended_detections
  FROM v_apex_pesticides_by_crop
 ORDER BY detection_count DESC, crop, pesticide
 FETCH FIRST 12 ROWS ONLY