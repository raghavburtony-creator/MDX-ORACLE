-- APEX Chart region: most-frequent pesticide/crop combinations.
-- The top 12 are selected by detection count; this is not a safety ranking.
SELECT crop,
       pesticide,
       detection_count,
       sample_count,
       above_limit_detections,
       not_recommended_detections
  FROM v_apex_pesticides_by_crop
 ORDER BY detection_count DESC, crop, pesticide
 FETCH FIRST 12 ROWS ONLY;
