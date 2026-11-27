package com.example.backend.modules.identity;

import com.example.backend.modules.identity.dto.LoginInput;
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
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=${CIVICLENS_TEST_DB_URL}",
        "spring.datasource.username=${CIVICLENS_TEST_DB_USERNAME}",
        "spring.datasource.password=${CIVICLENS_TEST_DB_PASSWORD:}",
        "spring.jpa.show-sql=false"
})
@EnabledIfEnvironmentVariable(named = "CIVICLENS_TEST_DB_URL", matches = "jdbc:postgresql:.*")
class CitizenAuthenticationHttpTests {
    private static final String PASSWORD = "FixtureLogin@123";
    private static final String INVALID = "Invalid email or password";
    private final AtomicReference<Instant> time = new AtomicReference<>(Instant.parse("2026-11-27T06:00:00Z"));
    private final HttpClient client = HttpClient.newHttpClient();
    private final JsonMapper json = new JsonMapper();

    @LocalServerPort private int port;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private CitizenTokens tokens;
    @MockitoBean(name = "citizenAuthenticationClock") private Clock clock;
    @MockitoSpyBean private PasswordEncoder encoder;
    @MockitoSpyBean private UserRepository users;
    @MockitoSpyBean private LoginInput input;

    @Test
    void verifiesBearerContractsRolesRateLimitAndRegistrationIsolation() throws Exception {
        when(clock.instant()).thenAnswer(invocation -> time.get());
        String citizenEmail = seed("CITIZEN");
        String adminEmail = seed("ADMIN");
        var signedIn = send(login(citizenEmail.toUpperCase(java.util.Locale.ROOT), PASSWORD));
        assertEquals(200, signedIn.statusCode());
        JsonNode login = json.readTree(signedIn.body());
        assertEquals("Login successful", login.get("message").asString());
        assertTrue(login.get("success").asBoolean());
        var data = login.get("data");
        assertEquals(7, data.size());
        assertEquals(citizenEmail, data.get("email").asString());
        assertEquals("Fixture Citizen", data.get("fullName").asString());
        assertEquals("CITIZEN", data.get("role").asString());
        assertEquals("Bearer", data.get("tokenType").asString());
        assertEquals(1800, data.get("expiresIn").asInt());
        String token = data.get("accessToken").asString();
        assertEquals(data.get("id").asLong(), tokens.verify(token).orElseThrow().userId());

        var current = send(me(token));
        assertEquals(200, current.statusCode());
        JsonNode currentJson = json.readTree(current.body());
        assertTrue(currentJson.get("success").asBoolean());
        assertEquals("Authenticated user retrieved successfully", currentJson.get("message").asString());
        var citizen = currentJson.get("data");
        assertEquals(4, citizen.size());
        assertEquals(data.get("id").asLong(), citizen.get("id").asLong());
        assertEquals(citizenEmail, citizen.get("email").asString());
        error(send(me(null)), 401, "Authentication required");
        error(send(HttpRequest.newBuilder(uri("/api/v1/auth/me")).header("Cookie", "access_token=" + token).GET().build()),
                401, "Authentication required");
        assertEquals(401, send(HttpRequest.newBuilder(uri("/api/v1/auth/me"))
                .method("HEAD", HttpRequest.BodyPublishers.noBody()).build()).statusCode());
        int signature = token.lastIndexOf('.') + 1;
        String tampered = token.substring(0, signature) + (token.charAt(signature) == 'A' ? 'B' : 'A')
                + token.substring(signature + 1);
        error(send(me(tampered)), 401, "Authentication required");
        jdbc.update("UPDATE users SET role='ADMIN' WHERE email=?", citizenEmail);
        error(send(me(token)), 403, "Access denied");
        var adminUser = users.findByEmail(adminEmail).orElseThrow();
        error(send(me(tokens.issue(adminUser))), 403, "Access denied");
        jdbc.update("UPDATE users SET role='CITIZEN' WHERE email=?", citizenEmail);

        clearInvocations(encoder);
        for (String email : List.of(citizenEmail, email(), adminEmail)) {
            error(send(login(email, " x ")), 401, INVALID);
        }
        verify(encoder, times(3)).matches(eq(" x "), anyString());
        assertEquals(400, send(post("/api/v1/auth/login", "{}", "application/json")).statusCode());
        clearInvocations(encoder, users, input);
        var blocked = send(HttpRequest.newBuilder(uri("/api/v1/auth/login"))
                .header("Content-Type", "application/json").header("X-Forwarded-For", "203.0.113.7")
                .POST(HttpRequest.BodyPublishers.ofString("{}")).build());
        error(blocked, 429, "Too many login attempts. Please try again later.");
        assertEquals("900", blocked.headers().firstValue("Retry-After").orElseThrow());
        verifyNoInteractions(encoder, users, input);

        var registration = post("/api/v1/auth/register", json.writeValueAsString(Map.of(
                "email", email(), "fullName", "Fixture Registration", "phoneNumber", phone(), "password", PASSWORD)),
                "application/json");
        assertEquals(201, client.send(registration, HttpResponse.BodyHandlers.ofString()).statusCode());
        time.updateAndGet(value -> value.plusSeconds(1800));
        error(send(me(token)), 401, "Authentication required");
        var invalid = send(post("/api/v1/auth/login", "{\"email\":\"bad\"}", "application/json"));
        assertEquals(400, invalid.statusCode());
        assertEquals(json.readTree("{\"email\":\"Invalid email address\",\"password\":\"Password is required\"}"),
                json.readTree(invalid.body()).get("errors"));
        for (String malformed : List.of("{", "{\"email\":1,\"email\":2}", "{\"role\":\"ADMIN\"}")) {
            var badRequest = send(post("/api/v1/auth/login", malformed, "application/json"));
            assertEquals(400, badRequest.statusCode());
            assertTrue(json.readTree(badRequest.body()).get("errors").has("request"));
        }
        error(send(post("/api/v1/auth/login", "{}", "text/plain")), 415, "Unsupported media type");

        time.updateAndGet(value -> value.plusSeconds(901));
        String failingEmail = email();
        doThrow(new IllegalStateException("internal login fixture detail")).when(users).findByEmail(failingEmail);
        error(send(login(failingEmail, PASSWORD)), 500, "An unexpected error occurred");
        assertEquals(200, send(login(citizenEmail, PASSWORD)).statusCode());
        var fresh = tokens.issue(users.findByEmail(citizenEmail).orElseThrow());
        long citizenId = data.get("id").asLong();
        doThrow(new IllegalStateException("internal verification fixture detail")).when(users).findById(citizenId);
        error(send(me(fresh)), 500, "An unexpected error occurred");
        doReturn(java.util.Optional.empty()).when(users).findById(citizenId);
        error(send(me(fresh)), 401, "Authentication required");

        time.updateAndGet(value -> value.plusSeconds(901));
        var concurrent = IntStream.range(0, 9)
                .mapToObj(i -> client.sendAsync(post("/api/v1/auth/login", "{}", "application/json"),
                        HttpResponse.BodyHandlers.ofString())).toList();
        var responses = concurrent.stream().map(java.util.concurrent.CompletableFuture::join).toList();
        assertEquals(5, responses.stream().filter(response -> response.statusCode() == 400).count());
        assertEquals(4, responses.stream().filter(response -> response.statusCode() == 429).count());
    }

