package com.example.backend.modules.identity.service;

import com.example.backend.modules.identity.dto.ProfileInput.Update;
import com.example.backend.modules.identity.dto.ProfileResponse.Data;
import com.example.backend.modules.identity.entity.User;
import com.example.backend.modules.identity.enums.Role;
import com.example.backend.modules.identity.exception.ProfileFailure;
import com.example.backend.modules.identity.mapper.ProfileMapper;
import com.example.backend.modules.identity.repository.UserRepository;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import static com.example.backend.modules.identity.exception.ProfileFailure.Kind.*;

@Service
public class CitizenProfileService {
    private final UserRepository users;
    private final TransactionTemplate transaction;
    private final ProfileMapper mapper;

    public CitizenProfileService(UserRepository users, TransactionTemplate transaction, ProfileMapper mapper) {
        this.users = users;
        this.transaction = transaction;
        this.mapper = mapper;
    }

    public Data get(long id) {
        return mapper.data(requireCitizen(users.findById(id).orElse(null)));
    }

    public Data update(long id, Update request) {
        try {
            return transaction.execute(status -> {
                User citizen = requireCitizen(users.findLockedById(id).orElse(null));
                String name = request.fullName() == null ? citizen.getFullName() : request.fullName();
                String phone = request.phoneNumber() == null ? citizen.getPhoneNumber() : request.phoneNumber();
                if (!name.equals(citizen.getFullName()) || !phone.equals(citizen.getPhoneNumber())) {
                    citizen.updateProfile(name, phone);
                    users.flush();
                }
                return mapper.data(citizen);
            });
        } catch (DataIntegrityViolationException failure) {
            for (Throwable cause = failure; cause != null; cause = cause.getCause()) {
                if (cause instanceof ConstraintViolationException violation
                        && "users_phone_number_unique".equals(violation.getConstraintName())) {
                    throw new ProfileFailure(DUPLICATE_PHONE);
                }
            }
            throw failure;
        }
    }

    private User requireCitizen(User user) {
        if (user == null) {
            throw new ProfileFailure(MISSING_ACCOUNT);
        }
        if (user.getRole() != Role.CITIZEN) {
            throw new ProfileFailure(ACCESS_DENIED);
        }
        return user;
    }
}
