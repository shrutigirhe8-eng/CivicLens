package com.example.backend.modules.identity.service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.Map;

public class RegistrationLimiter {
    private final Clock clock;
    private final int limit;
    private final Duration window;
    private final Map<String, ArrayDeque<Instant>> attempts = new HashMap<>();
    private Instant nextCleanup = Instant.MIN;

    public RegistrationLimiter(Clock clock, int limit, Duration window) {
        if (limit < 1 || window.isNegative() || window.isZero()) {
            throw new IllegalArgumentException("Registration rate limit and window must be positive");
        }
        this.clock = clock;
        this.limit = limit;
        this.window = window;
    }

    public synchronized long retryAfter(String clientAddress) {
        Instant now = clock.instant();
        Instant cutoff = now.minus(window);
        if (!now.isBefore(nextCleanup)) {
            attempts.values().removeIf(queue -> !queue.getLast().isAfter(cutoff));
            nextCleanup = now.plus(window);
        }
        var recent = attempts.computeIfAbsent(clientAddress, key -> new ArrayDeque<>());
        while (!recent.isEmpty() && !recent.getFirst().isAfter(cutoff)) {
            recent.removeFirst();
        }
        boolean blocked = recent.size() == limit;
        if (blocked) {
            recent.removeFirst();
        }
        recent.addLast(now);
        if (!blocked) {
            return 0;
        }
        Duration remaining = Duration.between(now, recent.getFirst().plus(window));
        return remaining.getSeconds() + (remaining.getNano() == 0 ? 0 : 1);
    }
}
