package com.example.backend.modules.complaints.exception;

import java.util.Map;

public final class ComplaintFailure extends RuntimeException {
    public enum Kind { VALIDATION, CONFLICT, GEOGRAPHICAL_DUPLICATE, TOO_LARGE, UNSUPPORTED_MEDIA }

    private final Kind kind;
    private final Map<String, String> errors;

    public ComplaintFailure(Kind kind, Map<String, String> errors) {
        this.kind = kind;
        this.errors = Map.copyOf(errors);
    }

    public Kind kind() { return kind; }
    public Map<String, String> errors() { return errors; }

    public static ComplaintFailure validation(Map<String, String> errors) {
        return new ComplaintFailure(Kind.VALIDATION, errors);
    }
}
