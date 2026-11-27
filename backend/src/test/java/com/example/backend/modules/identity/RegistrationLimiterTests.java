package com.example.backend.modules.identity;

import com.example.backend.modules.identity.service.RegistrationLimiter;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.*;

class RegistrationLimiterTests {
    @Test
    void limitsEachAddressAndCountsRejectedAttemptsUntilTheyAgeOut() {
        var clock = new TestClock();
        var limiter = new RegistrationLimiter(clock, 5, Duration.ofMinutes(15));
        for (int attempt = 0; attempt < 5; attempt++) {
            assertEquals(0, limiter.retryAfter("first"));
            clock.advance(Duration.ofMinutes(1));
        }
        assertEquals(660, limiter.retryAfter("first"));
        assertEquals(0, limiter.retryAfter("second"));
        clock.advance(Duration.ofMinutes(11));
        assertEquals(0, limiter.retryAfter("first"));
    }

    @Test
    void overrideAndConcurrentRequestsUseOneBudget() throws Exception {
        var limiter = new RegistrationLimiter(new TestClock(), 3, Duration.ofSeconds(20));
        var start = new CountDownLatch(1);
        var pool = Executors.newFixedThreadPool(8);
        try {
            var results = IntStream.range(0, 8).mapToObj(ignored -> pool.submit(() -> {
                start.await();
                return limiter.retryAfter("shared");
            })).toList();
            start.countDown();
            int accepted = 0;
            for (var result : results) {
                long retryAfter = result.get();
                if (retryAfter == 0) accepted++;
                else assertEquals(20, retryAfter);
            }
            assertEquals(3, accepted);
        } finally {
            pool.shutdownNow();
        }
    }

    private static final class TestClock extends Clock {
        private Instant instant = Instant.EPOCH;
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return Clock.fixed(instant, zone); }
        @Override public Instant instant() { return instant; }
        void advance(Duration delta) { instant = instant.plus(delta); }
    }
}
