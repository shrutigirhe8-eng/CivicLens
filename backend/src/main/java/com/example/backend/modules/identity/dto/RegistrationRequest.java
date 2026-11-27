package com.example.backend.modules.identity.dto;

public record RegistrationRequest(String fullName, String email, String phoneNumber, String password) {
    @Override
    public String toString() {
        return "RegistrationRequest[redacted]";
    }
}
