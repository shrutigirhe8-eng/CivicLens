package com.example.backend.modules.complaints;

import com.example.backend.modules.complaints.dto.ComplaintInput;
import com.example.backend.modules.complaints.exception.ComplaintFailure;
import com.example.backend.modules.complaints.service.ComplaintReferences;
import com.example.backend.modules.complaints.service.ComplaintImageReconciliation;
import com.example.backend.modules.complaints.service.ComplaintImageStorage;
import com.example.backend.modules.complaints.repository.ComplaintRepository;
import com.example.backend.modules.identity.repository.UserRepository;
import com.example.backend.modules.identity.service.CitizenTokens;
import org.junit.jupiter.api.Test;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.json.JsonMapper;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.awt.image.BufferedImage;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.time.Instant;
import java.time.Duration;
import java.util.concurrent.CompletableFuture;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import javax.imageio.ImageIO;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=${CIVICLENS_TEST_DB_URL}",
        "spring.datasource.username=${CIVICLENS_TEST_DB_USERNAME}",
        "spring.datasource.password=${CIVICLENS_TEST_DB_PASSWORD:}",
        "CIVICLENS_GEOAPIFY_API_KEY="
})
@EnabledIfEnvironmentVariable(named = "CIVICLENS_TEST_DB_URL", matches = "jdbc:postgresql:.*")
class ComplaintHttpTests {
    private static final String VALID = """
            {"title":"Broken streetlight","description":"The public light has stopped working.",
             "category":"STREET_LIGHTS","address":"123 Example Road","city":"Pune","pinCode":"411001"}
            """;
    @LocalServerPort private int port;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private CitizenTokens tokens;
    @Autowired private UserRepository users;
    @Autowired private ComplaintRepository complaints;
    @MockitoSpyBean private ComplaintImageStorage storage;
    @Autowired private ComplaintImageReconciliation reconciliation;
    @Autowired private PlatformTransactionManager transactionManager;
    @MockitoSpyBean private ComplaintReferences references;
    private final HttpClient client = HttpClient.newHttpClient();
    private final JsonMapper json = new JsonMapper();
    private static Path privateRoot;

    @DynamicPropertySource
    static void imageRoot(DynamicPropertyRegistry registry) throws Exception {
        var configured = System.getenv("CIVICLENS_TEST_STORAGE_ROOT");
        privateRoot = configured == null || configured.isBlank()
                ? Files.createTempDirectory("civiclens-complaint-http-")
                : Files.createDirectories(Path.of(configured).toAbsolutePath().normalize());
        registry.add("civiclens.complaints.storage-root", privateRoot::toString);
    }

    @Test
    void upgradesV2WithAnExistingComplaint() {
        String schema = "complaint_upgrade_" + UUID.randomUUID().toString().replace("-", "");
        var migration = Flyway.configure().dataSource(jdbc.getDataSource()).schemas(schema).defaultSchema(schema);
        migration.target("3").load().migrate();
        jdbc.update("INSERT INTO " + schema + ".users (full_name,email,phone_number,password_hash,role) "
                + "VALUES ('Fixture Citizen','fixture@example.com','9876543210','fixture','CITIZEN')");
        UUID key = UUID.randomUUID();
        jdbc.update("INSERT INTO " + schema + ".complaints (citizen_id,submission_key,reference_number,title,"
                + "description,category,address,city,pin_code) VALUES (1,?,'CL-23456789ABCD','Fixture issue',"
                + "'A legacy complaint fixture','STREET_LIGHTS','123 Example Road','Nagpur','440001')", key);
        jdbc.update("INSERT INTO " + schema + ".complaint_images (complaint_id,display_order,storage_key,"
                + "original_sha256,media_type,byte_size,width,height) VALUES (1,0,?,?,'image/png',32,2,2)",
                UUID.fromString("99e88211-b3d1-4a1c-a317-207446b352aa"), "a".repeat(64));
        Flyway.configure().dataSource(jdbc.getDataSource()).schemas(schema).defaultSchema(schema).load().migrate();
        var legacy = jdbc.queryForMap("SELECT * FROM " + schema + ".complaints WHERE submission_key = ?", key);
        assertEquals("CL-23456789ABCD", legacy.get("reference_number"));
        assertEquals(1L, legacy.get("citizen_id"));
        assertNull(legacy.get("latitude"));
        assertNull(legacy.get("longitude"));
        assertEquals("99e88211-b3d1-4a1c-a317-207446b352aa", jdbc.queryForObject("SELECT storage_key::text FROM "
                + schema + ".complaint_images WHERE complaint_id = 1 AND display_order = 0", String.class));
        assertThrows(DataIntegrityViolationException.class,
                () -> jdbc.update("UPDATE " + schema + ".complaints SET latitude = 12 WHERE submission_key = ?", key));
    }

