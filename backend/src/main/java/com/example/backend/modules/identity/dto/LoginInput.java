package com.example.backend.modules.identity.dto;

import com.example.backend.modules.identity.exception.LoginFailure;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

@Component
public class LoginInput {
    public Credentials parse(InputStream body) {
        var input = IdentityInput.read(body, Set.of("email", "password"),
                () -> LoginFailure.validation(Map.of("request", "Invalid login request")));
        Map<String, String> errors = new LinkedHashMap<>();
        String email = IdentityInput.email(input, errors);
        String password = IdentityInput.text(input, errors, "password", "Password", false);
        if (password != null && IdentityInput.length(password) > 128) {
            errors.put("password", "Password must contain at most 128 characters");
        }
        if (!errors.isEmpty()) {
            throw LoginFailure.validation(errors);
        }
        return new Credentials(email, password);
    }

    public record Credentials(String email, String password) {
        @Override
        public String toString() {
            return "Credentials[redacted]";
        }
    }
}
