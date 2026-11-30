-- Adds the sources registry and the verification columns (#58, D-32) to a database made before
-- it had them. Run as CROPAPP (Run script, F5), after 05_partner_ingredient.sql if that was
-- needed, and before 03_seed_tomato.sql. Safe to run again. Deletes nothing.
-- A new database doesn't need it: 01_tables.sql already has all of this.
-- Existing rows start as UNVERIFIED; loading 03 and 06 gives them their source and status.

SET SERVEROUTPUT ON
SET DEFINE OFF

DECLARE
  found NUMBER;

  -- All of a table's new columns are added by one statement; p_probe tells if it already ran.
  PROCEDURE add_columns(p_table VARCHAR2, p_probe VARCHAR2, p_columns VARCHAR2) IS
    how_many NUMBER;
  BEGIN
    SELECT COUNT(*) INTO how_many FROM user_tab_columns
     WHERE table_name = p_table AND column_name = p_probe;
    IF how_many = 0 THEN
      EXECUTE IMMEDIATE 'ALTER TABLE ' || p_table || ' ADD (' || p_columns || ')';
      DBMS_OUTPUT.PUT_LINE(p_table || ': columns added.');
    ELSE
      DBMS_OUTPUT.PUT_LINE(p_table || ': columns are already there.');
    END IF;
  END add_columns;

  -- The *_VERIFIED_CK rules (also on sources) refuse a VERIFIED row with no checker
  -- (verified_by) or no date (verified_at). They do NOT check source_id: a VERIFIED row with
  -- no source is accepted by the database. Only db/tests require a source in data/*.csv.
  PROCEDURE add_verified_rule(p_table VARCHAR2) IS
    how_many  NUMBER;
    rule_name VARCHAR2(128) := p_table || '_VERIFIED_CK';
  BEGIN
    SELECT COUNT(*) INTO how_many FROM user_constraints WHERE constraint_name = rule_name;
    IF how_many = 0 THEN
      EXECUTE IMMEDIATE 'ALTER TABLE ' || p_table || ' ADD CONSTRAINT ' || rule_name
        || q'[ CHECK (verification_status <> 'VERIFIED'
               OR (verified_by IS NOT NULL AND verified_at IS NOT NULL))]';
      DBMS_OUTPUT.PUT_LINE(p_table || ': rule for VERIFIED added.');
    END IF;
  END add_verified_rule;
BEGIN
  SELECT COUNT(*) INTO found FROM user_tables WHERE table_name = 'SOURCES';
  IF found = 0 THEN
    EXECUTE IMMEDIATE q'[
      CREATE TABLE sources (
        source_id            VARCHAR2(40 CHAR)    CONSTRAINT sources_pk PRIMARY KEY,
        title                VARCHAR2(300 CHAR)   NOT NULL,
        publisher            VARCHAR2(200 CHAR),
        document_type        VARCHAR2(30 CHAR),
        source_document      VARCHAR2(1000 CHAR),
        version              VARCHAR2(50 CHAR),
        publication_date     DATE,
        effective_from       DATE,
        effective_to         DATE,
        superseded_date      DATE,
        verification_status  VARCHAR2(20 CHAR)    DEFAULT 'UNVERIFIED' NOT NULL
                             CONSTRAINT sources_status_ck CHECK (verification_status IN
                             ('VERIFIED', 'UNDER_REVIEW', 'SUPERSEDED', 'UNVERIFIED', 'UNKNOWN')),
        verified_by          VARCHAR2(100 CHAR),
        verified_at          DATE,
        notes                VARCHAR2(1000 CHAR),
        CONSTRAINT sources_verified_ck CHECK (verification_status <> 'VERIFIED'
          OR (verified_by IS NOT NULL AND verified_at IS NOT NULL))
      )]';
    DBMS_OUTPUT.PUT_LINE('Table sources created.');
  ELSE
    DBMS_OUTPUT.PUT_LINE('Table sources is already there.');
  END IF;

  add_columns('PROBLEMS', 'SOURCE_ID', q'[
    source_id            VARCHAR2(40 CHAR)
                         CONSTRAINT problems_source_fk REFERENCES sources,
    verification_status  VARCHAR2(20 CHAR)    DEFAULT 'UNVERIFIED' NOT NULL
                         CONSTRAINT problems_status_ck CHECK (verification_status IN
                         ('VERIFIED', 'UNDER_REVIEW', 'SUPERSEDED', 'UNVERIFIED', 'UNKNOWN')),
    verified_by          VARCHAR2(100 CHAR),
    verified_at          DATE]');
  add_verified_rule('PROBLEMS');

  add_columns('TREATMENTS', 'SOURCE_ID', q'[
    source_id            VARCHAR2(40 CHAR)
                         CONSTRAINT treatments_source_fk REFERENCES sources,
    verification_status  VARCHAR2(20 CHAR)    DEFAULT 'UNVERIFIED' NOT NULL
                         CONSTRAINT treatments_status_ck CHECK (verification_status IN
                         ('VERIFIED', 'UNDER_REVIEW', 'SUPERSEDED', 'UNVERIFIED', 'UNKNOWN')),
    verified_by          VARCHAR2(100 CHAR),
    verified_at          DATE]');
  add_verified_rule('TREATMENTS');

  add_columns('SUBSTANCE_STATUS', 'SOURCE_ID', q'[
    source_id            VARCHAR2(40 CHAR)
                         CONSTRAINT substance_status_source_fk REFERENCES sources,
    verification_status  VARCHAR2(20 CHAR)    DEFAULT 'UNVERIFIED' NOT NULL
                         CONSTRAINT substance_status_status_ck CHECK (verification_status IN
                         ('VERIFIED', 'UNDER_REVIEW', 'SUPERSEDED', 'UNVERIFIED', 'UNKNOWN')),
    verified_by          VARCHAR2(100 CHAR),
    verified_at          DATE]');
  add_verified_rule('SUBSTANCE_STATUS');

  add_columns('RESIDUE_SAMPLES', 'SOURCE_ID', q'[
    source_url           VARCHAR2(1000 CHAR),
    source_id            VARCHAR2(40 CHAR)
                         CONSTRAINT residue_samples_source_fk REFERENCES sources,
    verification_status  VARCHAR2(20 CHAR)    DEFAULT 'UNVERIFIED' NOT NULL
                         CONSTRAINT residue_samples_status_ck CHECK (verification_status IN
                         ('VERIFIED', 'UNDER_REVIEW', 'SUPERSEDED', 'UNVERIFIED', 'UNKNOWN')),
    verified_by          VARCHAR2(100 CHAR),
    verified_at          DATE,
    data_source          VARCHAR2(30 CHAR)    DEFAULT 'OFFICIAL_REPORT',
    demo_flag            CHAR(1)              DEFAULT 'N'
                         CONSTRAINT residue_samples_demo_ck CHECK (demo_flag IN ('Y', 'N'))]');
  add_verified_rule('RESIDUE_SAMPLES');

  add_columns('SCANS', 'DATA_SOURCE', q'[
    data_source          VARCHAR2(30 CHAR)    DEFAULT 'APP']');
END;
/
