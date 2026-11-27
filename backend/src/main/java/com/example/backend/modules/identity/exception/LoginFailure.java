package com.example.backend.modules.identity.exception;

import java.util.Map;

public class LoginFailure extends RuntimeException {
    private final boolean invalidCredentials;
    private final Map<String, String> errors;

    private LoginFailure(boolean invalidCredentials, Map<String, String> errors) {
        super(invalidCredentials ? "Invalid email or password" : "Validation failed");
        this.invalidCredentials = invalidCredentials;
        this.errors = Map.copyOf(errors);
    }

    public static LoginFailure credentials() {
        return new LoginFailure(true, Map.of());
    }

    public static LoginFailure validation(Map<String, String> errors) {
        return new LoginFailure(false, errors);
    }

    public boolean invalidCredentials() { return invalidCredentials; }
    public Map<String, String> errors() { return errors; }
}
