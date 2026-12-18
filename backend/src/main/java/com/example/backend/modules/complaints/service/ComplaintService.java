package com.example.backend.modules.complaints.service;

import com.example.backend.modules.complaints.dto.ComplaintInput;
import com.example.backend.modules.complaints.entity.Complaint;
import com.example.backend.modules.complaints.exception.ComplaintFailure;
import com.example.backend.modules.complaints.repository.ComplaintRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.annotation.Autowired;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class ComplaintService {
    private final ComplaintRepository complaints;
    private final ComplaintReferences references;
    private final ComplaintImageStorage storage;
    private final ComplaintWarningService warningService;
    private final double duplicateRadius;
    private final Duration warningLifetime;

    @Autowired
    public ComplaintService(ComplaintRepository complaints, ComplaintReferences references, ComplaintImageStorage storage,
                            ComplaintWarningService warningService,
                            @Value("${civiclens.complaints.duplicate-radius-metres:25}") double duplicateRadius,
                            @Value("${civiclens.complaints.duplicate-warning-minutes:15}") long warningMinutes) {
        this.complaints = complaints;
        this.references = references;
        this.storage = storage;
        this.warningService = warningService;
        if (!Double.isFinite(duplicateRadius) || duplicateRadius <= 0 || duplicateRadius > 1000) {
            throw new IllegalArgumentException("civiclens.complaints.duplicate-radius-metres must be finite and in (0,1000]");
        }
        if (warningMinutes <= 0) throw new IllegalArgumentException("civiclens.complaints.duplicate-warning-minutes must be positive");
        this.duplicateRadius = duplicateRadius;
        this.warningLifetime = Duration.ofMinutes(warningMinutes);
    }

    public ComplaintService(ComplaintRepository complaints, ComplaintReferences references, ComplaintImageStorage storage) {
        this(complaints, references, storage, new ComplaintWarningService(complaints), 25, 15);
    }

    @Transactional(readOnly = true)
    public Complaint replayHistorical(long owner, UUID key, ComplaintInput input) {
        var existing = complaints.find(owner, key).orElseThrow(() -> ComplaintFailure.validation(Map.of(
                "request", "Photos and confirmed issue coordinates are required for new complaints")));
        return replay(existing, input, List.of());
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Complaint submit(long owner, UUID key, ComplaintInput input, List<ComplaintImageProcessor.Image> images) {
        if (images.isEmpty() || images.size() > 5) {
            throw ComplaintFailure.validation(Map.of("images", "Choose 1 to 5 photos"));
        }
        if (input.latitude() == null || input.longitude() == null) {
            throw ComplaintFailure.validation(Map.of("latitude", "Confirm the issue location"));
        }
        var digests = images.stream().map(ComplaintImageProcessor.Image::digest).toList();
        var existing = complaints.find(owner, key);
        if (existing.isPresent()) return replay(existing.get(), input, digests);
        String payloadDigest = digest(input);
        String imageDigests = String.join(",", digests);
        Instant now = Instant.now();
        complaints.categoryLock(input);
        var warning = complaints.findWarning(owner, key, now);
        if (warning.isPresent() && !input.duplicateOverrideAcknowledged()
                && (!warning.get().payloadDigest().equals(payloadDigest)
                    || !warning.get().imageDigests().equals(imageDigests))) {
            // A warning reserves the key for the original logical submission.
            // Changing coordinates, fields or evidence requires a fresh key.
            throw new ComplaintFailure(ComplaintFailure.Kind.CONFLICT, Map.of());
        }
        if (input.duplicateOverrideAcknowledged()) {
            if (warning.isEmpty() || !warning.get().payloadDigest().equals(payloadDigest)
                    || !warning.get().imageDigests().equals(imageDigests)) {
                if (complaints.hasNearbySubmitted(input, duplicateRadius)) {
                    throw new ComplaintFailure(ComplaintFailure.Kind.GEOGRAPHICAL_DUPLICATE, Map.of());
                }
                throw ComplaintFailure.validation(Map.of("duplicateOverrideAcknowledged", "No matching duplicate warning exists"));
            }
        } else if (complaints.hasNearbySubmitted(input, duplicateRadius)) {
            warningService.create(owner, key, payloadDigest, imageDigests, now.plus(warningLifetime));
            throw new ComplaintFailure(ComplaintFailure.Kind.GEOGRAPHICAL_DUPLICATE, Map.of());
        }
        for (int attempt = 0; attempt < 4; attempt++) {
            var inserted = complaints.insert(owner, key, references.next(), input);
            if (inserted.isPresent()) {
                var complaint = inserted.get();
                for (int index = 0; index < images.size(); index++) writeImage(complaint.id(), index, images.get(index));
                if (input.duplicateOverrideAcknowledged()) {
                    if (!complaints.consumeWarning(owner, key, now)) {
                        throw new ComplaintFailure(ComplaintFailure.Kind.GEOGRAPHICAL_DUPLICATE, Map.of());
                    }
                    complaints.insertOverride(complaint.id(), input.distinctIssueReason());
                }
                return complaint;
            }

            // This statement sees the committed winner of a concurrent key conflict.
            existing = complaints.find(owner, key);
            if (existing.isPresent()) return replay(existing.get(), input, digests);
        }
        throw new IllegalStateException("Complaint reference allocation exhausted");
    }

    private void writeImage(long complaint, int index, ComplaintImageProcessor.Image image) {
        UUID key = UUID.randomUUID();
        if (!complaints.tryLockImage(key)) throw new IllegalStateException("Complaint image key unavailable");
        try {
            storage.write(key, image.bytes());
        } catch (IOException failure) {
            throw new UncheckedIOException(failure);
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status != STATUS_ROLLED_BACK) return;
                try {
                    storage.delete(key);
                } catch (IOException failure) {
                    // The reconciliation sweep handles failed deletions.
                }
            }
        });
        complaints.insertImage(complaint, index, key, image.digest(), image.mediaType(),
                image.bytes().length, image.width(), image.height());
    }

    private Complaint replay(Complaint existing, ComplaintInput input, List<String> digests) {
        var stored = existing.submission();
        boolean baseMatches = stored.title().equals(input.title()) && stored.description().equals(input.description())
                && stored.category() == input.category() && stored.address().equals(input.address())
                && stored.city().equals(input.city()) && stored.pinCode().equals(input.pinCode())
                && java.util.Objects.equals(stored.latitude(), input.latitude())
                && java.util.Objects.equals(stored.longitude(), input.longitude());
        var storedOverride = complaints.overrideReason(existing.id());
        boolean overrideMatches = input.duplicateOverrideAcknowledged()
                ? storedOverride.isPresent() && storedOverride.get().equals(input.distinctIssueReason())
                : storedOverride.isEmpty();
        if (!baseMatches || !overrideMatches || !complaints.imageDigests(existing.id()).equals(digests)) {
            throw new ComplaintFailure(ComplaintFailure.Kind.CONFLICT, Map.of());
        }
        return existing;
    }

    private String digest(ComplaintInput input) {
        var value = String.join("\u001f", input.title(), input.description(), input.category().name(),
                input.address(), input.city(), input.pinCode(), input.latitude().toPlainString(), input.longitude().toPlainString());
        try {
            var bytes = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            var result = new StringBuilder(64);
            for (byte b : bytes) result.append(String.format("%02x", b));
            return result.toString();
        } catch (java.security.NoSuchAlgorithmException impossible) {
            throw new IllegalStateException(impossible);
        }
    }
}
