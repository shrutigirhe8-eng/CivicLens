package com.example.backend.modules.complaints.repository;

import com.example.backend.modules.complaints.dto.ComplaintInput;
import com.example.backend.modules.complaints.entity.Complaint;
import com.example.backend.modules.complaints.enums.ComplaintCategory;
import com.example.backend.modules.complaints.enums.ComplaintStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;
import java.time.Instant;
import java.time.ZoneOffset;

@Repository
public class ComplaintRepository {
    private static final RowMapper<Complaint> ROW = (row, index) -> new Complaint(
            row.getLong("id"), row.getString("reference_number"),
            new ComplaintInput(row.getString("title"), row.getString("description"),
                    ComplaintCategory.valueOf(row.getString("category")), row.getString("address"),
                    row.getString("city"), row.getString("pin_code"), row.getBigDecimal("latitude"),
                    row.getBigDecimal("longitude")),
            ComplaintStatus.valueOf(row.getString("status")),
            row.getObject("created_at", OffsetDateTime.class).toInstant());

    private final JdbcTemplate jdbc;

    public ComplaintRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Complaint> find(long owner, UUID key) {
        return jdbc.query("SELECT * FROM complaints WHERE citizen_id = ? AND submission_key = ?", ROW, owner, key)
                .stream().findFirst();
    }

    public java.util.List<String> imageDigests(long complaintId) {
        return jdbc.queryForList("""
                SELECT original_sha256 FROM complaint_images WHERE complaint_id = ? ORDER BY display_order
                """, String.class, complaintId);
    }

    public Optional<String> overrideReason(long complaintId) {
        return jdbc.query("SELECT distinct_issue_reason FROM complaint_duplicate_overrides WHERE complaint_id = ?",
                (row, index) -> row.getString(1), complaintId).stream().findFirst();
    }

    public boolean tryLockImage(UUID key) {
        return Boolean.TRUE.equals(jdbc.queryForObject("SELECT pg_try_advisory_xact_lock(?)",
                Boolean.class, key.getMostSignificantBits()));
    }

    public boolean hasImage(UUID key) {
        return Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM complaint_images WHERE storage_key = ?)", Boolean.class, key));
    }

    public void insertImage(long complaintId, int order, UUID key, String digest, String mediaType,
                            long size, int width, int height) {
        jdbc.update("""
                INSERT INTO complaint_images
                    (complaint_id, display_order, storage_key, original_sha256, media_type, byte_size, width, height)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, complaintId, order, key, digest, mediaType, size, width, height);
    }

    public Optional<Complaint> insert(long owner, UUID key, String reference, ComplaintInput input) {
        return jdbc.query("""
                INSERT INTO complaints
                    (citizen_id, submission_key, reference_number, title, description, category, address, city, pin_code,
                     latitude, longitude)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT DO NOTHING
                RETURNING *
                """, ROW, owner, key, reference, input.title(), input.description(), input.category().name(),
                input.address(), input.city(), input.pinCode(), input.latitude(), input.longitude()).stream().findFirst();
    }

    public boolean categoryLock(ComplaintInput input) {
        jdbc.query("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))", result -> null,
                input.category().name());
        return true;
    }

    public boolean hasNearbySubmitted(ComplaintInput input, double radiusMetres) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM complaints
                 WHERE status = 'SUBMITTED' AND category = ? AND latitude IS NOT NULL AND longitude IS NOT NULL
                   AND 6371000.0 * 2.0 * asin(sqrt(
                     power(sin(radians((CAST(latitude AS double precision) - CAST(? AS double precision)) / 2.0)), 2)
                     + cos(radians(CAST(? AS double precision)))
                     * cos(radians(CAST(latitude AS double precision)))
                     * power(sin(radians((CAST(longitude AS double precision) - CAST(? AS double precision)) / 2.0)), 2)
                   )) <= CAST(? AS double precision))
                """, Boolean.class, input.category().name(), input.latitude(), input.latitude(), input.longitude(), radiusMetres));
    }

    public Optional<Warning> findWarning(long citizen, UUID key, Instant now) {
        return jdbc.query("""
                SELECT id, original_payload_digest, original_image_digests, expires_at, consumed_at
                FROM complaint_duplicate_warnings
                WHERE citizen_id = ? AND submission_key = ? AND expires_at > ? AND consumed_at IS NULL
                """, (row, index) -> new Warning(row.getLong("id"), row.getString("original_payload_digest"),
                row.getString("original_image_digests"), row.getObject("expires_at", OffsetDateTime.class).toInstant()),
                citizen, key, timestamp(now)).stream().findFirst();
    }

    public void createWarning(long citizen, UUID key, String payloadDigest, String imageDigests, Instant expiresAt) {
        jdbc.update("""
                INSERT INTO complaint_duplicate_warnings
                    (citizen_id, submission_key, original_payload_digest, original_image_digests, expires_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT (citizen_id, submission_key) DO UPDATE SET
                    original_payload_digest = EXCLUDED.original_payload_digest,
                    original_image_digests = EXCLUDED.original_image_digests,
                    created_at = statement_timestamp(), expires_at = EXCLUDED.expires_at, consumed_at = NULL
                """, citizen, key, payloadDigest, imageDigests, timestamp(expiresAt));
    }

    public boolean consumeWarning(long citizen, UUID key, Instant now) {
        return jdbc.update("""
                UPDATE complaint_duplicate_warnings SET consumed_at = statement_timestamp()
                WHERE citizen_id = ? AND submission_key = ? AND consumed_at IS NULL AND expires_at > ?
                """, citizen, key, timestamp(now)) == 1;
    }

    public void insertOverride(long complaintId, String reason) {
        jdbc.update("INSERT INTO complaint_duplicate_overrides (complaint_id, acknowledged, distinct_issue_reason) VALUES (?, true, ?)",
                complaintId, reason);
    }

    public record Warning(long id, String payloadDigest, String imageDigests, Instant expiresAt) {}

    private static OffsetDateTime timestamp(Instant value) {
        return value.atOffset(ZoneOffset.UTC);
    }
}