    @Test
    void validatesLookupAfterAuthorizationAndReportsMissingBackendConfiguration() throws Exception {
        var location = "{\"latitude\":21.1458004,\"longitude\":79.0882}";
        assertEquals(401, lookup(null, "{").statusCode());
        assertEquals(403, lookup(seed("ADMIN").token(), location).statusCode());
        String token = seed("CITIZEN").token();
        assertEquals(400, lookup(token, location.replace("79.0882", "181")).statusCode());
        assertEquals(400, lookup(token, location.replace("79.0882", "79,\"latitude\":12")).statusCode());
        var response = lookup(token, location);
        assertEquals(503, response.statusCode());
        assertEquals("CIVICLENS_GEOAPIFY_API_KEY must be configured on the backend",
                json.readTree(response.body()).path("message").asText());
    }

    private HttpResponse<String> lookup(String token, String jsonBody) throws IOException, InterruptedException {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/complaints/address-lookup"))
                .header("Content-Type", "application/json");
        if (token != null) request.header("Authorization", "Bearer " + token);
        return client.send(request.POST(HttpRequest.BodyPublishers.ofString(jsonBody)).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void failedSecondFileWriteRollsBackFirstFileAndComplaint() throws Exception {
        var owner = seed("CITIZEN");
        var key = UUID.randomUUID();
        var firstFile = new java.util.concurrent.atomic.AtomicReference<UUID>();
        doAnswer(call -> {
            UUID candidate = call.getArgument(0);
            if (!firstFile.compareAndSet(null, candidate)) throw new IOException("Synthetic write failure");
            return call.callRealMethod();
        }).when(storage).write(any(UUID.class), any(byte[].class));
        assertEquals(500, sendMultipart(owner.token(), key, multipart(enriched(), photo(), photo())).statusCode());
        assertTrue(complaints.find(owner.id(), key).isEmpty());
        assertNotNull(firstFile.get());
        assertFalse(Files.exists(privateRoot.resolve(firstFile.get().toString())));
    }

    @Test
    void acceptsOrderedEvidenceAndLocationWithConcurrentReplay() throws Exception {
        var owner = seed("CITIZEN");
        var key = UUID.randomUUID();
        var png = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(32, 20, BufferedImage.TYPE_INT_RGB), "png", png);
        var secondPhoto = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(30, 20, BufferedImage.TYPE_INT_RGB), "png", secondPhoto);
        var valid = VALID.stripTrailing();
        var payload = valid.substring(0, valid.length() - 1) + ",\"latitude\":21.1458004,\"longitude\":79.0882}";
        byte[] multipart = multipart(payload, png.toByteArray(), secondPhoto.toByteArray());
        assertEquals(401, sendMultipart(null, key, multipart).statusCode());
        assertEquals(403, sendMultipart(seed("ADMIN").token(), key, multipart).statusCode());
        var first = client.sendAsync(multipartRequest(owner.token(), key, multipart), HttpResponse.BodyHandlers.ofString());
        var retry = client.sendAsync(multipartRequest(owner.token(), key, multipart), HttpResponse.BodyHandlers.ofString());
        assertEquals(201, first.get().statusCode(), first.get().body());
        assertEquals(201, retry.get().statusCode(), retry.get().body());
        assertEquals(first.get().body(), retry.get().body());
        long id = json.readTree(first.get().body()).get("data").get("id").asLong();
        assertEquals(2, jdbc.queryForObject("SELECT count(*) FROM complaint_images WHERE complaint_id = ?",
                Integer.class, id));
        var committedKey = jdbc.queryForObject("SELECT storage_key FROM complaint_images WHERE complaint_id = ? AND display_order = 0",
                UUID.class, id);
        makeOld(committedKey);
        reconciliation.reconcile();
        assertTrue(Files.exists(privateRoot.resolve(committedKey.toString())));
        assertEquals("21.145800", jdbc.queryForObject("SELECT latitude::text FROM complaints WHERE id = ?",
                String.class, id));
        assertEquals(409, sendMultipart(owner.token(), key, multipart(payload.replace("79.0882", "80"),
                png.toByteArray(), secondPhoto.toByteArray())).statusCode());
        assertEquals(409, sendMultipart(owner.token(), key, multipart(payload,
                secondPhoto.toByteArray(), png.toByteArray())).statusCode());
        assertEquals(400, sendMultipart(owner.token(), UUID.randomUUID(), multipart(payload, new byte[] {1, 2, 3})).statusCode());
        var legacy = UUID.randomUUID();
        assertEquals(400, send(owner.token(), legacy, VALID, false, "application/json").statusCode());
        assertEquals(409, send(owner.token(), key, VALID, false, "application/json").statusCode());
    }

