-- Safety rules, amount per tank and product check. Design: docs/architecture/advice-rules.md (A7).
-- Run as CROPAPP after 01_tables.sql, or after 07_provenance.sql on an older database
-- (Database Actions > SQL > Run script, F5). Safe to run again.
-- The last query lists compile errors: it should return no rows.
-- match_symptoms also needs the text model: 00b_model_grants.sql, then 04_embeddings.sql.
-- The package compiles without them; only match_symptoms refuses to answer.

SET DEFINE OFF

CREATE OR REPLACE PACKAGE advice_pkg AS

  TYPE treatment_row IS RECORD (
    sort_order               NUMBER,
    treatment_id             treatments.treatment_id%TYPE,
    product_name             treatments.product_name%TYPE,
    active_ingredient        treatments.active_ingredient%TYPE,
    active_ingredient_2      treatments.active_ingredient_2%TYPE,
    formulation              treatments.formulation%TYPE,
    product_type             treatments.product_type%TYPE,
    organic_certified        treatments.organic_certified%TYPE,
    application_method       treatments.application_method%TYPE,
    dose_value               treatments.dose_value%TYPE,
    dose_unit                treatments.dose_unit%TYPE,
    partner_name             treatments.partner_name%TYPE,
    partner_dose_value       treatments.partner_dose_value%TYPE,
    partner_dose_unit        treatments.partner_dose_unit%TYPE,
    instruction_text         treatments.instruction_text%TYPE,
    interval_min_days        treatments.interval_min_days%TYPE,
    interval_max_days        treatments.interval_max_days%TYPE,
    reentry_hours            treatments.reentry_hours%TYPE,
    phi_days                 treatments.phi_days%TYPE,
    chemical_family          treatments.chemical_family%TYPE,
    notes                    treatments.notes%TYPE,
    source_page              treatments.source_page%TYPE,
    legal_status             VARCHAR2(20 CHAR),   -- BANNED, PHASE_OUT, RESTRICTED or empty
    hide_reason              VARCHAR2(20 CHAR),   -- BANNED, PHASE_OUT, HARVEST_WAIT; empty = show
    restricted_flag          CHAR(1),
    amount_per_tank          NUMBER,              -- empty if hidden, bait or no tank size
    amount_unit              VARCHAR2(10 CHAR),
    partner_amount_per_tank  NUMBER,
    partner_amount_unit      VARCHAR2(10 CHAR),
    source_id                treatments.source_id%TYPE,
    source_title             sources.title%TYPE,
    verification_status      treatments.verification_status%TYPE  -- only VERIFIED is checked
  );
  TYPE treatment_list IS TABLE OF treatment_row;

  TYPE product_row IS RECORD (
    matched_name       VARCHAR2(200 CHAR),
    match_type         VARCHAR2(20 CHAR),    -- ingredient, trade name or product name
    active_ingredient  VARCHAR2(200 CHAR),
    status             VARCHAR2(20 CHAR),    -- BANNED, PHASE_OUT, RESTRICTED, RECOMMENDED, UNKNOWN
    list_name          VARCHAR2(200 CHAR),
    source_id          sources.source_id%TYPE,    -- of the list row or treatment behind the status
    source_title       sources.title%TYPE,
    verification_status  VARCHAR2(20 CHAR)  -- of that row; UNKNOWN when nothing is behind it
  );
  TYPE product_list IS TABLE OF product_row;

  TYPE symptom_row IS RECORD (
    match_rank     NUMBER,                           -- 1 is the closest
    problem_id     problems.problem_id%TYPE,
    name_en        problems.name_en%TYPE,
    kind           problems.kind%TYPE,
    best_sentence  symptoms.description_en%TYPE,     -- the stored description that matched
    distance       NUMBER                            -- cosine distance: smaller is closer
  );
  TYPE symptom_list IS TABLE OF symptom_row;

  -- The key for comparing chemical names: lower case, no accents, a-z and 0-9 only, so
  -- spaces, hyphens, dots and brackets don't matter. A different spelling still doesn't match.
  -- ASSUMPTION: public only so SQL can call it; not part of the call contract.
  FUNCTION norm_name(p_name VARCHAR2) RETURN VARCHAR2 DETERMINISTIC;

  -- Every treatment of a problem, shown ones first (use ORDER BY sort_order).
  -- p_days_to_harvest: the lower end of the farmer's choice. p_water_nearby: yes, no, not_sure.
  FUNCTION allowed_treatments(
    p_problem_id       VARCHAR2,
    p_days_to_harvest  NUMBER,
    p_water_nearby     VARCHAR2,
    p_tank_litres      NUMBER DEFAULT NULL
  ) RETURN treatment_list PIPELINED;

  -- Dose per litre x tank litres. A calculator only: it does NOT check the legal lists
  -- or the harvest wait. Use allowed_treatments to decide what to show.
  FUNCTION dose_per_tank(p_treatment_id NUMBER, p_tank_litres NUMBER) RETURN NUMBER;

  FUNCTION dose_unit_per_tank(p_treatment_id NUMBER) RETURN VARCHAR2;

  -- Looks up a typed brand, product or chemical name. One row per name and chemical.
  -- A legal list wins whatever its verification. RECOMMENDED only if a VERIFIED treatment has
  -- the chemical (D-37); an unchecked one gives UNKNOWN.
  FUNCTION check_product(p_text VARCHAR2) RETURN product_list PIPELINED;

  -- Up to 3 problems of a crop whose descriptions are closest in meaning to the typed text
  -- (English). It always suggests something, even for unrelated text: the farmer confirms.
  FUNCTION match_symptoms(p_crop_id VARCHAR2, p_text VARCHAR2) RETURN symptom_list PIPELINED;

