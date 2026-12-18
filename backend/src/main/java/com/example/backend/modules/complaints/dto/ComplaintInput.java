package com.example.backend.modules.complaints.dto;

import com.example.backend.modules.complaints.enums.ComplaintCategory;
import com.example.backend.modules.complaints.exception.ComplaintFailure;
import tools.jackson.core.JacksonException;
import tools.jackson.core.StreamReadFeature;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.LinkedHashMap;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

public record ComplaintInput(String title, String description, ComplaintCategory category,
                             String address, String city, String pinCode, BigDecimal latitude, BigDecimal longitude,
                             boolean duplicateOverrideAcknowledged, String distinctIssueReason) {
    public ComplaintInput(String title, String description, ComplaintCategory category,
                          String address, String city, String pinCode, BigDecimal latitude, BigDecimal longitude) {
        this(title, description, category, address, city, pinCode, latitude, longitude, false, null);
    }
    private static final Set<String> FIELDS = Set.of("title", "description", "category", "address", "city", "pinCode",
            "duplicateOverrideAcknowledged", "distinctIssueReason");
    private static final Pattern OUTER_WHITESPACE = Pattern.compile("^\\p{IsWhite_Space}+|\\p{IsWhite_Space}+\\z");
    private static final Pattern PIN = Pattern.compile("[1-9][0-9]{5}");
    private static final JsonMapper JSON = JsonMapper.builder()
            .enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION)
            .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
            .enable(DeserializationFeature.USE_BIG_DECIMAL_FOR_FLOATS)
            .build();

    public static ComplaintInput parse(byte[] body) {
        return parse(body, false);
    }

    public static ComplaintInput parseEnriched(byte[] body) {
        return parse(body, true);
    }

    public record IssueCoordinates(BigDecimal latitude, BigDecimal longitude) {
        public static IssueCoordinates parse(byte[] body) {
            JsonNode input = read(body);
            if (input == null || !input.isObject() || input.size() != 2 ||
                    !input.has("latitude") || !input.has("longitude")) throw invalidRequest();
            Map<String, String> errors = new LinkedHashMap<>();
            var latitude = coordinate(input.get("latitude"), "latitude", 90, errors);
            var longitude = coordinate(input.get("longitude"), "longitude", 180, errors);
            if (!errors.isEmpty()) throw ComplaintFailure.validation(errors);
            return new IssueCoordinates(latitude, longitude);
        }
    }

    private static JsonNode read(byte[] body) {
        try {
            return JSON.readTree(body);
        } catch (JacksonException failure) {
            throw invalidRequest();
        }
    }

    private static ComplaintInput parse(byte[] body, boolean enriched) {
        JsonNode input = read(body);
        if (input == null || !input.isObject() || input.propertyNames().stream().anyMatch(
                field -> (!enriched && ("duplicateOverrideAcknowledged".equals(field) || "distinctIssueReason".equals(field)))
                        || !FIELDS.contains(field) && !(enriched && ("latitude".equals(field) || "longitude".equals(field))))) {
            throw invalidRequest();
        }

        Map<String, String> errors = new LinkedHashMap<>();
        String title = text(input, errors, "title", 5, 150, false);
        String description = text(input, errors, "description", 20, 2000, true);
        String address = text(input, errors, "address", 5, 300, true);
        String city = text(input, errors, "city", 2, 100, false);
        String pin = OUTER_WHITESPACE.matcher(string(input, "pinCode")).replaceAll("");
        if (!PIN.matcher(pin).matches()) errors.put("pinCode", "Enter a six-digit PIN code");
        ComplaintCategory category = null;
        try {
            category = ComplaintCategory.valueOf(string(input, "category"));
        } catch (IllegalArgumentException failure) {
            errors.put("category", "Select a supported category");
        }
        BigDecimal latitude = null;
        BigDecimal longitude = null;
        if (enriched && (input.has("latitude") || input.has("longitude"))) {
            latitude = coordinate(input.get("latitude"), "latitude", 90, errors);
            longitude = coordinate(input.get("longitude"), "longitude", 180, errors);
        }
        boolean acknowledged = input.has("duplicateOverrideAcknowledged") && input.get("duplicateOverrideAcknowledged").isBoolean()
                && input.get("duplicateOverrideAcknowledged").asBoolean();
        if (input.has("duplicateOverrideAcknowledged") && !input.get("duplicateOverrideAcknowledged").isBoolean()) {
            errors.put("duplicateOverrideAcknowledged", "Acknowledgement must be boolean");
        }
        String reason = input.has("distinctIssueReason") && !input.get("distinctIssueReason").isNull()
                ? text(input, errors, "distinctIssueReason", 20, 500, false) : null;
        if (!acknowledged && reason != null && !reason.isBlank()) {
            errors.put("distinctIssueReason", "A distinct-issue reason requires acknowledgement");
        }
        if (acknowledged && (reason == null || reason.isBlank())) {
            errors.put("distinctIssueReason", "Provide a distinct-issue reason");
        }
        if (!errors.isEmpty()) throw ComplaintFailure.validation(errors);
        return new ComplaintInput(title, description, category, address, city, pin, latitude, longitude, acknowledged, reason);
    }

    private static BigDecimal coordinate(JsonNode node, String key, int limit, Map<String, String> errors) {
        if (node != null && node.isNumber() && Double.isFinite(node.asDouble())) {
            var number = node.decimalValue();
            if (number.abs().compareTo(BigDecimal.valueOf(limit)) <= 0) {
                if (number.abs().compareTo(new BigDecimal("0.0000005")) < 0) return BigDecimal.ZERO.setScale(6);
                return number.setScale(6, RoundingMode.HALF_UP);
            }
        }
        errors.put(key, "Enter a coordinate between -" + limit + " and " + limit);
        return null;
    }

    private static String string(JsonNode input, String field) {
        JsonNode node = input.get(field);
        return node != null && node.isString() ? node.asString() : "";
    }

    private static String text(JsonNode input, Map<String, String> errors, String field,
                               int min, int max, boolean multiline) {
        String normalized = OUTER_WHITESPACE.matcher(string(input, field).replace("\r\n", "\n")).replaceAll("");
        int count = normalized.codePointCount(0, normalized.length());
        if (count < min || count > max || normalized.codePoints().anyMatch(
                cp -> (Character.isISOControl(cp) && !(multiline && cp == '\n'))
                        || (cp >= Character.MIN_SURROGATE && cp <= Character.MAX_SURROGATE))) {
            errors.put(field, "Enter " + min + " to " + max + " characters without unsupported controls");
        }
        return normalized;
    }

    private static ComplaintFailure invalidRequest() {
        return ComplaintFailure.validation(Map.of("request", "Invalid complaint submission request"));
    }

    @Override public String toString() { return "ComplaintInput[redacted]"; }
}