    private String seed(String role) {
        String email = email();
        jdbc.update("INSERT INTO users(full_name,email,phone_number,password_hash,role) VALUES (?,?,?,?,?)",
                "Fixture Citizen", email, phone(), encoder.encode(PASSWORD), role);
        return email;
    }

    private HttpRequest login(String email, String password) {
        return post("/api/v1/auth/login", json.writeValueAsString(Map.of("email", email, "password", password)),
                "application/json");
    }

    private HttpRequest post(String path, String body, String contentType) {
        return HttpRequest.newBuilder(uri(path)).header("Content-Type", contentType)
                .POST(HttpRequest.BodyPublishers.ofString(body)).build();
    }

    private HttpRequest me(String token) {
        var request = HttpRequest.newBuilder(uri("/api/v1/auth/me"));
        if (token != null) request.header("Authorization", "Bearer " + token);
        return request.GET().build();
    }

    private HttpResponse<String> send(HttpRequest request) throws Exception {
        var response = client.send(request, HttpResponse.BodyHandlers.ofString());
        assertEquals("no-store", response.headers().firstValue("Cache-Control").orElseThrow());
        assertTrue(response.headers().allValues("Set-Cookie").isEmpty());
        return response;
    }

    private void error(HttpResponse<String> response, int status, String message) {
        assertEquals(status, response.statusCode());
        assertEquals(json.readTree(json.writeValueAsString(Map.of("success", false, "message", message))),
                json.readTree(response.body()));
    }

    private URI uri(String path) { return URI.create("http://127.0.0.1:" + port + path); }
    private String email() { return UUID.randomUUID() + "@example.com"; }
    private String phone() { return Long.toString(ThreadLocalRandom.current().nextLong(6000000000L, 10000000000L)); }
}
