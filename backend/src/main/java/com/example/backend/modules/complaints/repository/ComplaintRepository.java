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
}
