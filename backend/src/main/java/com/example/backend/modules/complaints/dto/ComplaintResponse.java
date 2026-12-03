package com.example.backend.modules.complaints.dto;

import com.example.backend.modules.complaints.entity.Complaint;
import com.example.backend.modules.complaints.enums.ComplaintCategory;
import com.example.backend.modules.complaints.enums.ComplaintStatus;
import java.time.Instant;

public record ComplaintResponse(boolean success, String message, Data data) {
    public static ComplaintResponse submitted(Complaint complaint) {
        var input = complaint.submission();
        return new ComplaintResponse(true, "Complaint submitted successfully",
                new Data(complaint.id(), complaint.referenceNumber(), input.title(), input.description(),
                        input.category(), input.address(), input.city(), input.pinCode(), complaint.status(),
                        complaint.createdAt()));
    }

    public record Data(long id, String referenceNumber, String title, String description, ComplaintCategory category,
                       String address, String city, String pinCode, ComplaintStatus status, Instant createdAt) {
        @Override public String toString() { return "ComplaintResponseData[redacted]"; }
    }
}
