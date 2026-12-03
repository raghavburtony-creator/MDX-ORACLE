-- Internal check only; NOT on the public page (D-39). Keep separate from every Ministry residue figure.
-- The constant label is shown in the region title or a visible warning.
SELECT crop,
       problem_id,
       report_count,
       data_label
  FROM v_apex_demo_reports
 ORDER BY report_count DESC, crop, problem_id;
