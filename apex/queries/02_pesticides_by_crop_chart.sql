-- APEX Chart region: pesticide/crop combinations with more than one stored detection row.
-- detection_count counts stored rows, not independent samples or a risk threshold.
-- Single-row pairs are omitted from this chart only; omission is not a safety determination.
-- Ordering by detection count is not a pesticide-safety ranking.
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
