package com.example.backend.modules.identity.exception;

import java.util.Map;

public final class ProfileFailure extends RuntimeException {
    public enum Kind { VALIDATION, DUPLICATE_PHONE, MISSING_ACCOUNT, ACCESS_DENIED }

    private final Kind kind;
    private final Map<String, String> errors;

    public ProfileFailure(Kind kind) {
        this(kind, Map.of());
    }

    private ProfileFailure(Kind kind, Map<String, String> errors) {
        super(kind.name());
        this.kind = kind;
        this.errors = Map.copyOf(errors);
    }

    public static ProfileFailure validation(Map<String, String> errors) {
        return new ProfileFailure(Kind.VALIDATION, errors);
    }

    public Kind kind() { return kind; }
    public Map<String, String> errors() { return errors; }
}
