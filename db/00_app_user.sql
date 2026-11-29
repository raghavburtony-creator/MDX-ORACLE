-- Creates the app's own database user, CROPAPP, with limited rights.
-- Run ONCE, signed in as ADMIN (Database Actions > SQL > Run script, F5).
--
-- Before running: replace <password> in the worksheet, not in this file.
-- 12 to 30 characters, with an upper-case letter, a lower-case letter and a number.
-- It must not contain a double quote or the user name.
-- Never save or commit the real password.

CREATE USER cropapp IDENTIFIED BY "<password>" QUOTA 2G ON data;

GRANT CREATE SESSION, CREATE TABLE, CREATE VIEW, CREATE PROCEDURE,
      CREATE SEQUENCE, CREATE MINING MODEL TO cropapp;

-- Lets CROPAPP sign in to Database Actions.
BEGIN
  ORDS_ADMIN.ENABLE_SCHEMA(
    p_enabled             => TRUE,
    p_schema              => 'CROPAPP',
    p_url_mapping_type    => 'BASE_PATH',
    p_url_mapping_pattern => 'cropapp',
    p_auto_rest_auth      => TRUE);
  COMMIT;
END;
/