    @Test
    void allowsOneCitizenToSubmitMultipleComplaintsWithDifferentKeys() throws Exception {
        var owner = seed("CITIZEN");
        var first = UUID.randomUUID();
        var second = UUID.randomUUID();
        assertEquals(201, sendMultipart(owner.token(), first, multipart(enriched(), photo())).statusCode());
        var secondPayload = enriched().replace("21.1458004", "21.1468004");
        assertEquals(201, sendMultipart(owner.token(), second, multipart(secondPayload, photo())).statusCode());
        assertEquals(2, jdbc.queryForObject("SELECT count(*) FROM complaints WHERE citizen_id = ?", Integer.class, owner.id()));
    }

    @Test
    void appliesCategoryAndDistanceDuplicateRules() throws Exception {
        var firstCitizen = seed("CITIZEN");
        var secondCitizen = seed("CITIZEN");
        var location = enriched();
        assertEquals(201, sendMultipart(firstCitizen.token(), UUID.randomUUID(), multipart(location, photo())).statusCode());

        // Same category and coordinates is a geographical duplicate, regardless of citizen.
        var duplicate = sendMultipart(secondCitizen.token(), UUID.randomUUID(), multipart(location, photo()));
        assertEquals(409, duplicate.statusCode());
        assertEquals("GEOGRAPHICAL_DUPLICATE", json.readTree(duplicate.body()).path("code").asString());

        // A different category at the same coordinates is not an automatic duplicate.
        var differentCategory = location.replace("STREET_LIGHTS", "ROADS_AND_POTHOLES");
        assertEquals(201, sendMultipart(secondCitizen.token(), UUID.randomUUID(),
                multipart(differentCategory, photo())).statusCode());

        // About 111 metres away is outside the inclusive 25 metre radius.
        var distant = location.replace("21.1458", "21.1468");
        assertEquals(201, sendMultipart(secondCitizen.token(), UUID.randomUUID(), multipart(distant, photo())).statusCode());
    }

