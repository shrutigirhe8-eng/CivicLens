package com.example.backend.modules.complaints.service;

import com.example.backend.modules.complaints.repository.ComplaintRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;

@Component
@EnableScheduling
public class ComplaintImageReconciliation {
    private static final Logger LOG = LoggerFactory.getLogger(ComplaintImageReconciliation.class);
    private final ComplaintRepository complaints;
    private final ComplaintImageStorage storage;
    private final TransactionTemplate transactions;

    public ComplaintImageReconciliation(ComplaintRepository complaints, ComplaintImageStorage storage,
                                        org.springframework.transaction.PlatformTransactionManager manager) {
        this.complaints = complaints;
        this.storage = storage;
        this.transactions = new TransactionTemplate(manager);
    }

    @Scheduled(fixedDelay = 3_600_000, initialDelay = 60_000)
    public void reconcile() {
        try {
            for (var key : storage.olderThan(Instant.now().minus(Duration.ofHours(24)))) {
                transactions.executeWithoutResult(status -> {
                    // An active or in-doubt writer owns the same database lock until its transaction resolves.
                    if (!complaints.tryLockImage(key) || complaints.hasImage(key)) return;
                    try {
                        storage.delete(key);
                    } catch (IOException failure) {
                        LOG.warn("Unable to remove an unreferenced complaint image");
                    }
                });
            }
        } catch (IOException | RuntimeException failure) {
            LOG.warn("Unable to reconcile private complaint image storage");
        }
    }
}
