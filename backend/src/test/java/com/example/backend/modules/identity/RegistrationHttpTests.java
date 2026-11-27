package com.example.backend.modules.identity;

import com.example.backend.modules.identity.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.http.*;
import java.sql.Timestamp;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ThreadLocalRandom;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=${CIVICLENS_TEST_DB_URL}",
        "spring.datasource.username=${CIVICLENS_TEST_DB_USERNAME}",
        "spring.datasource.password=${CIVICLENS_TEST_DB_PASSWORD:}",
        "civiclens.registration.limit=20",
        "spring.jpa.show-sql=false"
})
@EnabledIfEnvironmentVariable(named = "CIVICLENS_TEST_DB_URL", matches = "jdbc:postgresql:.*")
class RegistrationHttpTests {
    private static final String PASSWORD = "Example@123";
    private static final String EMAIL_CONFLICT = "An account with this email already exists";
    private static final String PHONE_CONFLICT = "An account with this mobile number already exists";
    private final HttpClient client = HttpClient.newHttpClient();
    private final JsonMapper json = new JsonMapper();
    @LocalServerPort private int port;
    @Autowired private JdbcTemplate jdbc;
    @MockitoSpyBean private PasswordEncoder encoder;
    @MockitoSpyBean private UserRepository users;

    @Test
    void verifiesContractsPersistenceConcurrencyAndRateLimit() throws Exception {
        String email = email();
        String phone = phone();
        String payload = registration(email.toUpperCase(java.util.Locale.ROOT), phone);
        var success = client.send(post(payload, "application/json", "203.0.113.1"), HttpResponse.BodyHandlers.ofString());
        assertEquals(201, success.statusCode(), success.body());
        JsonNode result = json.readTree(success.body());
        assertTrue(result.get("success").asBoolean());
        assertEquals("Citizen registered successfully", result.get("message").asString());
        JsonNode data = result.get("data");
        assertTrue(data.get("id").isIntegralNumber());
        assertEquals(email, data.get("email").asString());
        assertEquals(phone, data.get("phoneNumber").asString());
        assertEquals("Citizen Test", data.get("fullName").asString());
        assertEquals("CITIZEN", data.get("role").asString());
        assertEquals(5, data.size());

        var stored = jdbc.queryForMap("SELECT password_hash, created_at, updated_at FROM users WHERE email = ?", email);
        String hash = (String) stored.get("password_hash");
        assertTrue(hash.startsWith("$argon2id$"));
        assertTrue(encoder.matches(PASSWORD, hash));
        assertFalse(encoder.matches(PASSWORD + "x", hash));
        assertNotEquals(hash, encoder.encode(PASSWORD));
        String longPassword = "🟢".repeat(128);
        String longHash = encoder.encode(longPassword);
        assertTrue(encoder.matches(longPassword, longHash));
        assertFalse(encoder.matches("🟢".repeat(127) + "x", longHash));
        assertEquals(stored.get("created_at"), stored.get("updated_at"));
        jdbc.update("UPDATE users SET full_name = ? WHERE email = ?", "Updated Name", email);
        var updated = jdbc.queryForObject("SELECT updated_at FROM users WHERE email = ?", Timestamp.class, email);
        assertTrue(updated.after((Timestamp) stored.get("updated_at")));

        assertError(send(registration(email, phone()), "application/json"), 409, EMAIL_CONFLICT);
        assertError(send(registration(email(), phone), "application/json"), 409, PHONE_CONFLICT);
        assertError(send(registration(email, phone), "application/json"), 409, EMAIL_CONFLICT);
        String otherPhone = phone();
        assertEquals(201, send(registration(email(), otherPhone), "application/json").statusCode());
        assertError(send(registration(email, otherPhone), "application/json"), 409, EMAIL_CONFLICT);
        var invalid = send("{\"email\":\"bad\",\"phoneNumber\":\"12\",\"password\":\"short\"}", "application/json");
        assertEquals(400, invalid.statusCode());
        assertEquals(json.readTree("{\"fullName\":\"Full name is required\",\"email\":\"Invalid email address\","
                + "\"phoneNumber\":\"Invalid mobile number\",\"password\":\"Password must contain at least 8 characters\"}"),
                json.readTree(invalid.body()).get("errors"));
        for (String body : new String[]{"", "{", "{\"role\":\"ADMIN\"}", "{\"email\":1,\"email\":2}"}) {
            var response = send(body, "application/json");
            assertEquals(400, response.statusCode(), response.body());
            assertTrue(json.readTree(response.body()).get("errors").has("request"));
        }
        assertError(send("{}", "text/plain"), 415, "Unsupported media type");

        String competingEmail = email();
        assertRace(registration(competingEmail, phone()), registration(competingEmail, phone()), EMAIL_CONFLICT);
        assertEquals(1, jdbc.queryForObject("SELECT count(*) FROM users WHERE email = ?", Integer.class, competingEmail));
        String competingPhone = phone();
        assertRace(registration(email(), competingPhone), registration(email(), competingPhone), PHONE_CONFLICT);
        assertEquals(1, jdbc.queryForObject("SELECT count(*) FROM users WHERE phone_number = ?", Integer.class, competingPhone));

        String failingPayload = registration(email(), phone()).replace(PASSWORD, "TestHashFailure@123");
        doThrow(new IllegalStateException("private failure detail")).when(encoder).encode("TestHashFailure@123");
        assertError(send(failingPayload, "application/json"), 500, "An unexpected error occurred");

        for (int attempts = 17; attempts < 20; attempts++) {
            assertError(send(registration(email, phone), "application/json"), 409, EMAIL_CONFLICT);
        }
        String rejectedEmail = email();
        clearInvocations(encoder, users);
        var blocked = client.send(post(registration(rejectedEmail, phone()), "application/json", "203.0.113.2"),
                HttpResponse.BodyHandlers.ofString());
        assertError(blocked, 429, "Too many registration attempts. Please try again later.");
        long retry = Long.parseLong(blocked.headers().firstValue("Retry-After").orElseThrow());
        assertTrue(retry > 0 && retry <= 900);
        verifyNoInteractions(encoder, users);
        assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM users WHERE email = ?", Integer.class, rejectedEmail));

        HttpRequest health = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/actuator/health")).build();
        assertEquals(200, client.send(health, HttpResponse.BodyHandlers.discarding()).statusCode());
    }

