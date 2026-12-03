package com.example.backend.modules.complaints.exception;

public class ComplaintAddressLookupFailure extends RuntimeException {
    private final boolean configuration;

    public ComplaintAddressLookupFailure(String message, boolean configuration) {
        super(message);
        this.configuration = configuration;
    }

    public boolean configuration() {
        return configuration;
    }
}
