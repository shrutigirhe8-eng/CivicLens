package com.example.backend.modules.complaints.entity;

import com.example.backend.modules.complaints.dto.ComplaintInput;
import com.example.backend.modules.complaints.enums.ComplaintStatus;
import java.time.Instant;

public record Complaint(long id, String referenceNumber, ComplaintInput submission,
                        ComplaintStatus status, Instant createdAt) {
    @Override public String toString() { return "Complaint[redacted]"; }
}
