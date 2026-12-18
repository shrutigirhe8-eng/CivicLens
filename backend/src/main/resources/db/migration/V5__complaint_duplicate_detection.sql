CREATE TABLE complaint_duplicate_warnings (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    citizen_id bigint NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    submission_key uuid NOT NULL,
    original_payload_digest char(64) NOT NULL CHECK (original_payload_digest ~ '^[0-9a-f]{64}$'),
    original_image_digests text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    expires_at timestamptz NOT NULL,
    consumed_at timestamptz,
    UNIQUE (citizen_id, submission_key)
);
CREATE INDEX complaint_duplicate_warnings_expiry_idx
    ON complaint_duplicate_warnings (expires_at) WHERE consumed_at IS NULL;

CREATE TABLE complaint_duplicate_overrides (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    complaint_id bigint NOT NULL UNIQUE REFERENCES complaints(id) ON DELETE RESTRICT,
    acknowledged boolean NOT NULL CHECK (acknowledged),
    distinct_issue_reason varchar(500) NOT NULL CHECK (char_length(distinct_issue_reason) BETWEEN 20 AND 500),
    created_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
