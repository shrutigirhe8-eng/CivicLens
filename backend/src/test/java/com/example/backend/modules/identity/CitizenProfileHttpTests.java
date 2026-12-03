package com.example.backend.modules.identity;

import com.example.backend.modules.identity.repository.UserRepository;
import com.example.backend.modules.identity.service.CitizenTokens;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.http.*;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=${CIVICLENS_TEST_DB_URL}",
        "spring.datasource.username=${CIVICLENS_TEST_DB_USERNAME}",
        "spring.datasource.password=${CIVICLENS_TEST_DB_PASSWORD:}",
        "spring.jpa.show-sql=false"
})
@EnabledIfEnvironmentVariable(named = "CIVICLENS_TEST_DB_URL", matches = "jdbc:postgresql:.*")
class CitizenProfileHttpTests {
    private static final String PATH = "/api/v1/citizens/me/profile";
    private static final String CONFLICT = "An account with this mobile number already exists";
    private final HttpClient client = HttpClient.newHttpClient();
    private final JsonMapper json = new JsonMapper();
    private final AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-11-27T07:00:00Z"));

    @LocalServerPort private int port;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private PasswordEncoder encoder;
    @Autowired private CitizenTokens tokens;
    @MockitoSpyBean private UserRepository users;
    @MockitoBean(name = "citizenAuthenticationClock") private Clock clock;

    @Test
    void enforcesProfileContractOwnershipAndConcurrency() throws Exception {
        when(clock.instant()).thenAnswer(call -> now.get());
        String phone1 = phone();
        String phone2 = phone();
        var first = seed(phone1, "CITIZEN");
        var second = seed(phone2, "CITIZEN");
        var admin = seed(phone(), "ADMIN");

        expectError(send(request("GET", null, null, null)), 401, "Authentication required");
        expectError(send(request("GET", "broken.token.value", null, null)), 401, "Authentication required");
        expectError(send(request("GET", admin.token(), null, null)), 403, "Access denied");
        expectError(send(request("PATCH", admin.token(), "{\"fullName\":\"Forbidden\"}", "application/json")), 403, "Access denied");

        var initial = profile(send(request("GET", first.token(), null, null)), "Citizen profile retrieved successfully");
        assertEquals(first.id(), initial.get("id").asLong());
        assertEquals(first.email(), initial.get("email").asString());
        assertEquals(phone1, initial.get("phoneNumber").asString());
        assertEquals("CITIZEN", initial.get("role").asString());
        assertTrue(initial.get("createdAt").asString().endsWith("Z"));
        Instant.parse(initial.get("createdAt").asString());
        var before = timestamps(first.id());
        assertEquals(initial, profile(patch(first, payload("fullName", "  Profile Citizen  ", "phoneNumber", phone1)),
                "Citizen profile updated successfully"));
        assertEquals(before, timestamps(first.id()));

        var renamed = profile(patch(first, payload("fullName", "  Changed Name  ")), "Citizen profile updated successfully");
        assertEquals("Changed Name", renamed.get("fullName").asString());
        assertEquals(phone1, renamed.get("phoneNumber").asString());
        assertEquals(before.get("created_at"), timestamps(first.id()).get("created_at"));
        assertNotEquals(before.get("updated_at"), timestamps(first.id()).get("updated_at"));

        String changedPhone = phone();
        var mobile = profile(patch(first, payload("phoneNumber", changedPhone)), "Citizen profile updated successfully");
        assertEquals("Changed Name", mobile.get("fullName").asString());
        assertEquals(changedPhone, mobile.get("phoneNumber").asString());
        var combined = profile(patch(first, payload("fullName", "Combined Name", "phoneNumber", changedPhone)),
                "Citizen profile updated successfully");
        var beforeFailures = timestamps(first.id());

        for (String invalid : List.of("{}", "[]", "{", "{\"id\":" + second.id() + "}", "{\"email\":\"other@example.com\"}",
                "{\"role\":\"ADMIN\"}", "{\"createdAt\":\"2026-11-27\"}",
                "{\"fullName\":\"Two Names\",\"fullName\":\"Another Name\"}")) {
            var response = patch(first, invalid);
            assertEquals(400, response.statusCode());
            assertEquals("Invalid profile update request", json.readTree(response.body()).get("errors").get("request").asString());
        }
        for (String invalid : List.of("{\"fullName\":null}", "{\"fullName\":5}", "{\"fullName\":\"x\"}",
                payload("fullName", "x".repeat(101)), "{\"phoneNumber\":\"5123456789\"}",
                "{\"phoneNumber\":\"+919876543210\"}")) {
            assertEquals(400, patch(first, invalid).statusCode());
        }
        assertEquals(200, patch(first, payload("fullName", "a".repeat(100))).statusCode());
        assertEquals(200, patch(first, payload("fullName", "Al")).statusCode());
        combined = profile(patch(first, payload("fullName", "Combined Name")), "Citizen profile updated successfully");
        assertNotEquals(beforeFailures.get("updated_at"), timestamps(first.id()).get("updated_at"));
        expectError(send(request("PATCH", first.token(), "{}", "text/plain")), 415, "Unsupported media type");
        expectError(patch(first, payload("fullName", "Must Roll Back", "phoneNumber", phone2)), 409, CONFLICT);
        assertEquals(combined, profile(send(request("GET", first.token(), null, null)), "Citizen profile retrieved successfully"));

        String contested = phone();
        var firstClaim = client.sendAsync(request("PATCH", first.token(),
                payload("fullName", "First Claim", "phoneNumber", contested), "application/json"), HttpResponse.BodyHandlers.ofString());
        var secondClaim = client.sendAsync(request("PATCH", second.token(),
                payload("fullName", "Second Claim", "phoneNumber", contested), "application/json"), HttpResponse.BodyHandlers.ofString());
        boolean firstWon = firstClaim.join().statusCode() == 200;
        assertEquals(200, (firstWon ? firstClaim : secondClaim).join().statusCode());
        expectError((firstWon ? secondClaim : firstClaim).join(), 409, CONFLICT);
        var loser = firstWon ? second : first;
        var loserData = profile(send(request("GET", loser.token(), null, null)), "Citizen profile retrieved successfully");
        assertEquals(firstWon ? "Profile Citizen" : "Combined Name", loserData.get("fullName").asString());
        assertEquals(firstWon ? phone2 : changedPhone, loserData.get("phoneNumber").asString());

        String distinctPhone = phone();
        var editName = client.sendAsync(request("PATCH", first.token(), payload("fullName", "Same Account"), "application/json"),
                HttpResponse.BodyHandlers.ofString());
        var editPhone = client.sendAsync(request("PATCH", first.token(), payload("phoneNumber", distinctPhone), "application/json"),
                HttpResponse.BodyHandlers.ofString());
        assertEquals(200, editName.join().statusCode());
        assertEquals(200, editPhone.join().statusCode());
        var both = profile(send(request("GET", first.token(), null, null)), "Citizen profile retrieved successfully");
        assertEquals("Same Account", both.get("fullName").asString());
        assertEquals(distinctPhone, both.get("phoneNumber").asString());
        assertEquals(200, patch(first, payload("fullName", "Latest Commit")).statusCode());
        assertEquals("Latest Commit", profile(send(request("GET", first.token(), null, null)),
                "Citizen profile retrieved successfully").get("fullName").asString());

        doThrow(new IllegalStateException("internal profile fixture detail")).when(users).findLockedById(first.id());
        expectError(patch(first, payload("fullName", "Safe Failure")), 500, "An unexpected error occurred");
        now.updateAndGet(time -> time.plusSeconds(CitizenTokens.LIFETIME_SECONDS));
        expectError(send(request("GET", first.token(), null, null)), 401, "Authentication required");
    }

