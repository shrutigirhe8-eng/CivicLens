package com.example.backend.modules.identity.dto;

import com.example.backend.modules.identity.enums.Role;

public record RegistrationResponse(boolean success, String message, Citizen data) {
    public record Citizen(Long id, String fullName, String email, String phoneNumber, Role role) {}
}
