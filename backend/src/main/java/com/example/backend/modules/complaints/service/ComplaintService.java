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

import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class ComplaintService {
    private final ComplaintRepository complaints;
    private final ComplaintReferences references;
    private final ComplaintImageStorage storage;

    public ComplaintService(ComplaintRepository complaints, ComplaintReferences references, ComplaintImageStorage storage) {
        this.complaints = complaints;
        this.references = references;
        this.storage = storage;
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
        for (int attempt = 0; attempt < 4; attempt++) {
            var inserted = complaints.insert(owner, key, references.next(), input);
            if (inserted.isPresent()) {
                var complaint = inserted.get();
                for (int index = 0; index < images.size(); index++) writeImage(complaint.id(), index, images.get(index));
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
        if (!existing.submission().equals(input) || !complaints.imageDigests(existing.id()).equals(digests)) {
            throw new ComplaintFailure(ComplaintFailure.Kind.CONFLICT, Map.of());
        }
        return existing;
    }
}
