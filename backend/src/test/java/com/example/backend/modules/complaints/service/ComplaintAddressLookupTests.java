package com.example.backend.modules.complaints.service;

import com.example.backend.modules.complaints.exception.ComplaintAddressLookupFailure;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ComplaintAddressLookupTests {
    private final ComplaintAddressLookup lookup = new ComplaintAddressLookup("", 1000);

    @Test
    void returnsOnlyAvailableUsableFields() {
        var body = """
                {"results":[{"address_line1":"12 Example Road","city":"Nagpur","postcode":"440001","lat":21.1}]}
                """;
        assertEquals(Map.of("address", "12 Example Road", "city", "Nagpur", "pinCode", "440001"),
                lookup.suggestions(body.getBytes(StandardCharsets.UTF_8)));
        var partial = """
                {"results":[{"city":"Nagpur","postcode":"unavailable"}]}
                """;
        assertEquals(Map.of("city", "Nagpur"), lookup.suggestions(partial.getBytes(StandardCharsets.UTF_8)));
    }

    @Test
    void missingKeyReportsTheRequiredBackendConfiguration() {
        var failure = assertThrows(ComplaintAddressLookupFailure.class,
                () -> lookup.suggest(BigDecimal.ONE, BigDecimal.ONE));
        assertEquals("CIVICLENS_GEOAPIFY_API_KEY must be configured on the backend", failure.getMessage());
        assertEquals(true, failure.configuration());
    }
}
