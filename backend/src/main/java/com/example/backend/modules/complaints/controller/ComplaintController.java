package com.example.backend.modules.complaints.controller;

import com.example.backend.modules.complaints.dto.ComplaintInput;
import com.example.backend.modules.complaints.dto.ComplaintMultipart;
import com.example.backend.modules.complaints.dto.ComplaintResponse;
import com.example.backend.modules.complaints.exception.ComplaintFailure;
import com.example.backend.modules.complaints.service.ComplaintService;
import com.example.backend.modules.complaints.service.ComplaintAddressLookup;
import com.example.backend.modules.complaints.service.ComplaintImageProcessor;
import com.example.backend.modules.identity.dto.CitizenAuthenticationResponse.Citizen;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

@RestController
public class ComplaintController {
    public static final String PATH = "/api/v1/complaints";
    public static final String ADDRESS_LOOKUP = PATH + "/address-lookup";
    private static final int BODY_LIMIT = 32 * 1024;
    private static final Pattern UUID_HEADER =
            Pattern.compile("[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}");
    private final ComplaintService complaints;
    private final ComplaintImageProcessor processor;
    private final ComplaintAddressLookup lookup;

    public ComplaintController(ComplaintService complaints, ComplaintImageProcessor processor, ComplaintAddressLookup lookup) {
        this.complaints = complaints;
        this.processor = processor;
        this.lookup = lookup;
    }

    @PostMapping(path = ADDRESS_LOOKUP, consumes = MediaType.APPLICATION_JSON_VALUE)
    public Map<String, Object> address(HttpServletRequest request) throws IOException {
        if (request.getContentLengthLong() > BODY_LIMIT) throw tooLarge();
        var bytes = request.getInputStream().readNBytes(BODY_LIMIT + 1);
        if (bytes.length > BODY_LIMIT) throw tooLarge();
        var point = ComplaintInput.IssueCoordinates.parse(bytes);
        return Map.of("success", true, "data", lookup.suggest(point.latitude(), point.longitude()));
    }

    @PostMapping(path = PATH, consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ComplaintResponse submit(@AuthenticationPrincipal Citizen citizen, HttpServletRequest request)
            throws IOException {
        if (request.getContentLengthLong() > BODY_LIMIT) throw tooLarge();
        byte[] body = request.getInputStream().readNBytes(BODY_LIMIT + 1);
        if (body.length > BODY_LIMIT) throw tooLarge();

        return ComplaintResponse.submitted(complaints.replayHistorical(citizen.id(), submissionKey(request),
                ComplaintInput.parse(body)));
    }

    @PostMapping(path = PATH, consumes = MediaType.MULTIPART_FORM_DATA_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ComplaintResponse submitMultipart(@AuthenticationPrincipal Citizen citizen, HttpServletRequest request)
            throws IOException {
        var key = submissionKey(request);
        var submission = ComplaintMultipart.read(request);
        var images = submission.images().stream().map(processor::optimize).toList();
        return ComplaintResponse.submitted(complaints.submit(citizen.id(), key, submission.complaint(), images));
    }

    private UUID submissionKey(HttpServletRequest request) {
        var keys = request.getHeaders("Idempotency-Key");
        String key = keys.hasMoreElements() ? keys.nextElement() : "";
        if (keys.hasMoreElements() || !UUID_HEADER.matcher(key).matches()) {
            throw ComplaintFailure.validation(Map.of("request", "A valid Idempotency-Key UUID is required"));
        }
        return UUID.fromString(key);
    }

    private ComplaintFailure tooLarge() {
        return new ComplaintFailure(ComplaintFailure.Kind.TOO_LARGE, Map.of());
    }
}
