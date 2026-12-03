package com.example.backend.modules.complaints;

import com.example.backend.modules.complaints.dto.ComplaintInput;
import com.example.backend.modules.complaints.exception.ComplaintFailure;
import org.junit.jupiter.api.Test;
import java.nio.charset.StandardCharsets;
import static org.junit.jupiter.api.Assertions.*;

class ComplaintLocationInputTests {
    private static byte[] request(String extra) {
        return ("""
                {"title":"A broken lamp","description":"The street lamp is no longer working.",
                "category":"STREET_LIGHTS","address":"12 Station Road","city":"Nagpur","pinCode":"440001"
                """ + extra + "}").getBytes(StandardCharsets.UTF_8);
    }

    @Test
    void validatesBeforeRoundingAndPreservesLegacyInputRules() {
        var bytes = request(",\"latitude\":-21.0000005,\"longitude\":79.0000005");
        var input = ComplaintInput.parseEnriched(bytes);
        assertEquals("-21.000001", input.latitude().toPlainString());
        assertEquals("79.000001", input.longitude().toPlainString());
        assertThrows(ComplaintFailure.class, () -> ComplaintInput.parse(bytes));
        assertThrows(ComplaintFailure.class,
                () -> ComplaintInput.parseEnriched(request(",\"latitude\":90.0000001,\"longitude\":0")));
        assertThrows(ComplaintFailure.class, () -> ComplaintInput.parseEnriched(request(",\"latitude\":0")));
        assertEquals(ComplaintInput.parse(request("")), ComplaintInput.parseEnriched(request("")));
    }
}
