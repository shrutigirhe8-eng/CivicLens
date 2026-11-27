package com.example.backend.modules.identity.exception;

import java.util.Map;

public class RegistrationFailure extends RuntimeException {
    public enum Kind { VALIDATION, DUPLICATE_EMAIL, DUPLICATE_PHONE }

    private final Kind kind;
    private final Map<String, String> errors;
    private RegistrationFailure(Kind kind, Map<String, String> errors) {
        super(kind.name());
        this.kind = kind;
        this.errors = Map.copyOf(errors);
    }

    public static RegistrationFailure validation(Map<String, String> errors) {
        return new RegistrationFailure(Kind.VALIDATION, errors);
    }

    public static RegistrationFailure duplicate(Kind kind) {
        return new RegistrationFailure(kind, Map.of());
    }

    public Kind kind() { return kind; }
    public Map<String, String> errors() { return errors; }
}
