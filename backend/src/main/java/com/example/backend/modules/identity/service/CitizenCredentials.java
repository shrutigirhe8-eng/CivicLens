package com.example.backend.modules.identity.service;

import com.example.backend.modules.identity.dto.LoginInput.Credentials;
import com.example.backend.modules.identity.entity.User;
import com.example.backend.modules.identity.enums.Role;
import com.example.backend.modules.identity.exception.LoginFailure;
import com.example.backend.modules.identity.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class CitizenCredentials {
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final String syntheticHash;

    public CitizenCredentials(UserRepository users, PasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
        syntheticHash = encoder.encode(UUID.randomUUID().toString());
    }

    public User verify(Credentials credentials) {
        User citizen = users.findByEmail(credentials.email()).filter(user -> user.getRole() == Role.CITIZEN).orElse(null);
        String hash = citizen == null ? syntheticHash : citizen.getPasswordHash();
        boolean passwordMatches = encoder.matches(credentials.password(), hash);
        if (citizen == null || !passwordMatches) {
            throw LoginFailure.credentials();
        }
        return citizen;
    }
}