    private void assertRace(String first, String second, String message) {
        var left = client.sendAsync(post(first, "application/json", "203.0.113.3"), HttpResponse.BodyHandlers.ofString());
        var right = client.sendAsync(post(second, "application/json", "203.0.113.4"), HttpResponse.BodyHandlers.ofString());
        CompletableFuture.allOf(left, right).join();
        var a = left.join();
        var b = right.join();
        assertEquals(201, (a.statusCode() == 409 ? b : a).statusCode(), a.body() + "\n" + b.body());
        assertError(a.statusCode() == 409 ? a : b, 409, message);
    }

    private void assertError(HttpResponse<String> response, int status, String message) {
        assertEquals(status, response.statusCode(), response.body());
        assertEquals(json.readTree(json.writeValueAsString(Map.of("success", false, "message", message))),
                json.readTree(response.body()));
    }

    private HttpResponse<String> send(String body, String type) throws Exception {
        return client.send(post(body, type, "203.0.113.1"), HttpResponse.BodyHandlers.ofString());
    }

    private HttpRequest post(String body, String type, String forwarded) {
        return HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/auth/register"))
                .header("Content-Type", type).header("X-Forwarded-For", forwarded)
                .POST(HttpRequest.BodyPublishers.ofString(body)).build();
    }

    private String registration(String email, String phone) {
        return json.writeValueAsString(Map.of("fullName", " Citizen Test ", "email", email,
                "phoneNumber", phone, "password", PASSWORD));
    }

    private String email() { return UUID.randomUUID() + "@example.com"; }
    private String phone() { return Long.toString(ThreadLocalRandom.current().nextLong(6000000000L, 10000000000L)); }
}
