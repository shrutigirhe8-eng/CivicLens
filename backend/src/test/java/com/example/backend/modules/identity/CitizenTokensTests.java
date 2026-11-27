package com.example.backend.modules.identity;

import com.example.backend.modules.identity.entity.User;
import com.example.backend.modules.identity.enums.Role;
import com.example.backend.modules.identity.service.CitizenTokens;
import com.nimbusds.jose.*;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.SignedJWT;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CitizenTokensTests {
    private static final long NOW = 1_800_000_000;
    private final byte[] secret = new byte[64];
    private final Clock clock = Clock.fixed(Instant.ofEpochSecond(NOW), ZoneOffset.UTC);

    @Test
    void issuesApprovedClaimsAndChecksTheExactExpiryBoundary() throws Exception {
        var tokens = tokens(0);
        User user = mock(User.class);
        when(user.getId()).thenReturn(22L);
        when(user.getRole()).thenReturn(Role.CITIZEN);
        String raw = tokens.issue(user);
        var jwt = SignedJWT.parse(raw);
        assertEquals(JWSAlgorithm.HS256, jwt.getHeader().getAlgorithm());
        assertEquals("22", jwt.getJWTClaimsSet().getSubject());
        assertEquals("CITIZEN", jwt.getJWTClaimsSet().getStringClaim("role"));
        assertEquals("issuer", jwt.getJWTClaimsSet().getIssuer());
        assertEquals(java.util.List.of("audience"), jwt.getJWTClaimsSet().getAudience());
        assertEquals(NOW, jwt.getJWTClaimsSet().getIssueTime().toInstant().getEpochSecond());
        assertTrue(tokens(1799).verify(raw).isPresent());
        assertTrue(tokens(1800).verify(raw).isEmpty());
        String alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
        int last = raw.length() - 1;
        String nonCanonical = raw.substring(0, last) + alphabet.charAt(alphabet.indexOf(raw.charAt(last)) | 1);
        assertTrue(tokens(0).verify(nonCanonical).isEmpty());
    }

    @Test
    void rejectsWrongAlgorithmsAndInvalidOrMissingClaims() throws Exception {
        assertTrue(tokens(0).verify(signed(claims(), JWSAlgorithm.HS512)).isEmpty());
        for (String required : claims().keySet()) {
            var values = claims();
            values.remove(required);
            assertTrue(tokens(0).verify(signed(values, JWSAlgorithm.HS256)).isEmpty(), required);
        }
        for (var change : Map.<String, Object>of(
                "sub", "022", "role", "UNKNOWN", "iss", "wrong", "aud", "other",
                "iat", Long.toString(NOW), "exp", NOW + 1801).entrySet()) {
            var values = claims();
            values.put(change.getKey(), change.getValue());
            assertTrue(tokens(0).verify(signed(values, JWSAlgorithm.HS256)).isEmpty(), change.getKey());
        }
        var future = claims();
        future.put("iat", NOW + 30);
        assertTrue(tokens(0).verify(signed(future, JWSAlgorithm.HS256)).isPresent());
        future.put("iat", NOW + 31);
        assertTrue(tokens(0).verify(signed(future, JWSAlgorithm.HS256)).isEmpty());
        var equalTimes = claims();
        equalTimes.put("exp", NOW);
        assertTrue(tokens(0).verify(signed(equalTimes, JWSAlgorithm.HS256)).isEmpty());
    }

    @Test
    void rejectsMissingOrInvalidSigningConfiguration() {
        assertThrows(IllegalArgumentException.class, () -> new CitizenTokens(clock, "", "issuer", "audience"));
        assertThrows(IllegalArgumentException.class, () -> new CitizenTokens(clock, "not@base64", "issuer", "audience"));
        String key = Base64.getEncoder().encodeToString(secret);
        assertThrows(IllegalArgumentException.class, () -> new CitizenTokens(clock, key, "", "audience"));
        assertThrows(IllegalArgumentException.class, () -> new CitizenTokens(clock, key, "issuer", " "));
    }

    private CitizenTokens tokens(long offset) {
        return new CitizenTokens(Clock.offset(clock, java.time.Duration.ofSeconds(offset)),
                Base64.getEncoder().encodeToString(secret), "issuer", "audience");
    }

    private Map<String, Object> claims() {
        return new LinkedHashMap<>(Map.of("iss", "issuer", "aud", "audience", "sub", "22",
                "role", "CITIZEN", "iat", NOW, "exp", NOW + 1800));
    }

    private String signed(Map<String, Object> values, JWSAlgorithm algorithm) throws Exception {
        var token = new JWSObject(new JWSHeader(algorithm), new Payload(values));
        token.sign(new MACSigner(secret));
        return token.serialize();
    }
}