END advice_pkg;
/

CREATE OR REPLACE PACKAGE BODY advice_pkg AS

  -- Legal lists, worst first: 1 banned, 2 phase-out, 3 restricted.
  FUNCTION status_name(p_rank NUMBER) RETURN VARCHAR2 IS
  BEGIN
    RETURN CASE p_rank WHEN 1 THEN 'BANNED' WHEN 2 THEN 'PHASE_OUT' WHEN 3 THEN 'RESTRICTED' END;
  END status_name;

  -- 'g/L' -> 'g', 'mL/L' -> 'mL'
  FUNCTION tank_unit(p_dose_unit VARCHAR2) RETURN VARCHAR2 IS
  BEGIN
    RETURN SUBSTR(p_dose_unit, 1, INSTR(p_dose_unit, '/') - 1);
  END tank_unit;

  -- The title of a source; empty when the row names none.
  FUNCTION title_of(p_source_id VARCHAR2) RETURN VARCHAR2 IS
  BEGIN
    FOR r IN (SELECT title FROM sources WHERE source_id = p_source_id) LOOP
      RETURN r.title;
    END LOOP;
    RETURN NULL;
  END title_of;

  FUNCTION norm_name(p_name VARCHAR2) RETURN VARCHAR2 DETERMINISTIC IS
  BEGIN
    -- CONVERT turns an accented letter into the plain one (checked on cropdb for French).
    RETURN REGEXP_REPLACE(CONVERT(LOWER(p_name), 'US7ASCII'), '[^a-z0-9]+', '');
  END norm_name;

  FUNCTION allowed_treatments(
    p_problem_id       VARCHAR2,
    p_days_to_harvest  NUMBER,
    p_water_nearby     VARCHAR2,
    p_tank_litres      NUMBER DEFAULT NULL
  ) RETURN treatment_list PIPELINED IS
    item           treatment_row;
    problem_count  NUMBER;
    position_no    NUMBER := 0;
  BEGIN
    SELECT COUNT(*) INTO problem_count FROM problems WHERE problem_id = p_problem_id;
    IF problem_count = 0 THEN
      RAISE_APPLICATION_ERROR(-20001, 'Unknown problem');
    END IF;
    IF p_days_to_harvest IS NULL OR p_days_to_harvest < 0 THEN
      RAISE_APPLICATION_ERROR(-20002, 'Days to harvest must be 0 or more');
    END IF;
    IF p_water_nearby IS NULL OR p_water_nearby NOT IN ('yes', 'no', 'not_sure') THEN
      RAISE_APPLICATION_ERROR(-20003, 'Water nearby must be yes, no or not_sure');
    END IF;
    IF p_tank_litres <= 0 THEN
      RAISE_APPLICATION_ERROR(-20004, 'Tank size must be more than 0 litres');
    END IF;

    FOR r IN (
      SELECT h.*
        FROM (SELECT c.*,
                     CASE
                       WHEN c.legal_rank = 1 THEN 'BANNED'
                       WHEN c.legal_rank = 2 THEN 'PHASE_OUT'
                       WHEN c.phi_days > p_days_to_harvest THEN 'HARVEST_WAIT'
                     END AS hide_reason
                FROM (SELECT t.*,
                             (SELECT MIN(CASE s.status WHEN 'BANNED' THEN 1
                                                       WHEN 'PHASE_OUT' THEN 2 ELSE 3 END)
                                FROM substance_status s
                               WHERE advice_pkg.norm_name(s.active_ingredient) IN
                                     (advice_pkg.norm_name(t.active_ingredient),
                                      advice_pkg.norm_name(t.active_ingredient_2),
                                      advice_pkg.norm_name(t.partner_active_ingredient)))
                               AS legal_rank,
                             (SELECT COUNT(*)
                                FROM substance_status s
                               WHERE s.status = 'RESTRICTED'
                                 AND advice_pkg.norm_name(s.active_ingredient) IN
                                     (advice_pkg.norm_name(t.active_ingredient),
                                      advice_pkg.norm_name(t.active_ingredient_2),
                                      advice_pkg.norm_name(t.partner_active_ingredient)))
                               AS restricted_count
                        FROM treatments t
                       WHERE t.problem_id = p_problem_id) c) h
       ORDER BY CASE WHEN h.hide_reason IS NULL THEN 0 ELSE 1 END,
                CASE WHEN p_water_nearby <> 'no' AND h.product_type = 'chemical' THEN 1 ELSE 0 END,
                h.treatment_id
    ) LOOP
      position_no              := position_no + 1;
      item.sort_order          := position_no;
      item.treatment_id        := r.treatment_id;
      item.product_name        := r.product_name;
      item.active_ingredient   := r.active_ingredient;
      item.active_ingredient_2 := r.active_ingredient_2;
      item.formulation         := r.formulation;
      item.product_type        := r.product_type;
      item.organic_certified   := r.organic_certified;
      item.application_method  := r.application_method;
      item.dose_value          := r.dose_value;
      item.dose_unit           := r.dose_unit;
      item.partner_name        := r.partner_name;
      item.partner_dose_value  := r.partner_dose_value;
      item.partner_dose_unit   := r.partner_dose_unit;
      item.instruction_text    := r.instruction_text;
      item.interval_min_days   := r.interval_min_days;
      item.interval_max_days   := r.interval_max_days;
      item.reentry_hours       := r.reentry_hours;
      item.phi_days            := r.phi_days;
      item.chemical_family     := r.chemical_family;
      item.notes               := r.notes;
      item.source_page         := r.source_page;
      item.legal_status        := status_name(r.legal_rank);
      item.hide_reason         := r.hide_reason;
      item.restricted_flag     := CASE WHEN r.restricted_count > 0 THEN 'Y' ELSE 'N' END;
      item.amount_per_tank         := NULL;
      item.amount_unit             := NULL;
      item.partner_amount_per_tank := NULL;
      item.partner_amount_unit     := NULL;
      item.source_id               := r.source_id;
      item.source_title            := title_of(r.source_id);
      item.verification_status     := r.verification_status;
      -- A hidden product never gets an amount. FAREI gives baits no dose per litre.
      IF r.hide_reason IS NULL AND r.application_method <> 'BAIT'
         AND p_tank_litres IS NOT NULL THEN
        item.amount_per_tank         := r.dose_value * p_tank_litres;
        item.amount_unit             := tank_unit(r.dose_unit);
        item.partner_amount_per_tank := r.partner_dose_value * p_tank_litres;
        item.partner_amount_unit     := tank_unit(r.partner_dose_unit);
      END IF;
      PIPE ROW (item);
    END LOOP;
    RETURN;
  END allowed_treatments;

  FUNCTION dose_per_tank(p_treatment_id NUMBER, p_tank_litres NUMBER) RETURN NUMBER IS
  BEGIN
    IF p_tank_litres IS NULL OR p_tank_litres <= 0 THEN
      RAISE_APPLICATION_ERROR(-20004, 'Tank size must be more than 0 litres');
    END IF;
    FOR r IN (SELECT dose_value, application_method FROM treatments
               WHERE treatment_id = p_treatment_id) LOOP
      RETURN CASE WHEN r.application_method <> 'BAIT' THEN r.dose_value * p_tank_litres END;
    END LOOP;
    RAISE_APPLICATION_ERROR(-20005, 'Unknown treatment');
  END dose_per_tank;

  FUNCTION dose_unit_per_tank(p_treatment_id NUMBER) RETURN VARCHAR2 IS
  BEGIN
    FOR r IN (SELECT dose_unit, application_method FROM treatments
               WHERE treatment_id = p_treatment_id) LOOP
      RETURN CASE WHEN r.application_method <> 'BAIT' THEN tank_unit(r.dose_unit) END;
    END LOOP;
    RAISE_APPLICATION_ERROR(-20005, 'Unknown treatment');
  END dose_unit_per_tank;

  FUNCTION check_product(p_text VARCHAR2) RETURN product_list PIPELINED IS
    item     product_row;
    typed    VARCHAR2(200 CHAR) := TRIM(SUBSTR(p_text, 1, 200));
    wanted   VARCHAR2(800);      -- lower case, no accents; punctuation becomes spaces
    any_row  BOOLEAN := FALSE;
  BEGIN
    wanted := TRIM(REGEXP_REPLACE(CONVERT(LOWER(typed), 'US7ASCII'), '[^a-z0-9]+', ' '));
    IF wanted IS NULL OR LENGTH(wanted) < 3 THEN
      RETURN;
    END IF;

    -- The typed words must appear as whole words in a stored name.
    FOR r IN (
      WITH candidates AS (
        SELECT active_ingredient AS name, 'ingredient' AS kind, 1 AS pref,
               active_ingredient AS ingredient
          FROM substance_status
        UNION ALL
        SELECT active_ingredient, 'ingredient', 1, active_ingredient FROM trade_names
        UNION ALL
        SELECT active_ingredient, 'ingredient', 1, active_ingredient FROM treatments
        UNION ALL
        SELECT active_ingredient_2, 'ingredient', 1, active_ingredient_2 FROM treatments
         WHERE active_ingredient_2 IS NOT NULL
        UNION ALL
        SELECT trade_name, 'trade name', 2, active_ingredient FROM trade_names
        UNION ALL
        SELECT product_name, 'product name', 3, active_ingredient FROM treatments
         WHERE product_name IS NOT NULL
        UNION ALL
        SELECT product_name, 'product name', 3, active_ingredient_2 FROM treatments
         WHERE product_name IS NOT NULL AND active_ingredient_2 IS NOT NULL
      ),
      matches AS (
        SELECT MIN(TRIM(name)) AS name,
               MIN(kind) KEEP (DENSE_RANK FIRST ORDER BY pref) AS kind,
               MIN(TRIM(ingredient)) AS ingredient
          FROM candidates
         WHERE ' ' || TRIM(REGEXP_REPLACE(CONVERT(LOWER(name), 'US7ASCII'),
                                          '[^a-z0-9]+', ' ')) || ' '
               LIKE '% ' || wanted || ' %'
         GROUP BY advice_pkg.norm_name(name), advice_pkg.norm_name(ingredient)
      )
      SELECT m.name, m.kind, m.ingredient,
             (SELECT MIN(CASE s.status WHEN 'BANNED' THEN 1 WHEN 'PHASE_OUT' THEN 2 ELSE 3 END)
                FROM substance_status s
               WHERE advice_pkg.norm_name(s.active_ingredient)
                     = advice_pkg.norm_name(m.ingredient)) AS legal_rank,
             (SELECT MIN(s.list_name) KEEP (DENSE_RANK FIRST ORDER BY
                       CASE s.status WHEN 'BANNED' THEN 1 WHEN 'PHASE_OUT' THEN 2 ELSE 3 END)
                FROM substance_status s
               WHERE advice_pkg.norm_name(s.active_ingredient)
                     = advice_pkg.norm_name(m.ingredient)) AS list_name,
             -- The source and status of the list row shown above. If equal rows differ,
             -- MIN picks VERIFIED (last in the alphabet) only when all of them are.
             (SELECT MIN(s.source_id) KEEP (DENSE_RANK FIRST ORDER BY
                       CASE s.status WHEN 'BANNED' THEN 1 WHEN 'PHASE_OUT' THEN 2 ELSE 3 END,
                       s.list_name)
                FROM substance_status s
               WHERE advice_pkg.norm_name(s.active_ingredient)
                     = advice_pkg.norm_name(m.ingredient)) AS list_source_id,
             (SELECT MIN(s.verification_status) KEEP (DENSE_RANK FIRST ORDER BY
                       CASE s.status WHEN 'BANNED' THEN 1 WHEN 'PHASE_OUT' THEN 2 ELSE 3 END,
                       s.list_name)
                FROM substance_status s
               WHERE advice_pkg.norm_name(s.active_ingredient)
                     = advice_pkg.norm_name(m.ingredient)) AS list_verification,
             -- The best-checked treatment with this chemical; empty when there is none.
             (SELECT MIN(t.verification_status) KEEP (DENSE_RANK FIRST ORDER BY
                       DECODE(t.verification_status, 'VERIFIED', 1, 'UNDER_REVIEW', 2,
                              'UNVERIFIED', 3, 'SUPERSEDED', 4, 5))
                FROM treatments t
               WHERE advice_pkg.norm_name(m.ingredient) IN
                     (advice_pkg.norm_name(t.active_ingredient),
                      advice_pkg.norm_name(t.active_ingredient_2))) AS treatment_verification,
             (SELECT MIN(t.source_id) KEEP (DENSE_RANK FIRST ORDER BY
                       DECODE(t.verification_status, 'VERIFIED', 1, 'UNDER_REVIEW', 2,
                              'UNVERIFIED', 3, 'SUPERSEDED', 4, 5))
                FROM treatments t
               WHERE advice_pkg.norm_name(m.ingredient) IN
                     (advice_pkg.norm_name(t.active_ingredient),
                      advice_pkg.norm_name(t.active_ingredient_2))) AS treatment_source_id
        FROM matches m
       ORDER BY legal_rank NULLS LAST, m.name, m.ingredient
    ) LOOP
      any_row                := TRUE;
      item.matched_name      := r.name;
      item.match_type        := r.kind;
      item.active_ingredient := r.ingredient;
      item.list_name         := r.list_name;
      IF r.legal_rank IS NOT NULL THEN
        item.status              := status_name(r.legal_rank);
        item.source_id           := r.list_source_id;
        item.verification_status := r.list_verification;
      ELSE
        -- Unchecked never means recommended (D-32, D-37).
        item.status              := CASE r.treatment_verification
                                      WHEN 'VERIFIED' THEN 'RECOMMENDED' ELSE 'UNKNOWN' END;
        item.source_id           := r.treatment_source_id;
        item.verification_status := NVL(r.treatment_verification, 'UNKNOWN');
      END IF;
      item.source_title      := title_of(item.source_id);
      PIPE ROW (item);
    END LOOP;

    IF NOT any_row THEN
      item.matched_name        := typed;
      item.status              := 'UNKNOWN';
      item.verification_status := 'UNKNOWN';
      PIPE ROW (item);
    END IF;
    RETURN;
  END check_product;

  FUNCTION match_symptoms(p_crop_id VARCHAR2, p_text VARCHAR2) RETURN symptom_list PIPELINED IS
    item         symptom_row;
    typed        VARCHAR2(500 CHAR) := TRIM(SUBSTR(p_text, 1, 500));
    matching     SYS_REFCURSOR;
    found_count  NUMBER;
    position_no  NUMBER := 0;
  BEGIN
    SELECT COUNT(*) INTO found_count FROM crops WHERE crop_id = p_crop_id;
    IF found_count = 0 THEN
      RAISE_APPLICATION_ERROR(-20006, 'Unknown crop');
    END IF;
    IF NVL(REGEXP_COUNT(typed, '[[:alpha:]]'), 0) < 3 THEN
      RETURN;
    END IF;
    SELECT COUNT(*) INTO found_count
      FROM user_mining_models WHERE model_name = 'ALL_MINILM_L12_V2';
    IF found_count > 0 THEN
      -- Oracle cannot COUNT a vector column (ORA-22849), so rows are counted with a filter.
      SELECT COUNT(*) INTO found_count
        FROM symptoms s JOIN problems p ON p.problem_id = s.problem_id
       WHERE p.crop_id = p_crop_id AND s.embedding IS NOT NULL;
    END IF;
    IF found_count = 0 THEN
      RAISE_APPLICATION_ERROR(-20007, 'Symptom search is not set up (run 04_embeddings.sql)');
    END IF;

    -- Dynamic SQL, so the rest of the package still compiles when the model is not loaded.
    -- Each problem counts with its closest description.
    OPEN matching FOR q'[
      WITH asked AS (
        SELECT VECTOR_EMBEDDING(ALL_MINILM_L12_V2 USING :typed AS data) AS v FROM dual
      ),
      scored AS (
        SELECT s.problem_id, s.symptom_id, s.description_en,
               VECTOR_DISTANCE(s.embedding, a.v, COSINE) AS distance
          FROM symptoms s
          JOIN problems p ON p.problem_id = s.problem_id
         CROSS JOIN asked a
         WHERE p.crop_id = :crop AND s.embedding IS NOT NULL
      ),
      best AS (
        SELECT scored.*,
               ROW_NUMBER() OVER (PARTITION BY problem_id
                                  ORDER BY distance, symptom_id) AS in_problem
          FROM scored
      )
      SELECT p.problem_id, p.name_en, p.kind, b.description_en, b.distance
        FROM best b
        JOIN problems p ON p.problem_id = b.problem_id
       WHERE b.in_problem = 1
       ORDER BY b.distance, p.problem_id
       FETCH FIRST 3 ROWS ONLY]'
      USING typed, p_crop_id;
    LOOP
      FETCH matching INTO item.problem_id, item.name_en, item.kind,
                          item.best_sentence, item.distance;
      EXIT WHEN matching%NOTFOUND;
      position_no     := position_no + 1;
      item.match_rank := position_no;
      PIPE ROW (item);
    END LOOP;
    CLOSE matching;
    RETURN;
  END match_symptoms;

END advice_pkg;
/

SELECT name, type, line, position, text
  FROM user_errors
 WHERE name = 'ADVICE_PKG'
 ORDER BY type, sequence;
