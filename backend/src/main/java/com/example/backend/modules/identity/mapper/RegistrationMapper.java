package com.example.backend.modules.identity.mapper;

import com.example.backend.modules.identity.dto.RegistrationResponse;
import com.example.backend.modules.identity.entity.User;
import org.springframework.stereotype.Component;

@Component
public class RegistrationMapper {
    public RegistrationResponse toResponse(User user) {
        var citizen = new RegistrationResponse.Citizen(user.getId(), user.getFullName(),
                user.getEmail(), user.getPhoneNumber(), user.getRole());
        return new RegistrationResponse(true, "Citizen registered successfully", citizen);
    }
}
