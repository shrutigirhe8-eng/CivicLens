package com.example.backend.modules.complaints.dto;

import com.example.backend.modules.complaints.exception.ComplaintFailure;
import jakarta.servlet.http.HttpServletRequest;
import org.apache.tomcat.util.http.fileupload.FileUpload;
import org.apache.tomcat.util.http.fileupload.UploadContext;
import org.springframework.http.MediaType;
import java.io.IOException;
import java.io.InputStream;
import java.io.FilterInputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public record ComplaintMultipart(ComplaintInput complaint, List<byte[]> images) {
    private static final int MIB = 1024 * 1024;

    public static ComplaintMultipart read(HttpServletRequest request) throws IOException {
        if (request.getContentLengthLong() > 26L * MIB) throw limit();
        byte[] complaint = null;
        var images = new ArrayList<byte[]>();
        int total = 0;
        var input = new LimitedBody(request.getInputStream());
        var context = new UploadContext() {
            public long contentLength() { return request.getContentLengthLong(); }
            public String getCharacterEncoding() { return request.getCharacterEncoding(); }
            public String getContentType() { return request.getContentType(); }
            public InputStream getInputStream() { return input; }
        };
        try {
            var parts = new FileUpload().getItemIterator(context);
            while (parts.hasNext()) {
                var part = parts.next();
                switch (part.getFieldName()) {
                    case "complaint" -> {
                        if (complaint != null) throw invalid("request");
                        try {
                            if (!MediaType.APPLICATION_JSON.includes(MediaType.parseMediaType(part.getContentType()))) {
                                throw unsupported();
                            }
                        } catch (IllegalArgumentException error) {
                            throw unsupported();
                        }
                        complaint = part.openStream().readNBytes(32 * 1024 + 1);
                        if (complaint.length > 32 * 1024) throw limit();
                    }
                    case "images" -> {
                        if (images.size() == 5) throw ComplaintFailure.validation(Map.of("images", "Choose 1 to 5 photos"));
                        if (part.isFormField()) throw invalid("request");
                        byte[] image = part.openStream().readNBytes(5 * MIB + 1);
                        total += image.length;
                        if (image.length > 5 * MIB || total > 25 * MIB) throw limit();
                        images.add(image);
                    }
                    default -> throw invalid("request");
                }
            }
            // Browsers need no epilogue, but bytes after the closing boundary still count.
            input.transferTo(OutputStream.nullOutputStream());
        } catch (IOException malformed) {
            throw invalid("request");
        }
        if (complaint == null) throw invalid("request");
        var inputFields = ComplaintInput.parseEnriched(complaint);
        if (images.isEmpty()) throw ComplaintFailure.validation(Map.of("images", "Choose at least one photo"));
        if (inputFields.latitude() == null || inputFields.longitude() == null) {
            throw ComplaintFailure.validation(Map.of("latitude", "Confirm the issue location"));
        }
        return new ComplaintMultipart(inputFields, List.copyOf(images));
    }

    private static final class LimitedBody extends FilterInputStream {
        private int remaining = 26 * MIB;

        LimitedBody(InputStream in) { super(in); }

        @Override
        public int read() throws IOException {
            int value = in.read();
            if (value >= 0 && --remaining < 0) throw limit();
            return value;
        }

        @Override
        public int read(byte[] bytes, int offset, int length) throws IOException {
            int count = in.read(bytes, offset, Math.min(length, remaining + 1));
            if (count > 0 && (remaining -= count) < 0) throw limit();
            return count;
        }
    }

    private static ComplaintFailure invalid(String field) {
        return ComplaintFailure.validation(Map.of(field, "Invalid complaint multipart submission"));
    }

    private static ComplaintFailure limit() {
        return new ComplaintFailure(ComplaintFailure.Kind.TOO_LARGE, Map.of());
    }

    private static ComplaintFailure unsupported() {
        return new ComplaintFailure(ComplaintFailure.Kind.UNSUPPORTED_MEDIA, Map.of());
    }
}
