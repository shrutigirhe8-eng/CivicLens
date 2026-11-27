package com.example.backend.security;

import com.example.backend.modules.identity.repository.UserRepository;
import com.example.backend.modules.identity.service.CitizenTokens;
import com.example.backend.modules.identity.mapper.CitizenAuthenticationMapper;
import com.example.backend.modules.identity.service.RegistrationLimiter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.regex.Pattern;

final class CitizenAuthenticationFilter extends OncePerRequestFilter {
    private static final Pattern BEARER = Pattern.compile(
            "^Bearer ([A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+)$", Pattern.CASE_INSENSITIVE);

    private final RequestMatcher login;
    private final RegistrationLimiter limiter;
    private final CitizenTokens tokens;
    private final UserRepository users;
    private final CitizenAuthenticationMapper mapper;

    CitizenAuthenticationFilter(RequestMatcher login, RegistrationLimiter limiter, CitizenTokens tokens,
                                UserRepository users, CitizenAuthenticationMapper mapper) {
        this.login = login;
        this.limiter = limiter;
        this.tokens = tokens;
        this.users = users;
        this.mapper = mapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        if (login.matches(request)) {
            long retry = limiter.retryAfter(request.getRemoteAddr());
            if (retry > 0) {
                response.setHeader(HttpHeaders.RETRY_AFTER, Long.toString(retry));
                error(response, 429, "Too many login attempts. Please try again later.");
                return;
            }
        } else if (!authenticate(request, response)) {
            return;
        }
        chain.doFilter(request, response);
    }

    private boolean authenticate(HttpServletRequest request, HttpServletResponse response) throws IOException {
        var headers = request.getHeaders(HttpHeaders.AUTHORIZATION);
        var header = headers.hasMoreElements() ? BEARER.matcher(headers.nextElement()) : BEARER.matcher("");
        if (headers.hasMoreElements() || !header.matches()) {
            error(response, 401, "Authentication required");
            return false;
        }
        try {
            var identity = tokens.verify(header.group(1)).orElse(null);
            var user = identity == null ? null : users.findById(identity.userId()).orElse(null);
            if (user == null) {
                error(response, 401, "Authentication required");
                return false;
            }
            if (identity.role() != user.getRole()) {
                error(response, 403, "Access denied");
                return false;
            }
            var principal = mapper.citizen(user);
            var authentication = UsernamePasswordAuthenticationToken.authenticated(principal, null,
                    List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name())));
            var context = SecurityContextHolder.createEmptyContext();
            context.setAuthentication(authentication);
            SecurityContextHolder.setContext(context);
            return true;
        } catch (RuntimeException failure) {
            error(response, 500, "An unexpected error occurred");
            return false;
        }
    }

    static void error(HttpServletResponse response, int status, String message) throws IOException {
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getWriter().write("{\"success\":false,\"message\":\"" + message + "\"}");
    }
}
