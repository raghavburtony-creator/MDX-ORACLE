-- Issue #70: provider-neutral environmental observations. Locality remains plain text (D-42); no spatial IDs or coordinates are stored.
BEGIN
  EXECUTE IMMEDIATE q'[CREATE TABLE env_observations (
    locality VARCHAR2(160) NOT NULL,
    observed_at TIMESTAMP WITH TIME ZONE NOT NULL,
    source_id VARCHAR2(40) NOT NULL,
    metric VARCHAR2(40) NOT NULL,
    value NUMBER(12,4) NOT NULL,
    unit VARCHAR2(12) NOT NULL,
    quality VARCHAR2(24) NOT NULL,
    location_precision VARCHAR2(24) NOT NULL,
    retrieved_at TIMESTAMP WITH TIME ZONE,
    spatial_resolution VARCHAR2(40),
    CONSTRAINT env_observations_pk PRIMARY KEY (locality, observed_at, source_id, metric),
    CONSTRAINT env_observations_quality_ck CHECK (quality IN ('OBSERVED','ESTIMATED','FORECAST')),
    CONSTRAINT env_observations_precision_ck CHECK (location_precision IN ('LOCALITY','UNKNOWN'))
  )]';
EXCEPTION WHEN OTHERS THEN
  IF SQLCODE != -955 THEN RAISE; END IF;
END;
/
BEGIN
  EXECUTE IMMEDIATE 'CREATE INDEX env_observations_time_ix ON env_observations (locality, observed_at)';
EXCEPTION WHEN OTHERS THEN
  IF SQLCODE != -955 THEN RAISE; END IF;
END;
/

-- Issue #171: add source retrieval metadata without changing the environmental cache key.
BEGIN
  EXECUTE IMMEDIATE 'ALTER TABLE env_observations ADD (retrieved_at TIMESTAMP WITH TIME ZONE)';
EXCEPTION WHEN OTHERS THEN
  IF SQLCODE != -1430 THEN RAISE; END IF;
END;
/
BEGIN
  EXECUTE IMMEDIATE 'ALTER TABLE env_observations ADD (spatial_resolution VARCHAR2(40))';
EXCEPTION WHEN OTHERS THEN
  IF SQLCODE != -1430 THEN RAISE; END IF;
END;
/
