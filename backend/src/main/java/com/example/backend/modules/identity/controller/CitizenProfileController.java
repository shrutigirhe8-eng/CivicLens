package com.example.backend.modules.identity.controller;

import com.example.backend.modules.identity.dto.CitizenAuthenticationResponse.Citizen;
import com.example.backend.modules.identity.dto.ProfileInput;
import com.example.backend.modules.identity.dto.ProfileResponse;
import com.example.backend.modules.identity.service.CitizenProfileService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;

@RestController
public class CitizenProfileController {
    public static final String PATH = "/api/v1/citizens/me/profile";

    private final CitizenProfileService profiles;
    private final ProfileInput input;

    public CitizenProfileController(CitizenProfileService profiles, ProfileInput input) {
        this.profiles = profiles;
        this.input = input;
    }

    @GetMapping(path = PATH, produces = MediaType.APPLICATION_JSON_VALUE)
    public ProfileResponse get(@AuthenticationPrincipal Citizen citizen) {
        return new ProfileResponse(true, "Citizen profile retrieved successfully", profiles.get(citizen.id()));
    }

    @PatchMapping(path = PATH, consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ProfileResponse update(@AuthenticationPrincipal Citizen citizen, HttpServletRequest request) throws IOException {
        return new ProfileResponse(true, "Citizen profile updated successfully",
                profiles.update(citizen.id(), input.parse(request.getInputStream())));
    }
}
