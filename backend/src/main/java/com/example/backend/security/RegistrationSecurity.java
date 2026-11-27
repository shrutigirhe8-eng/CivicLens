package com.example.backend.security;

import com.example.backend.modules.identity.controller.RegistrationController;
import com.example.backend.modules.identity.service.RegistrationLimiter;
import java.time.Clock;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;

@Configuration
@EnableWebSecurity
public class RegistrationSecurity {
    @Bean
    PasswordEncoder registrationPasswordEncoder() {
        return new Argon2PasswordEncoder(16, 32, 1, 19 * 1024, 2);
    }

    @Bean
    RegistrationLimiter registrationLimiter(@Value("${civiclens.registration.limit}") int limit,
            @Value("${civiclens.registration.window}") Duration window) {
        return new RegistrationLimiter(Clock.systemUTC(), limit, window);
    }

    @Bean
    SecurityFilterChain registrationSecurityChain(HttpSecurity http, RegistrationLimiter limiter) throws Exception {
        return http.securityMatcher(PathPatternRequestMatcher.withDefaults()
                        .matcher(HttpMethod.POST, RegistrationController.PATH))
                .authorizeHttpRequests(requests -> requests.anyRequest().permitAll())
                .csrf(AbstractHttpConfigurer::disable)
                .requestCache(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .addFilterBefore(new RegistrationRateLimitFilter(limiter), CsrfFilter.class)
                .build();
    }
}
