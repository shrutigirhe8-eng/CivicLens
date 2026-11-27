package com.example.backend.modules.identity.service;

import com.example.backend.modules.identity.entity.User;
import com.example.backend.modules.identity.enums.Role;
import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.crypto.MACVerifier;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.nimbusds.jose.util.Base64URL;

import java.text.ParseException;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.Date;
import java.util.List;
import java.util.Optional;

public final class CitizenTokens {
    public static final int LIFETIME_SECONDS = 1800;
    private final Clock clock;
    private final String issuer;
    private final String audience;
    private final MACSigner signer;
    private final MACVerifier verifier;

    public CitizenTokens(Clock clock, String encodedSecret, String issuer, String audience) {
        this.clock = clock;
        this.issuer = issuer.strip();
        this.audience = audience.strip();
        if (this.issuer.isEmpty() || this.audience.isEmpty()) {
            throw new IllegalArgumentException("JWT issuer and audience are required");
        }
        byte[] secret;
        try {
            secret = Base64.getDecoder().decode(encodedSecret);
        } catch (IllegalArgumentException failure) {
            throw new IllegalArgumentException("JWT secret must be valid Base64");
        }
        if (secret.length < 32) {
            throw new IllegalArgumentException("JWT secret must contain at least 32 decoded bytes");
        }
        try {
            signer = new MACSigner(secret);
            verifier = new MACVerifier(secret);
        } catch (JOSEException failure) {
            throw new IllegalArgumentException("Invalid JWT signing configuration");
        }
    }

    public String issue(User user) {
        Instant now = clock.instant().truncatedTo(ChronoUnit.SECONDS);
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .issuer(issuer).audience(audience).subject(user.getId().toString())
                .claim("role", user.getRole().name())
                .issueTime(Date.from(now)).expirationTime(Date.from(now.plusSeconds(LIFETIME_SECONDS)))
                .build();
        SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
        try {
            jwt.sign(signer);
            return jwt.serialize();
        } catch (JOSEException failure) {
            throw new IllegalStateException("JWT signing failed");
        }
    }

    public Optional<Identity> verify(String raw) {
        try {
            SignedJWT jwt = SignedJWT.parse(raw);
            var header = jwt.getHeader();
            if (!JWSAlgorithm.HS256.equals(header.getAlgorithm())
                    || !jwt.getSignature().equals(Base64URL.encode(jwt.getSignature().decode()))
                    || !jwt.verify(verifier)) {
                return Optional.empty();
            }
            var claims = jwt.getJWTClaimsSet();
            var audiences = claims.getAudience();
            if (!issuer.equals(claims.getIssuer()) || audiences == null || !audiences.contains(audience)) {
                return Optional.empty();
            }
            String subject = claims.getSubject();
            if (subject == null || !subject.matches("[1-9][0-9]{0,18}")) {
                return Optional.empty();
            }
            var values = jwt.getPayload().toJSONObject();
            if (!(values.get("iat") instanceof Number) || !(values.get("exp") instanceof Number)) {
                return Optional.empty();
            }
            Date issued = claims.getIssueTime();
            Date expiration = claims.getExpirationTime();
            if (issued == null || expiration == null) {
                return Optional.empty();
            }
            Instant now = clock.instant();
            Instant iat = issued.toInstant();
            Instant exp = expiration.toInstant();
            if (!exp.isAfter(now) || iat.isAfter(now.plusSeconds(30))
                    || !exp.isAfter(iat) || exp.isAfter(iat.plusSeconds(LIFETIME_SECONDS))) {
                return Optional.empty();
            }
            String role = claims.getStringClaim("role");
            if (role == null) {
                return Optional.empty();
            }
            return Optional.of(new Identity(Long.parseLong(subject), Role.valueOf(role)));
        } catch (ParseException | JOSEException | IllegalArgumentException failure) {
            return Optional.empty();
        }
    }

    public record Identity(long userId, Role role) {}
}
