package com.example.backend.modules.identity.dto;

import tools.jackson.core.JacksonException;
import tools.jackson.core.StreamReadFeature;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.InputStream;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Supplier;
import java.util.regex.Pattern;

final class IdentityInput {
    private static final Pattern EMAIL = Pattern.compile(
            "[A-Za-z0-9!#$%&'*+/=?^`{|}~_-]+(?:\\.[A-Za-z0-9!#$%&'*+/=?^`{|}~_-]+)*"
                    + "@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?"
                    + "(?:\\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+");
    private static final Pattern OUTER_WHITESPACE = Pattern.compile("^\\p{IsWhite_Space}+|\\p{IsWhite_Space}+$");
    private static final JsonMapper JSON = JsonMapper.builder()
            .enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION)
            .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
            .build();

    private static final Pattern PHONE = Pattern.compile("[6-9][0-9]{9}");

    private IdentityInput() {}

    static JsonNode read(InputStream body, Set<String> fields, Supplier<? extends RuntimeException> invalid) {
        JsonNode input;
        try {
            input = JSON.readTree(body);
        } catch (JacksonException failure) {
            throw invalid.get();
        }
        if (input == null || !input.isObject() || !fields.containsAll(input.propertyNames())) {
            throw invalid.get();
        }
        return input;
    }

    static String text(JsonNode input, Map<String, String> errors, String key, String label, boolean trim) {
        JsonNode value = input.get(key);
        if (value == null || value.isNull()) {
            errors.put(key, label + " is required");
            return null;
        }
        if (!value.isString()) {
            errors.put(key, label + " must be a string");
            return null;
        }
        String text = value.asString();
        if (trim) {
            text = OUTER_WHITESPACE.matcher(text).replaceAll("");
        }
        if (text.isEmpty()) {
            errors.put(key, label + " is required");
            return null;
        }
        return text;
    }

    static String email(JsonNode input, Map<String, String> errors) {
        String email = text(input, errors, "email", "Email", true);
        if (email == null) {
            return null;
        }
        if (email.length() > 254 || email.indexOf('@') > 64 || !EMAIL.matcher(email).matches()) {
            errors.put("email", "Invalid email address");
        }
        return email.toLowerCase(Locale.ROOT);
    }

    static String fullName(JsonNode input, Map<String, String> errors) {
        String name = text(input, errors, "fullName", "Full name", true);
        if (name != null && (length(name) < 2 || length(name) > 100
                || name.codePoints().anyMatch(Character::isISOControl))) {
            errors.put("fullName", "Full name must contain 2 to 100 characters and no control characters");
        }
        return name;
    }

    static String phoneNumber(JsonNode input, Map<String, String> errors) {
        String phone = text(input, errors, "phoneNumber", "Mobile number", true);
        if (phone != null && !PHONE.matcher(phone).matches()) {
            errors.put("phoneNumber", "Invalid mobile number");
        }
        return phone;
    }

    static int length(String value) {
        return value.codePointCount(0, value.length());
    }
}
