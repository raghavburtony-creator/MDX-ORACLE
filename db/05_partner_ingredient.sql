-- Adds treatments.partner_active_ingredient to a database made before it had one.
-- Run as CROPAPP before 03_seed_tomato.sql (Run script, F5). Safe to run again.
-- A new database doesn't need it: 01_tables.sql already has the column.

SET SERVEROUTPUT ON

DECLARE
  found NUMBER;
BEGIN
  SELECT COUNT(*) INTO found FROM user_tab_columns
   WHERE table_name = 'TREATMENTS' AND column_name = 'PARTNER_ACTIVE_INGREDIENT';
  IF found = 0 THEN
    EXECUTE IMMEDIATE
      'ALTER TABLE treatments ADD (partner_active_ingredient VARCHAR2(200 CHAR))';
    DBMS_OUTPUT.PUT_LINE('Column partner_active_ingredient added.');
  ELSE
    DBMS_OUTPUT.PUT_LINE('Column partner_active_ingredient is already there.');
  END IF;
END;
/
