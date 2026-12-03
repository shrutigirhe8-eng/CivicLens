ALTER TABLE complaints
    ADD COLUMN latitude numeric(8, 6),
    ADD COLUMN longitude numeric(9, 6),
    ADD CONSTRAINT complaint_coordinate_pair CHECK (
        (latitude IS NULL AND longitude IS NULL)
        OR (latitude IS NOT NULL AND longitude IS NOT NULL
            AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
    );

CREATE TABLE complaint_images (
    complaint_id bigint NOT NULL REFERENCES complaints(id) ON DELETE RESTRICT,
    display_order smallint NOT NULL CHECK (display_order BETWEEN 0 AND 2),
    storage_key uuid NOT NULL UNIQUE,
    original_sha256 char(64) NOT NULL CHECK (original_sha256 ~ '^[0-9a-f]{64}$'),
    media_type varchar(10) NOT NULL CHECK (media_type IN ('image/jpeg', 'image/png')),
    byte_size bigint NOT NULL CHECK (byte_size > 0),
    width integer NOT NULL CHECK (width BETWEEN 1 AND 2048),
    height integer NOT NULL CHECK (height BETWEEN 1 AND 2048),
    PRIMARY KEY (complaint_id, display_order)
);
