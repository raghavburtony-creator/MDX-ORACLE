-- Creates ANALYTICS_RO, the read-only schema the public APEX residue page runs as (#67, #21,
-- D-39), and its synonyms for the three Ministry views.
-- Run ONCE, signed in as ADMIN (Database Actions > SQL > Run script, F5).
-- Order: this script, then apex/00_dashboard_views.sql and 12b_roles_grants.sql as CROPAPP,
-- then check_roles.sql as ADMIN.
--
-- Before running: replace <password> in the worksheet, not in this file.
-- 12 to 30 characters, with an upper-case letter, a lower-case letter and a number.
-- It must not contain a single or double quote or the user name, and must not be one of that
-- user's last four passwords.
-- Never save or commit the real password.
--
-- The account gets no system privilege, no role and no storage quota. It can't sign in to
-- the database: it has no CREATE SESSION.
-- Tried on cropdbscratch, 1 December 2026: an APEX workspace reads the views through this
-- schema without CREATE SESSION (db/README.md).
-- ASSUMPTION: a public APEX app page works the same way. Not yet tried.
-- The other roles of #67 (officer accounts, tokens) are not built here.

CREATE USER analytics_ro IDENTIFIED BY "<password>";

-- The queries in apex/queries/ name the views without a schema.
CREATE OR REPLACE SYNONYM analytics_ro.v_apex_residue_monthly
  FOR cropapp.v_apex_residue_monthly;
CREATE OR REPLACE SYNONYM analytics_ro.v_apex_pesticides_by_crop
  FOR cropapp.v_apex_pesticides_by_crop;
CREATE OR REPLACE SYNONYM analytics_ro.v_apex_locality_summary
  FOR cropapp.v_apex_locality_summary;