    private Citizen seed(String phone, String role) {
        String email = UUID.randomUUID() + "@example.com";
        jdbc.update("INSERT INTO users(full_name,email,phone_number,password_hash,role) VALUES (?,?,?,?,?)",
                "Profile Citizen", email, phone, encoder.encode("ProfileFixture@123"), role);
        var user = users.findByEmail(email).orElseThrow();
        return new Citizen(user.getId(), email, tokens.issue(user));
    }

    private Map<String, Object> timestamps(long id) {
        return jdbc.queryForMap("SELECT created_at, updated_at FROM users WHERE id=?", id);
    }

    private JsonNode profile(HttpResponse<String> response, String message) {
        assertEquals(200, response.statusCode());
        var body = json.readTree(response.body());
        assertTrue(body.get("success").asBoolean());
        assertEquals(message, body.get("message").asString());
        var data = body.get("data");
        assertEquals(6, data.size());
        assertFalse(data.has("passwordHash"));
        return data;
    }

    private void expectError(HttpResponse<String> response, int status, String message) {
        assertEquals(status, response.statusCode());
        assertEquals(json.readTree(json.writeValueAsString(Map.of("success", false, "message", message))),
                json.readTree(response.body()));
    }

    private HttpResponse<String> patch(Citizen citizen, String body) throws Exception {
        return send(request("PATCH", citizen.token(), body, "application/json"));
    }

    private HttpResponse<String> send(HttpRequest request) throws Exception {
        var response = client.send(request, HttpResponse.BodyHandlers.ofString());
        assertEquals("no-store", response.headers().firstValue("Cache-Control").orElseThrow());
        assertTrue(response.headers().allValues("Set-Cookie").isEmpty());
        return response;
    }

    private HttpRequest request(String method, String token, String body, String type) {
        var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + PATH));
        if (token != null) builder.header("Authorization", "Bearer " + token);
        if (type != null) builder.header("Content-Type", type);
        return builder.method(method, body == null ? HttpRequest.BodyPublishers.noBody() :
                HttpRequest.BodyPublishers.ofString(body)).build();
    }

    private String payload(String field, String value) {
        return json.writeValueAsString(Map.of(field, value));
    }

    private String payload(String key1, String value1, String key2, String value2) {
        return json.writeValueAsString(Map.of(key1, value1, key2, value2));
    }

    private String phone() { return Long.toString(ThreadLocalRandom.current().nextLong(6000000000L, 10000000000L)); }
    private record Citizen(long id, String email, String token) {}
}
