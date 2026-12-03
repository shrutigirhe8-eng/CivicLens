package com.example.backend.modules.complaints;

import com.example.backend.modules.complaints.dto.ComplaintInput;
import com.example.backend.modules.complaints.entity.Complaint;
import com.example.backend.modules.complaints.enums.ComplaintCategory;
import com.example.backend.modules.complaints.enums.ComplaintStatus;
import com.example.backend.modules.complaints.repository.ComplaintRepository;
import com.example.backend.modules.complaints.service.ComplaintImageProcessor;
import com.example.backend.modules.complaints.service.ComplaintImageStorage;
import com.example.backend.modules.complaints.service.ComplaintReferences;
import com.example.backend.modules.complaints.service.ComplaintService;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.Mockito.*;

class ComplaintImageCommitTests {
    @Test
    void uncertainOutcomeKeepsDurableFileForReconciliation() throws Exception {
        complete(TransactionSynchronization.STATUS_UNKNOWN, false);
    }

    @Test
    void knownRollbackRemovesAttemptFile() throws Exception {
        complete(TransactionSynchronization.STATUS_ROLLED_BACK, true);
    }

    private void complete(int status, boolean removed) throws Exception {
        var repository = mock(ComplaintRepository.class);
        var storage = mock(ComplaintImageStorage.class);
        var references = mock(ComplaintReferences.class);
        var service = new ComplaintService(repository, references, storage);
        var payload = new ComplaintInput("A broken lamp", "The light has stopped working.",
                ComplaintCategory.STREET_LIGHTS, "12 Station Road", "Nagpur", "440001",
                java.math.BigDecimal.ONE, java.math.BigDecimal.ONE);
        var key = UUID.randomUUID();
        var reference = "CL-23456789ABCD";
        when(references.next()).thenReturn(reference);
        when(repository.find(1, key)).thenReturn(Optional.empty());
        when(repository.tryLockImage(any())).thenReturn(true);
        when(repository.insert(1, key, reference, payload)).thenReturn(Optional.of(
                new Complaint(1, reference, payload, ComplaintStatus.SUBMITTED, Instant.EPOCH)));
        TransactionSynchronizationManager.initSynchronization();
        try {
            service.submit(1, key, payload, List.of(
                    new ComplaintImageProcessor.Image(new byte[] {1}, "digest", "image/png", 1, 1)));
            var stored = org.mockito.ArgumentCaptor.forClass(UUID.class);
            verify(storage).write(stored.capture(), any(byte[].class));
            TransactionSynchronizationManager.getSynchronizations().forEach(callback -> callback.afterCompletion(status));
            verify(storage, times(removed ? 1 : 0)).delete(stored.getValue());
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }
}
