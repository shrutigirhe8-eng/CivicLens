package com.example.backend.modules.complaints.service;

import org.springframework.stereotype.Component;
import java.security.SecureRandom;

@Component
public class ComplaintReferences {
    private static final String ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    private final SecureRandom random = new SecureRandom();

    public String next() {
        var reference = new StringBuilder("CL-");
        for (int i = 0; i < 12; i++) reference.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        return reference.toString();
    }
}
