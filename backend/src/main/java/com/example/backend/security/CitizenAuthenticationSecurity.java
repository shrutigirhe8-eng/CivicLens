package com.example.backend.security;

import com.example.backend.modules.complaints.controller.ComplaintController;
import com.example.backend.modules.identity.controller.CitizenAuthenticationController;
import com.example.backend.modules.identity.controller.CitizenProfileController;
import com.example.backend.modules.identity.mapper.CitizenAuthenticationMapper;
import com.example.backend.modules.identity.repository.UserRepository;
import com.example.backend.modules.identity.service.CitizenTokens;
import com.example.backend.modules.identity.service.RegistrationLimiter;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;

import java.time.Clock;
import java.time.Duration;

@Configuration
public class CitizenAuthenticationSecurity {
    @Bean
    Clock citizenAuthenticationClock() {
        return Clock.systemUTC();
    }

    @Bean
    CitizenTokens citizenTokens(@Qualifier("citizenAuthenticationClock") Clock clock,
                                @Value("${civiclens.auth.jwt.secret}") String secret,
                                @Value("${civiclens.auth.jwt.issuer}") String issuer,
                                @Value("${civiclens.auth.jwt.audience}") String audience) {
        return new CitizenTokens(clock, secret, issuer, audience);
    }

    @Bean
    SecurityFilterChain citizenAuthenticationChain(HttpSecurity http, CitizenTokens tokens, UserRepository users,
            CitizenAuthenticationMapper mapper, @Qualifier("citizenAuthenticationClock") Clock clock,
            @Value("${civiclens.auth.login.limit}") int limit,
            @Value("${civiclens.auth.login.window}") Duration window) throws Exception {
        var patterns = PathPatternRequestMatcher.withDefaults();
        var login = patterns.matcher(HttpMethod.POST, CitizenAuthenticationController.LOGIN);
        // Match the current-user path including HEAD, which inherits the MVC GET handler.
        var current = patterns.matcher(CitizenAuthenticationController.CURRENT);
        var profile = patterns.matcher(CitizenProfileController.PATH);
        var complaint = patterns.matcher(HttpMethod.POST, ComplaintController.PATH);
        var address = patterns.matcher(HttpMethod.POST, ComplaintController.ADDRESS_LOOKUP);
        return http.securityMatcher(new OrRequestMatcher(login, current, profile, complaint, address))
                .authorizeHttpRequests(requests -> requests.requestMatchers(login).permitAll()
                        .anyRequest().hasRole("CITIZEN"))
                .csrf(csrf -> csrf.ignoringRequestMatchers(login, current, profile, complaint, address))
                .requestCache(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((request, response, failure) ->
                                CitizenAuthenticationFilter.error(response, 401, "Authentication required"))
                        .accessDeniedHandler((request, response, failure) ->
                                CitizenAuthenticationFilter.error(response, 403, "Access denied")))
                .addFilterBefore(new CitizenAuthenticationFilter(login, new RegistrationLimiter(clock, limit, window),
                        tokens, users, mapper), CsrfFilter.class)
                .build();
    }
}
