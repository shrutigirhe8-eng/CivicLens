package com.example.backend.common;

import com.example.backend.modules.identity.controller.RegistrationController;
import com.example.backend.modules.identity.controller.CitizenAuthenticationController;
import com.example.backend.modules.identity.exception.LoginFailure;
import com.example.backend.modules.identity.exception.RegistrationFailure;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import jakarta.servlet.http.HttpServletRequest;

import java.util.Map;
import java.io.IOException;

@RestControllerAdvice
public class ApiExceptionHandler {
    private static final PathPatternRequestMatcher REGISTRATION = PathPatternRequestMatcher.withDefaults()
            .matcher(HttpMethod.POST, RegistrationController.PATH);
    private static final PathPatternRequestMatcher LOGIN = PathPatternRequestMatcher.withDefaults()
            .matcher(HttpMethod.POST, CitizenAuthenticationController.LOGIN);
    private static final PathPatternRequestMatcher CURRENT = PathPatternRequestMatcher.withDefaults()
            .matcher(CitizenAuthenticationController.CURRENT);

    @ExceptionHandler(LoginFailure.class)
    public ResponseEntity<?> loginFailure(LoginFailure failure) {
        return failure.invalidCredentials()
                ? error(HttpStatus.UNAUTHORIZED, "Invalid email or password")
                : validation(failure.errors());
    }
    @ExceptionHandler(RegistrationFailure.class)
    public ResponseEntity<?> registrationFailure(RegistrationFailure failure) {
        return switch (failure.kind()) {
            case VALIDATION -> validation(failure.errors());
            case DUPLICATE_EMAIL -> error(HttpStatus.CONFLICT, "An account with this email already exists");
            case DUPLICATE_PHONE -> error(HttpStatus.CONFLICT, "An account with this mobile number already exists");
        };
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<?> unsupported(HttpMediaTypeNotSupportedException failure, HttpServletRequest request)
            throws HttpMediaTypeNotSupportedException {
        if (!isRegistration(request) && !LOGIN.matches(request)) {
            throw failure;
        }
        return error(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Unsupported media type");
    }

    private static boolean isRegistration(HttpServletRequest request) {
        return REGISTRATION.matches(request);
    }

    @ExceptionHandler({RuntimeException.class, IOException.class})
    public ResponseEntity<?> unexpected(Exception failure, HttpServletRequest request) throws Exception {
        boolean registrationRuntimeError = failure instanceof RuntimeException && isRegistration(request);
        if (!registrationRuntimeError && !LOGIN.matches(request) && !CURRENT.matches(request)) {
            throw failure;
        }
        return error(HttpStatus.INTERNAL_SERVER_ERROR, "An unexpected error occurred");
    }

    private ResponseEntity<?> validation(Map<String, String> errors) {
        return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Validation failed", "errors", errors));
    }

    private ResponseEntity<?> error(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(Map.of("success", false, "message", message));
    }
}
