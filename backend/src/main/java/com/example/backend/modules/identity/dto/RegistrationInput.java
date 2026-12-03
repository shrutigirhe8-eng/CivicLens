package com.example.backend.modules.identity.dto;

import com.example.backend.modules.identity.exception.RegistrationFailure;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

@Component
public class RegistrationInput {
    private static final Set<String> FIELDS = Set.of("fullName", "email", "phoneNumber", "password");

    public RegistrationRequest parse(InputStream body) {
        var input = IdentityInput.read(body, FIELDS, this::invalidRequest);

        Map<String, String> errors = new LinkedHashMap<>();
        String name = IdentityInput.fullName(input, errors);
        String email = IdentityInput.email(input, errors);
        String phone = IdentityInput.phoneNumber(input, errors);
        String password = IdentityInput.text(input, errors, "password", "Password", false);
        if (password != null) {
            if (IdentityInput.length(password) < 8) {
                errors.put("password", "Password must contain at least 8 characters");
            } else if (IdentityInput.length(password) > 128) {
                errors.put("password", "Password must contain at most 128 characters");
            } else if (password.codePoints().anyMatch(Character::isSpaceChar)) {
                errors.put("password", "Password must not contain spaces");
            }
        }
        if (!errors.isEmpty()) {
            throw RegistrationFailure.validation(errors);
        }
        return new RegistrationRequest(name, email, phone, password);
    }

    private RegistrationFailure invalidRequest() {
        return RegistrationFailure.validation(Map.of("request", "Invalid registration request"));
    }
}
