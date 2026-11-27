package com.example.backend.modules.identity.controller;

import com.example.backend.modules.identity.dto.RegistrationInput;
import com.example.backend.modules.identity.dto.RegistrationResponse;
import com.example.backend.modules.identity.mapper.RegistrationMapper;
import com.example.backend.modules.identity.service.RegistrationService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import java.io.IOException;

@RestController
public class RegistrationController {
    public static final String PATH = "/api/v1/auth/register";
    private final RegistrationInput input;
    private final RegistrationService service;
    private final RegistrationMapper mapper;

    public RegistrationController(RegistrationInput input, RegistrationService service, RegistrationMapper mapper) {
        this.input = input;
        this.service = service;
        this.mapper = mapper;
    }

    @PostMapping(path = PATH, consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public RegistrationResponse register(HttpServletRequest request) throws IOException {
        return mapper.toResponse(service.register(input.parse(request.getInputStream())));
    }
}
