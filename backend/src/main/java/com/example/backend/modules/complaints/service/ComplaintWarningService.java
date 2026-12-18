package com.example.backend.modules.complaints.service;

import com.example.backend.modules.complaints.repository.ComplaintRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
public class ComplaintWarningService {
    private final ComplaintRepository repository;

    public ComplaintWarningService(ComplaintRepository repository) {
        this.repository = repository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void create(long citizen, UUID key, String payloadDigest, String imageDigests, Instant expiresAt) {
        repository.createWarning(citizen, key, payloadDigest, imageDigests, expiresAt);
    }
}
