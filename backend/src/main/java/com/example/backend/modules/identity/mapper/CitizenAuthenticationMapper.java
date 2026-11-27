package com.example.backend.modules.identity.mapper;

import com.example.backend.modules.identity.dto.CitizenAuthenticationResponse;
import com.example.backend.modules.identity.dto.CitizenAuthenticationResponse.Citizen;
import com.example.backend.modules.identity.dto.CitizenAuthenticationResponse.Login;
import com.example.backend.modules.identity.entity.User;
import com.example.backend.modules.identity.service.CitizenTokens;
import org.springframework.stereotype.Component;

@Component
public class CitizenAuthenticationMapper {
    public Citizen citizen(User user) {
        return new Citizen(user.getId(), user.getFullName(), user.getEmail(), user.getRole());
    }

    public CitizenAuthenticationResponse<Login> login(User user, String token) {
        return new CitizenAuthenticationResponse<>(true, "Login successful",
                new Login(token, "Bearer", CitizenTokens.LIFETIME_SECONDS, user.getId(),
                        user.getFullName(), user.getEmail(), user.getRole()));
    }
}
