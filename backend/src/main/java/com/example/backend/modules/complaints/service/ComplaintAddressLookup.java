package com.example.backend.modules.complaints.service;

import com.example.backend.modules.complaints.exception.ComplaintAddressLookupFailure;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.ByteBuffer;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Flow;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

@Service
public class ComplaintAddressLookup {
    private final JsonMapper json = new JsonMapper();
    private final ArrayDeque<Long> requests = new ArrayDeque<>();
    private final HttpClient client;
    private final String key;
    private final Duration timeout;

    public ComplaintAddressLookup(@Value("${CIVICLENS_GEOAPIFY_API_KEY:}") String key,
                                  @Value("${CIVICLENS_GEOAPIFY_TIMEOUT_MS:3000}") int timeoutMillis) {
        this.key = key;
        timeout = Duration.ofMillis(timeoutMillis);
        client = HttpClient.newBuilder().connectTimeout(timeout).build();
    }

    public Map<String, String> suggest(BigDecimal latitude, BigDecimal longitude) {
        if (key.isBlank()) {
            throw new ComplaintAddressLookupFailure(
                    "CIVICLENS_GEOAPIFY_API_KEY must be configured on the backend", true);
        }
        if (!reserve()) {
            throw new ComplaintAddressLookupFailure("Address lookup is temporarily unavailable", false);
        }
        var url = URI.create("https://api.geoapify.com/v1/geocode/reverse?format=json&limit=1&lat="
                + latitude.toPlainString() + "&lon=" + longitude.toPlainString()
                + "&apiKey=" + URLEncoder.encode(key, StandardCharsets.UTF_8));
        var pending = client.sendAsync(HttpRequest.newBuilder(url).timeout(timeout).GET().build(),
                ignored -> new BoundedResponse());
        try {
            var response = pending.get(timeout.toMillis(), TimeUnit.MILLISECONDS);
            if (response.statusCode() != 200) {
                throw new ComplaintAddressLookupFailure("Address lookup is temporarily unavailable", false);
            }
            return suggestions(response.body());
        } catch (ExecutionException | TimeoutException | RuntimeException failure) {
            if (failure instanceof ComplaintAddressLookupFailure lookupFailure) throw lookupFailure;
            throw new ComplaintAddressLookupFailure("Address lookup is temporarily unavailable", false);
        } catch (InterruptedException failure) {
            Thread.currentThread().interrupt();
            throw new ComplaintAddressLookupFailure("Address lookup is temporarily unavailable", false);
        } finally {
            if (!pending.isDone()) pending.cancel(true);
        }
    }

    Map<String, String> suggestions(byte[] response) {
        var result = json.readTree(response).path("results").path(0);
        var suggestions = new LinkedHashMap<String, String>();
        add(suggestions, "address", result.path("address_line1").asString(""));
        add(suggestions, "city", result.path("city").asString(""));
        String pin = result.path("postcode").asString("");
        if (pin.matches("[1-9][0-9]{5}")) suggestions.put("pinCode", pin);
        return suggestions;
    }

    private void add(Map<String, String> result, String field, String value) {
        if (!value.isBlank() && value.codePointCount(0, value.length()) <= (field.equals("city") ? 100 : 300)) {
            result.put(field, value);
        }
    }

    private synchronized boolean reserve() {
        long now = System.nanoTime();
        while (!requests.isEmpty() && now - requests.getFirst() >= Duration.ofDays(1).toNanos()) requests.removeFirst();
        if (requests.size() >= 3000 || (!requests.isEmpty()
                && now - requests.getLast() < Duration.ofMillis(200).toNanos())) return false;
        requests.addLast(now);
        return true;
    }

    private static final class BoundedResponse implements HttpResponse.BodySubscriber<byte[]> {
        private final CompletableFuture<byte[]> result = new CompletableFuture<>();
        private final ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        private Flow.Subscription subscription;

        public CompletionStage<byte[]> getBody() { return result; }
        public void onSubscribe(Flow.Subscription value) {
            subscription = value;
            subscription.request(1);
        }
        public void onNext(List<ByteBuffer> buffers) {
            for (var buffer : buffers) {
                if (buffer.remaining() > 64 * 1024 - bytes.size()) {
                    subscription.cancel();
                    result.completeExceptionally(new IllegalArgumentException("Address lookup response too large"));
                    return;
                }
                var chunk = new byte[buffer.remaining()];
                buffer.get(chunk);
                bytes.writeBytes(chunk);
            }
            subscription.request(1);
        }
        public void onError(Throwable failure) { result.completeExceptionally(failure); }
        public void onComplete() { result.complete(bytes.toByteArray()); }
    }
}
