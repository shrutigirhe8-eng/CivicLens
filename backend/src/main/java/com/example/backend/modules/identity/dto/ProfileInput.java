package com.example.backend.modules.identity.dto;

import com.example.backend.modules.identity.exception.ProfileFailure;
import org.springframework.stereotype.Component;
import java.io.InputStream;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

@Component
public class ProfileInput {
    private static final Set<String> EDITABLE = Set.of("fullName", "phoneNumber");

    public Update parse(InputStream body) {
        var input = IdentityInput.read(body, EDITABLE, this::invalidRequest);
        if (input.isEmpty()) {
            throw invalidRequest();
        }
        Map<String, String> errors = new LinkedHashMap<>();
        String name = input.has("fullName") ? IdentityInput.fullName(input, errors) : null;
        String phone = input.has("phoneNumber") ? IdentityInput.phoneNumber(input, errors) : null;
        if (!errors.isEmpty()) {
            throw ProfileFailure.validation(errors);
        }
        return new Update(name, phone);
    }

    private ProfileFailure invalidRequest() {
        return ProfileFailure.validation(Map.of("request", "Invalid profile update request"));
    }

    public record Update(String fullName, String phoneNumber) {
        @Override
        public String toString() {
            return "ProfileUpdate[redacted]";
        }
    }
}
