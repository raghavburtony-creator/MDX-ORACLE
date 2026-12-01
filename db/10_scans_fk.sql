-- Enforce the problem references and water answer on scans (Issue #35).
-- Run as CROPAPP on an existing database, after 03_seed_tomato.sql.
-- New databases already get these constraints from 01_tables.sql.
-- This migration is additive and safe to run again. It never changes scan rows.
--
-- Stop if the query below returns anything. Resolve each existing row deliberately before
-- applying the constraints; do not guess or rewrite problem ids or water answers.

SELECT scan_id, rule_name, invalid_value
  FROM (
    SELECT scan_id, 'chosen_problem_id' AS rule_name,
           chosen_problem_id AS invalid_value
      FROM scans s
     WHERE chosen_problem_id IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM problems p WHERE p.problem_id = s.chosen_problem_id
       )
    UNION ALL
    SELECT scan_id, 'photo_guess' AS rule_name, photo_guess AS invalid_value
      FROM scans s
     WHERE photo_guess IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM problems p WHERE p.problem_id = s.photo_guess
       )
    UNION ALL
    SELECT scan_id, 'water_nearby' AS rule_name, water_nearby AS invalid_value
      FROM scans s
     WHERE water_nearby IS NOT NULL
       AND water_nearby NOT IN ('yes', 'no', 'not_sure')
  )
 ORDER BY scan_id, rule_name;

SET SERVEROUTPUT ON

DECLARE
  invalid_rows NUMBER;
  constraint_found NUMBER;
  constraint_status user_constraints.status%TYPE;
  constraint_validated user_constraints.validated%TYPE;

  PROCEDURE ensure_constraint(p_name VARCHAR2, p_ddl VARCHAR2) IS
  BEGIN
    SELECT COUNT(*) INTO constraint_found
      FROM user_constraints
     WHERE table_name = 'SCANS'
       AND constraint_name = UPPER(p_name);

    IF constraint_found = 0 THEN
      EXECUTE IMMEDIATE p_ddl;
      DBMS_OUTPUT.PUT_LINE('Added and validated ' || p_name || '.');
    ELSE
      SELECT status, validated
        INTO constraint_status, constraint_validated
        FROM user_constraints
       WHERE table_name = 'SCANS'
         AND constraint_name = UPPER(p_name);

      IF constraint_status <> 'ENABLED' OR constraint_validated <> 'VALIDATED' THEN
        EXECUTE IMMEDIATE
          'ALTER TABLE scans ENABLE VALIDATE CONSTRAINT ' || p_name;
      END IF;
      DBMS_OUTPUT.PUT_LINE(p_name || ' is already present and validated.');
    END IF;
  END;
BEGIN
  SELECT COUNT(*) INTO invalid_rows
    FROM (
      SELECT scan_id
        FROM scans s
       WHERE chosen_problem_id IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM problems p WHERE p.problem_id = s.chosen_problem_id
         )
      UNION ALL
      SELECT scan_id
        FROM scans s
       WHERE photo_guess IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM problems p WHERE p.problem_id = s.photo_guess
         )
      UNION ALL
      SELECT scan_id
        FROM scans s
       WHERE water_nearby IS NOT NULL
         AND water_nearby NOT IN ('yes', 'no', 'not_sure')
    );

  IF invalid_rows > 0 THEN
    RAISE_APPLICATION_ERROR(
      -20035,
      '10_scans_fk.sql stopped: ' || invalid_rows
      || ' existing scan value(s) violate the new rules. Review the preflight rows first.'
    );
  END IF;

  ensure_constraint(
    'scans_chosen_problem_fk',
    'ALTER TABLE scans ADD CONSTRAINT scans_chosen_problem_fk '
    || 'FOREIGN KEY (chosen_problem_id) REFERENCES problems(problem_id) ENABLE VALIDATE'
  );
  ensure_constraint(
    'scans_photo_guess_fk',
    'ALTER TABLE scans ADD CONSTRAINT scans_photo_guess_fk '
    || 'FOREIGN KEY (photo_guess) REFERENCES problems(problem_id) ENABLE VALIDATE'
  );
  ensure_constraint(
    'scans_water_ck',
    'ALTER TABLE scans ADD CONSTRAINT scans_water_ck '
    || 'CHECK (water_nearby IN (''yes'', ''no'', ''not_sure'')) ENABLE VALIDATE'
  );
END;
/
