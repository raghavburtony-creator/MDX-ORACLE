-- Checks the symptom search. Run as CROPAPP after 02_advice_pkg.sql and 04_embeddings.sql
-- (Run script, F5). Nothing is changed.
-- The first lines should all say PASS. Then 20 tomato sentences plus one chilli and one
-- cabbage smoke sentence are checked against the top 3.
-- The sentences were written by someone who had read the stored descriptions, so real
-- farmers may do worse.

SET SERVEROUTPUT ON
SET DEFINE OFF

DECLARE
  found     NUMBER;
  total     NUMBER;
  asked     NUMBER := 0;
  hits      NUMBER := 0;
  PROCEDURE report(passed BOOLEAN, label VARCHAR2) IS
  BEGIN
    DBMS_OUTPUT.PUT_LINE(CASE WHEN passed THEN 'PASS' ELSE 'FAIL' END || '  ' || label);
  END;
  -- Is the expected tomato problem in the top 3 for this sentence?
  PROCEDURE try_sentence(expected VARCHAR2, typed VARCHAR2) IS
    place  NUMBER;
    top3   VARCHAR2(1000);
  BEGIN
    SELECT MAX(CASE WHEN m.problem_id = expected THEN m.match_rank END),
           LISTAGG(REPLACE(m.problem_id, 'tomato_', '') || ' '
                   || TO_CHAR(m.distance, 'FM0.000'), ', ')
             WITHIN GROUP (ORDER BY m.match_rank)
      INTO place, top3
      FROM TABLE(advice_pkg.match_symptoms('tomato', typed)) m;
    asked := asked + 1;
    IF place IS NOT NULL THEN
      hits := hits + 1;
    END IF;
    report(place IS NOT NULL,
           REPLACE(expected, 'tomato_', '') || ' (place ' || NVL(TO_CHAR(place), '-') || '): "'
           || typed || '"');
    DBMS_OUTPUT.PUT_LINE('        top 3: ' || top3);
  END;
  -- One representative non-tomato symptom smoke test per crop.
  PROCEDURE try_crop_sentence(crop VARCHAR2, expected VARCHAR2, typed VARCHAR2) IS
    place NUMBER;
    top3 VARCHAR2(1000);
  BEGIN
    SELECT MAX(CASE WHEN m.problem_id = expected THEN m.match_rank END),
           LISTAGG(m.problem_id || ' ' || TO_CHAR(m.distance, 'FM0.000'), ', ')
             WITHIN GROUP (ORDER BY m.match_rank)
      INTO place, top3
      FROM TABLE(advice_pkg.match_symptoms(crop, typed)) m;
    report(place IS NOT NULL, crop || ' symptom finds ' || expected
           || ' in the top 3 (place ' || NVL(TO_CHAR(place), '-') || ')');
    DBMS_OUTPUT.PUT_LINE('        top 3: ' || top3);
  END;