    @Test
    void boundsMultipartBeforeProcessingTheImage() throws Exception {
        var owner = seed("CITIZEN");
        var key = UUID.randomUUID();
        assertEquals(401, sendMultipart(null, key, new byte[] {1, 2, 3}).statusCode());
        var enriched = enriched();
        var jsonPart = enriched + " ".repeat(32 * 1024 - enriched.length());
        assertEquals(201, sendMultipart(owner.token(), key, multipart(jsonPart, photo())).statusCode());
        assertEquals(413, sendMultipart(owner.token(), UUID.randomUUID(), multipart(jsonPart + " ")).statusCode());
        var withEpilogue = java.util.Arrays.copyOf(multipart(enriched, photo()), 26 * 1024 * 1024);
        assertEquals(201, sendMultipart(owner.token(), UUID.randomUUID(), withEpilogue).statusCode());
        assertEquals(413, sendMultipart(owner.token(), UUID.randomUUID(),
                java.util.Arrays.copyOf(withEpilogue, withEpilogue.length + 1)).statusCode());
        byte[] empty = new byte[0];
        assertEquals(400, sendMultipart(owner.token(), UUID.randomUUID(),
                multipart(enriched, empty, empty, empty, empty, empty, empty)).statusCode());
        assertEquals(413, sendMultipart(owner.token(), UUID.randomUUID(),
                multipart(VALID, new byte[5 * 1024 * 1024 + 1])).statusCode());
        byte[] exactImageLimit = new byte[5 * 1024 * 1024];
        // These files reach content validation, so the size checks accepted the exact boundary.
        assertEquals(400, sendMultipart(owner.token(), UUID.randomUUID(),
                multipart(enriched, exactImageLimit, exactImageLimit, exactImageLimit, exactImageLimit, exactImageLimit)).statusCode());
        for (int count = 1; count <= 5; count++) {
            byte[][] images = new byte[count][];
            java.util.Arrays.fill(images, photo());
            assertEquals(201, sendMultipart(owner.token(), UUID.randomUUID(), multipart(enriched, images)).statusCode());
        }
        assertEquals(400, sendMultipart(owner.token(), UUID.randomUUID(), multipart(enriched)).statusCode());
        assertEquals(400, sendMultipart(owner.token(), UUID.randomUUID(), multipart(VALID, photo())).statusCode());
        byte[] unexpectedPart = new String(multipart(VALID), StandardCharsets.UTF_8)
                .replace("name=\"complaint\"", "name=\"other\"").getBytes(StandardCharsets.UTF_8);
        assertEquals(400, sendMultipart(owner.token(), UUID.randomUUID(), unexpectedPart).statusCode());
    }

