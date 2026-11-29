-- Made by db/make_seed.py from the CSV files in data/. Do not edit by hand.
-- Run as CROPAPP after 01_tables.sql (Run script, F5). Safe to run again.
-- All or nothing: if any row is refused, no row is changed.
SET DEFINE OFF
BEGIN
  DELETE FROM residue_detections;
  DELETE FROM residue_samples;
  COMMIT;
END;
/