BEGIN
  SELECT COUNT(*) INTO found FROM user_mining_models WHERE model_name = 'ALL_MINILM_L12_V2';
  report(found = 1, 'the text model is loaded');
  SELECT COUNT(*), COUNT(CASE WHEN embedding IS NOT NULL THEN 1 END) INTO total, found FROM symptoms;
  report(total = 49 AND found = 49, 'descriptions with an embedding: ' || found || ' of ' || total);

  -- A stored description, typed word for word, finds its own problem first.
  total := 0;
  found := 0;
  FOR s IN (SELECT p.crop_id, s.problem_id, s.description_en
              FROM symptoms s JOIN problems p ON p.problem_id = s.problem_id) LOOP
    DECLARE
      first_place NUMBER;
    BEGIN
      SELECT COUNT(*) INTO first_place
        FROM TABLE(advice_pkg.match_symptoms(s.crop_id, s.description_en))
       WHERE match_rank = 1 AND problem_id = s.problem_id;
      total := total + 1;
      found := found + first_place;
    END;
  END LOOP;
  report(total = 49 AND found = 49,
         'a description typed word for word comes first: ' || found || ' of ' || total);

  SELECT COUNT(*) INTO found
    FROM TABLE(advice_pkg.match_symptoms('tomato', 'white insects under the leaves'));
  report(found = 3, 'three problems come back');
  SELECT COUNT(DISTINCT problem_id) INTO found
    FROM TABLE(advice_pkg.match_symptoms('tomato', 'white insects under the leaves'));
  report(found = 3, 'no problem is listed twice');
  SELECT COUNT(*) INTO found
    FROM TABLE(advice_pkg.match_symptoms('tomato', 'white insects under the leaves')) a,
         TABLE(advice_pkg.match_symptoms('tomato', 'white insects under the leaves')) b
   WHERE a.match_rank < b.match_rank AND a.distance > b.distance;
  report(found = 0, 'closest comes first');
  SELECT COUNT(*) INTO found FROM TABLE(advice_pkg.match_symptoms('tomato', ' ab 12 '));
  report(found = 0, 'under 3 letters gives nothing');
  BEGIN
    SELECT COUNT(*) INTO found FROM TABLE(advice_pkg.match_symptoms('no_such_crop', 'white insects'));
    report(FALSE, 'unknown crop refused');
  EXCEPTION WHEN OTHERS THEN report(SQLCODE = -20006, 'unknown crop refused');
  END;

  DBMS_OUTPUT.PUT_LINE('--- 20 farmer sentences ---');
  try_sentence('tomato_whitefly', 'small white flies come out in a cloud when I shake my tomato plants');
  try_sentence('tomato_whitefly', 'lots of little white bugs hiding below the leaves and the leaves feel sticky');
  try_sentence('tomato_aphid', 'clusters of little green bugs on the new shoots');
  try_sentence('tomato_aphid', 'ants are climbing my plant and there are many soft black insects bunched under the leaves');
  try_sentence('tomato_thrips', 'the young leaves look silver and twisted with little black dots');
  try_sentence('tomato_mealybug', 'something like white cotton wool stuck on the stems');
  try_sentence('tomato_cutworm', 'my seedlings are chopped off near the ground in the morning');
  try_sentence('tomato_cutworm', 'fat worms in the soil that roll into a ball when I touch them');
  try_sentence('tomato_leaf_miner', 'there are squiggly white lines drawn inside the leaf');
  try_sentence('tomato_fruit_caterpillar', 'worm inside my tomato and a round hole in the fruit');
  try_sentence('tomato_fruit_caterpillar', 'caterpillars eating into the flowers and tomatoes, leaving droppings');
  try_sentence('tomato_spider_mites', 'very fine cobweb under the leaves');
  try_sentence('tomato_spider_mites', 'leaves covered with tiny yellow dots and thin web, they look dusty and dry');
  try_sentence('tomato_early_blight', 'brown circles with rings on the older leaves near the bottom');
  try_sentence('tomato_late_blight', 'after heavy rain big dark wet patches on leaves and white mould underneath');
  try_sentence('tomato_bacterial_spot', 'many tiny dark spots on leaves and rough scabs on the green tomatoes');
  try_sentence('tomato_yellow_leaf_curl_virus', 'new leaves are tiny, curled up like cups and yellow, plant not growing');
  try_sentence('tomato_mosaic_virus', 'leaves have a patchwork of light green and dark green');
  try_sentence('tomato_septoria_leaf_spot', 'lots of small grey spots with a dark border and little black points on the lower leaves');
  try_sentence('tomato_leaf_mold', 'yellow marks on top of the leaf and olive coloured fuzz below');

  report(hits >= 16, hits || ' of ' || asked || ' tomato sentences in the top 3 (target 16)');
  DBMS_OUTPUT.PUT_LINE('--- Cross-crop symptom checks ---');
  try_crop_sentence('chilli', 'chilli_cercospora_leaf_spot',
    'small round or oblong water-soaked spots turn brown with dark margins on chilli leaves');
  try_crop_sentence('cabbage', 'cabbage_black_rot',
    'yellow V-shaped lesions start at the leaf edge and black veins appear');
END;
/
