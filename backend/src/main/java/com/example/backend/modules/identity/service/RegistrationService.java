package com.example.backend.modules.identity.service;

import com.example.backend.modules.identity.dto.RegistrationRequest;
import com.example.backend.modules.identity.entity.User;
import com.example.backend.modules.identity.enums.Role;
import com.example.backend.modules.identity.exception.RegistrationFailure;
import com.example.backend.modules.identity.repository.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import static com.example.backend.modules.identity.exception.RegistrationFailure.Kind.*;

@Service
public class RegistrationService {
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final TransactionTemplate transaction;

    public RegistrationService(UserRepository users, PasswordEncoder encoder, TransactionTemplate transaction) {
        this.users = users;
        this.encoder = encoder;
        this.transaction = transaction;
    }

    public User register(RegistrationRequest request) {
        checkDuplicates(request);
        String hash = encoder.encode(request.password());
        try {
            return transaction.execute(status -> users.saveAndFlush(
                    new User(request.fullName(), request.email(), request.phoneNumber(), hash, Role.CITIZEN)));
        } catch (DataIntegrityViolationException failure) {
            // The write transaction has rolled back. Resolve only the canonical uniqueness violations.
            for (Throwable cause = failure; cause != null; cause = cause.getCause()) {
                if (cause instanceof org.hibernate.exception.ConstraintViolationException violation) {
                    String constraint = violation.getConstraintName();
                    if ("users_email_unique".equals(constraint) || "users_phone_number_unique".equals(constraint)) {
                        checkDuplicates(request);
                        throw RegistrationFailure.duplicate("users_email_unique".equals(constraint)
                                ? DUPLICATE_EMAIL : DUPLICATE_PHONE);
                    }
                }
            }
            throw failure;
        }
    }

    private void checkDuplicates(RegistrationRequest request) {
        if (users.existsByEmail(request.email())) {
            throw RegistrationFailure.duplicate(DUPLICATE_EMAIL);
        }
        if (users.existsByPhoneNumber(request.phoneNumber())) {
            throw RegistrationFailure.duplicate(DUPLICATE_PHONE);
        }
    }
}
