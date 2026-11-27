package com.example.backend.modules.identity.dto;

import com.example.backend.modules.identity.enums.Role;

public record CitizenAuthenticationResponse<T>(boolean success, String message, T data) {
    public record Citizen(Long id, String fullName, String email, Role role) {}
    public record Login(String accessToken, String tokenType, int expiresIn, Long id,
                        String fullName, String email, Role role) {
        @Override
        public String toString() {
            return "Login[redacted]";
        }
    }
}
