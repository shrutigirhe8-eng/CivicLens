CREATE TABLE complaints (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY CHECK (id BETWEEN 1 AND 9007199254740991),
    citizen_id bigint NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    submission_key uuid NOT NULL,
    reference_number varchar(15) NOT NULL UNIQUE CHECK (reference_number ~ '^CL-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}$'),
    title varchar(150) NOT NULL,
    description varchar(2000) NOT NULL,
    category varchar(32) NOT NULL CHECK (category IN (
        'STREET_LIGHTS', 'ROADS_AND_POTHOLES', 'GARBAGE_AND_CLEANLINESS', 'WATER_SUPPLY',
        'DRAINAGE', 'PARKS_AND_GREEN_SPACES', 'ENCROACHMENT', 'OTHER_ISSUES')),
    address varchar(300) NOT NULL,
    city varchar(100) NOT NULL,
    pin_code varchar(6) NOT NULL CHECK (pin_code ~ '^[1-9][0-9]{5}$'),
    status varchar(16) NOT NULL DEFAULT 'SUBMITTED' CHECK (status = 'SUBMITTED'),
    created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    UNIQUE (citizen_id, submission_key)
);
