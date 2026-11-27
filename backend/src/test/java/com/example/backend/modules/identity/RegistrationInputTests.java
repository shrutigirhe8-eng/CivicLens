package com.example.backend.modules.identity;

import com.example.backend.modules.identity.dto.RegistrationInput;
import com.example.backend.modules.identity.exception.RegistrationFailure;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class RegistrationInputTests {
    private final RegistrationInput input = new RegistrationInput();
    private final JsonMapper json = new JsonMapper();

    @Test
    void preservesUnicodeAndCanonicalizesIdentifiers() {
        var result = parse(json.writeValueAsString(Map.of(
                "fullName", "  आरव  शर्मा  ", "email", "  AARAV+tag@Example.com ",
                "phoneNumber", " 9876543210 ", "password", "🟢".repeat(128))));
        assertEquals("आरव  शर्मा", result.fullName());
        assertEquals("aarav+tag@example.com", result.email());
        assertEquals("9876543210", result.phoneNumber());
        assertEquals("🟢".repeat(128), result.password());
    }

    @Test
    void reportsFieldsByRequiredTypeAndFormatWithoutEchoingInput() {
        var failure = assertThrows(RegistrationFailure.class, () -> parse(
                "{\"fullName\":null,\"email\":5,\"phoneNumber\":\"+919876543210\",\"password\":\"short\"}"));
        assertEquals(Map.of("fullName", "Full name is required", "email", "Email must be a string",
                "phoneNumber", "Invalid mobile number", "password", "Password must contain at least 8 characters"),
                failure.errors());
    }

    @Test
    void rejectsMalformedDuplicateAndUnexpectedFields() {
        for (String body : new String[]{"", "[]", "{} {}", "{", "{\"role\":\"ADMIN\"}",
                "{\"confirmPassword\":\"secret\"}", "{\"email\":\"a\",\"email\":\"b\"}"}) {
            var failure = assertThrows(RegistrationFailure.class, () -> parse(body));
            assertEquals(Map.of("request", "Invalid registration request"), failure.errors());
        }
    }

    private com.example.backend.modules.identity.dto.RegistrationRequest parse(String body) {
        return input.parse(new ByteArrayInputStream(body.getBytes(StandardCharsets.UTF_8)));
    }
}