    @Test
    void reconciliationRetainsRecentAndInFlightArtifacts() throws Exception {
        var abandoned = UUID.randomUUID();
        var recent = UUID.randomUUID();
        var inFlight = UUID.randomUUID();
        for (var key : new UUID[] { abandoned, recent, inFlight }) storage.write(key, new byte[] {1});
        makeOld(abandoned);
        makeOld(inFlight);
        new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
            assertTrue(complaints.tryLockImage(inFlight));
            CompletableFuture.runAsync(reconciliation::reconcile).join();
            assertTrue(Files.exists(privateRoot.resolve(inFlight.toString())));
        });
        assertFalse(Files.exists(privateRoot.resolve(abandoned.toString())));
        assertTrue(Files.exists(privateRoot.resolve(recent.toString())));
        reconciliation.reconcile();
        assertFalse(Files.exists(privateRoot.resolve(inFlight.toString())));
    }

    private void makeOld(UUID key) throws Exception {
        Files.setLastModifiedTime(privateRoot.resolve(key.toString()),
                FileTime.from(Instant.now().minus(Duration.ofHours(25))));
    }

    private byte[] multipart(String body, byte[]... images) throws Exception {
        var result = new ByteArrayOutputStream();
        result.write(("--fixture\r\nContent-Disposition: form-data; name=\"complaint\"; filename=\"complaint.json\"\r\n"
                + "Content-Type: application/json\r\n\r\n" + body + "\r\n").getBytes(StandardCharsets.UTF_8));
        for (byte[] image : images) {
            result.write(("--fixture\r\nContent-Disposition: form-data; name=\"images\"; filename=\"../photo.png\"\r\n"
                    + "Content-Type: image/png\r\n\r\n").getBytes(StandardCharsets.UTF_8));
            result.write(image);
            result.write("\r\n".getBytes(StandardCharsets.UTF_8));
        }
        result.write("--fixture--\r\n".getBytes(StandardCharsets.UTF_8));
        return result.toByteArray();
    }

    private HttpRequest multipartRequest(String token, UUID key, byte[] body) {
        var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/complaints"))
                .header("Content-Type", "multipart/form-data; boundary=fixture").header("Idempotency-Key", key.toString());
        if (token != null) builder.header("Authorization", "Bearer " + token);
        return builder.POST(HttpRequest.BodyPublishers.ofInputStream(() -> new ByteArrayInputStream(body))).build();
    }

    private HttpResponse<String> sendMultipart(String token, UUID key, byte[] body) throws Exception {
        return client.send(multipartRequest(token, key, body), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void preservesAuthorizationSizeValidationAndReplayContracts() throws Exception {
        var first = seed("CITIZEN");
        var second = seed("CITIZEN");
        var admin = seed("ADMIN");
        var key = UUID.randomUUID();
        String oversized = " ".repeat(32_769);
        assertEquals(401, send(null, key, oversized, true, "text/plain").statusCode());
        assertEquals(403, send(admin.token(), key, "{", false, "text/plain").statusCode());
        assertEquals(413, send(first.token(), key, oversized, false, "application/json").statusCode());
        var chunked = send(first.token(), key, oversized, true, "application/json");
        assertEquals(413, chunked.statusCode());
        assertEquals("Request body too large", json.readTree(chunked.body()).get("message").asString());
        assertEquals(415, send(first.token(), key, VALID, false, "text/plain").statusCode());
        assertEquals(400, send(first.token(), null, VALID, false, "application/json").statusCode());
        for (String invalid : new String[] { "{}", "[]", "{", VALID.replace("\"title\":", "\"id\":"),
                VALID.replace("\"title\":", "\"title\":\"extra\", \"title\":"),
                VALID.replace("\"411001\"", "411001"), VALID.replace("STREET_LIGHTS", "street_lights") }) {
            assertEquals(400, send(first.token(), key, invalid, false, "application/json").statusCode());
        }

        assertTrue(complaints.insert(first.id(), key, references.next(), parse(VALID)).isPresent());
        var a = client.sendAsync(request(first.token(), key, VALID, false, "application/json"), HttpResponse.BodyHandlers.ofString());
        var b = client.sendAsync(request(first.token(), key, VALID.replace("Broken streetlight", "  Broken streetlight "), false,
                "application/json"), HttpResponse.BodyHandlers.ofString());
        assertEquals(201, a.get().statusCode(), a.get().body());
        assertEquals(201, b.get().statusCode(), b.get().body());
        var result = json.readTree(a.get().body());
        assertEquals(result, json.readTree(b.get().body()));
        var data = result.get("data");
        assertEquals("SUBMITTED", data.get("status").asString());
        assertTrue(data.get("createdAt").asString().endsWith("Z"));
        assertTrue(data.get("referenceNumber").asString().matches("CL-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}"));
        assertFalse(data.has("citizenId"));
        assertEquals(1, jdbc.queryForObject("SELECT count(*) FROM complaints WHERE citizen_id = ? AND submission_key = ?",
                Integer.class, first.id(), key));
        assertEquals(Boolean.TRUE, jdbc.queryForObject("SELECT created_at = updated_at FROM complaints WHERE id = ?",
                Boolean.class, data.get("id").asLong()));
        assertEquals(409, send(first.token(), key, VALID.replace("Pune", "Mumbai"), false, "application/json").statusCode());
        var noReplay = send(second.token(), key, VALID, false, "application/json");
        assertEquals(400, noReplay.statusCode());
        assertEquals("Photos and confirmed issue coordinates are required for new complaints",
                json.readTree(noReplay.body()).path("errors").path("request").asString());

        var exact = VALID + " ".repeat(32_768 - VALID.length());
        assertEquals(201, send(first.token(), key, exact, true, "application/json").statusCode());
        assertThrows(DataIntegrityViolationException.class,
                () -> jdbc.update("DELETE FROM users WHERE id = ?", first.id()));
        assertThrows(DataIntegrityViolationException.class,
                () -> jdbc.update("UPDATE complaints SET citizen_id = -1 WHERE id = ?", data.get("id").asLong()));
    }

    @Test
    void retriesOnlyBoundedReferenceCollisionsAndLeavesFailedKeyReusable() throws Exception {
        var owner = seed("CITIZEN");
        byte[] payload = multipart(enriched(), photo());
        var initial = sendMultipart(owner.token(), UUID.randomUUID(), payload);
        assertEquals(201, initial.statusCode());
        String existing = json.readTree(initial.body()).get("data").get("referenceNumber").asString();
        var key = UUID.randomUUID();
        doReturn(existing).when(references).next();
        assertEquals(500, sendMultipart(owner.token(), key, payload).statusCode());
        verify(references, times(5)).next();
        assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM complaints WHERE citizen_id = ? AND submission_key = ?",
                Integer.class, owner.id(), key));
        clearInvocations(references);
        doReturn(existing).doCallRealMethod().when(references).next();
        assertEquals(201, sendMultipart(owner.token(), key, payload).statusCode());
        verify(references, times(2)).next();
    }

    private static String enriched() {
        String raw = VALID.stripTrailing();
        return raw.substring(0, raw.length() - 1) + ",\"latitude\":21.1458,\"longitude\":79.0882}";
    }

    private static byte[] photo() throws IOException {
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB), "png", bytes);
        return bytes.toByteArray();
    }

    @Test
    void validatesUnicodeAndAllTextBoundaries() {
        var fields = new String[] { "title", "description", "address", "city" };
        var before = new String[] { "Broken streetlight", "The public light has stopped working.", "123 Example Road", "Pune" };
        var minimum = new int[] { 5, 20, 5, 2 };
        var maximum = new int[] { 150, 2000, 300, 100 };
        for (int i = 0; i < fields.length; i++) {
            String field = fields[i];
            String original = before[i];
            int min = minimum[i];
            int max = maximum[i];
            assertDoesNotThrow(() -> parse(VALID.replace(original, "x".repeat(min))));
            assertDoesNotThrow(() -> parse(VALID.replace(original, "x".repeat(max))));
            for (int length : new int[] { minimum[i] - 1, maximum[i] + 1 }) {
                assertTrue(assertThrows(ComplaintFailure.class,
                        () -> parse(VALID.replace(original, "x".repeat(length)))).errors().containsKey(field));
            }
        }
        assertEquals("😀😀😀😀😀", parse(VALID.replace("Broken streetlight", "\u00a0😀😀😀😀😀\u00a0")).title());
        assertEquals("123\nExample Road", parse(VALID.replace("123 Example Road", "123\\r\\nExample Road")).address());
        assertThrows(ComplaintFailure.class, () -> parse(VALID.replace("Pune", "Pu\\nne")));
        assertThrows(ComplaintFailure.class, () -> parse(VALID.replace("411001", "４１１００１")));
    }

    private ComplaintInput parse(String json) {
        return ComplaintInput.parse(json.getBytes(StandardCharsets.UTF_8));
    }

    private Seed seed(String role) {
        long id = jdbc.queryForObject("""
                INSERT INTO users(full_name,email,phone_number,password_hash,role)
                VALUES ('Fixture Citizen',?,?, 'unused', ?) RETURNING id
                """, Long.class, UUID.randomUUID() + "@example.com",
                Long.toString(ThreadLocalRandom.current().nextLong(6_000_000_000L, 10_000_000_000L)), role);
        return new Seed(id, tokens.issue(users.findById(id).orElseThrow()));
    }

    private HttpResponse<String> send(String token, UUID key, String body, boolean chunked, String contentType)
            throws Exception {
        return client.send(request(token, key, body, chunked, contentType), HttpResponse.BodyHandlers.ofString());
    }

    private HttpRequest request(String token, UUID key, String body, boolean chunked, String contentType) {
        var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/complaints"))
                .header("Content-Type", contentType);
        if (token != null) builder.header("Authorization", "Bearer " + token);
        if (key != null) builder.header("Idempotency-Key", key.toString());
        return builder.POST(chunked
                ? HttpRequest.BodyPublishers.ofInputStream(() -> new ByteArrayInputStream(body.getBytes(StandardCharsets.UTF_8)))
                : HttpRequest.BodyPublishers.ofString(body)).build();
    }

    private record Seed(long id, String token) {}
}
