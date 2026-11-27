package com.example.backend.modules.identity.controller;

import com.example.backend.modules.identity.dto.CitizenAuthenticationResponse;
import com.example.backend.modules.identity.dto.CitizenAuthenticationResponse.Citizen;
import com.example.backend.modules.identity.dto.CitizenAuthenticationResponse.Login;
import com.example.backend.modules.identity.dto.LoginInput;
import com.example.backend.modules.identity.entity.User;
import com.example.backend.modules.identity.mapper.CitizenAuthenticationMapper;
import com.example.backend.modules.identity.service.CitizenCredentials;
import com.example.backend.modules.identity.service.CitizenTokens;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;

@RestController
public class CitizenAuthenticationController {
    public static final String LOGIN = "/api/v1/auth/login";
    public static final String CURRENT = "/api/v1/auth/me";

    private final LoginInput input;
    private final CitizenCredentials credentials;
    private final CitizenTokens tokens;
    private final CitizenAuthenticationMapper mapper;

    public CitizenAuthenticationController(LoginInput input, CitizenCredentials credentials,
                                          CitizenTokens tokens, CitizenAuthenticationMapper mapper) {
        this.input = input;
        this.credentials = credentials;
        this.tokens = tokens;
        this.mapper = mapper;
    }

    @PostMapping(path = LOGIN, consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public CitizenAuthenticationResponse<Login> login(HttpServletRequest request) throws IOException {
        User citizen = credentials.verify(input.parse(request.getInputStream()));
        return mapper.login(citizen, tokens.issue(citizen));
    }

    @GetMapping(path = CURRENT, produces = MediaType.APPLICATION_JSON_VALUE)
    public CitizenAuthenticationResponse<Citizen> current(Authentication authentication) {
        return new CitizenAuthenticationResponse<>(true, "Authenticated user retrieved successfully",
                (Citizen) authentication.getPrincipal());
    }
}
