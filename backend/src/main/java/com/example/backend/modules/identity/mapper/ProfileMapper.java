package com.example.backend.modules.identity.mapper;

import com.example.backend.modules.identity.dto.ProfileResponse.Data;
import com.example.backend.modules.identity.entity.User;
import org.springframework.stereotype.Component;

@Component
public class ProfileMapper {
    public Data data(User user) {
        return new Data(user.getId(), user.getFullName(), user.getEmail(), user.getPhoneNumber(),
                user.getRole(), user.getCreatedAt());
    }
}
