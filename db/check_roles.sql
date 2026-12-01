-- Checks that ANALYTICS_RO can read the three Ministry views and holds nothing else.
-- Run as ADMIN after 12_roles.sql and 12b_roles_grants.sql (Run script, F5).
-- Every line should say PASS (7). Nothing is changed.
-- It does not look at privileges granted to PUBLIC.

SET SERVEROUTPUT ON

DECLARE
  found NUMBER;
  PROCEDURE report(passed BOOLEAN, label VARCHAR2) IS
  BEGIN
    DBMS_OUTPUT.PUT_LINE(CASE WHEN passed THEN 'PASS' ELSE 'FAIL' END || '  ' || label);
  END;
BEGIN
  SELECT COUNT(*) INTO found FROM dba_users WHERE username = 'ANALYTICS_RO';
  report(found = 1, 'user ANALYTICS_RO exists: ' || found || ', expected 1');

  SELECT COUNT(*) INTO found FROM dba_objects
   WHERE owner = 'CROPAPP' AND object_type = 'VIEW' AND status = 'VALID'
     AND object_name IN ('V_APEX_RESIDUE_MONTHLY', 'V_APEX_PESTICIDES_BY_CROP',
                         'V_APEX_LOCALITY_SUMMARY');
  report(found = 3, 'valid Ministry views: ' || found || ', expected 3');

  SELECT COUNT(*) INTO found FROM dba_tab_privs
   WHERE grantee = 'ANALYTICS_RO' AND owner = 'CROPAPP' AND privilege = 'SELECT'
     AND table_name IN ('V_APEX_RESIDUE_MONTHLY', 'V_APEX_PESTICIDES_BY_CROP',
                        'V_APEX_LOCALITY_SUMMARY');
  report(found = 3, 'read grants on those views: ' || found || ', expected 3');

  SELECT COUNT(*) INTO found FROM dba_tab_privs WHERE grantee = 'ANALYTICS_RO';
  report(found = 3, 'all object grants: ' || found || ', expected 3');

  SELECT COUNT(*) INTO found FROM dba_sys_privs WHERE grantee = 'ANALYTICS_RO';
  report(found = 0, 'system privileges: ' || found || ', expected 0');

  SELECT COUNT(*) INTO found FROM dba_role_privs WHERE grantee = 'ANALYTICS_RO';
  report(found = 0, 'roles: ' || found || ', expected 0');

  SELECT COUNT(*) INTO found FROM dba_synonyms
   WHERE owner = 'ANALYTICS_RO' AND table_owner = 'CROPAPP' AND synonym_name = table_name
     AND table_name IN ('V_APEX_RESIDUE_MONTHLY', 'V_APEX_PESTICIDES_BY_CROP',
                        'V_APEX_LOCALITY_SUMMARY');
  report(found = 3, 'synonyms for those views: ' || found || ', expected 3');
END;
/
