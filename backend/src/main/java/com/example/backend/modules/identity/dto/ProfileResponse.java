package com.example.backend.modules.identity.dto;

import com.example.backend.modules.identity.enums.Role;
import java.time.Instant;

public record ProfileResponse(boolean success, String message, Data data) {
    public record Data(Long id, String fullName, String email, String phoneNumber, Role role, Instant createdAt) {
        @Override
        public String toString() {
            return "ProfileData[redacted]";
        }
    }
}
