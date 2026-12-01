-- APEX Chart region: pesticide/crop combinations found more than once.
-- Most pairs were found once, so a fixed top-N would pick among them alphabetically.
-- The order is by detection count; this is not a safety ranking.
SELECT crop || ', ' || pesticide AS crop_pesticide,
       crop,
       pesticide,
       detection_count,
       sample_count,
       above_limit_detections,
       not_recommended_detections
  FROM v_apex_pesticides_by_crop
 WHERE detection_count > 1
 ORDER BY detection_count DESC, crop, pesticide;
