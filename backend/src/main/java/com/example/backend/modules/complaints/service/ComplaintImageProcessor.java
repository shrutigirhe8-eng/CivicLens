package com.example.backend.modules.complaints.service;

import com.example.backend.modules.complaints.exception.ComplaintFailure;
import org.springframework.stereotype.Component;

import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import javax.imageio.stream.MemoryCacheImageOutputStream;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;

@Component
public class ComplaintImageProcessor {
    private static final int MAX_EDGE = 2048;
    private static final long MAX_PIXELS = 24_000_000;

    public record Image(byte[] bytes, String digest, String mediaType, int width, int height) {}

    public Image optimize(byte[] original) {
        try (var stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(original))) {
            var readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) throw invalid();
            var reader = readers.next();
            try {
                var format = reader.getFormatName().toLowerCase(Locale.ROOT);
                if (!format.equals("jpeg") && !format.equals("png")) {
                    throw new ComplaintFailure(ComplaintFailure.Kind.UNSUPPORTED_MEDIA, Map.of());
                }
                reader.setInput(stream, true, true);
                var width = reader.getWidth(0);
                var height = reader.getHeight(0);
                if (width <= 0 || height <= 0 || (long) width * height > MAX_PIXELS) throw invalid();
                var warned = new AtomicBoolean();
                reader.addIIOReadWarningListener((source, warning) -> warned.set(true));
                var decoded = reader.read(0);
                if (decoded == null || warned.get()) throw invalid();
                var scaled = resize(decoded, format.equals("png"));
                var oriented = orient(scaled, orientation(original, format.equals("jpeg")));
                var output = new ByteArrayOutputStream();
                try (var target = new MemoryCacheImageOutputStream(output)) {
                    if (!ImageIO.write(oriented, format, target)) throw new IllegalStateException("Encoder unavailable");
                    target.flush();
                }
                return new Image(output.toByteArray(), digest(original), "image/" + format,
                        oriented.getWidth(), oriented.getHeight());
            } finally {
                reader.dispose();
            }
        } catch (IOException | UncheckedIOException | IllegalArgumentException failure) {
            throw invalid();
        }
    }

    private static BufferedImage resize(BufferedImage input, boolean alpha) {
        double scale = Math.min(1.0, (double) MAX_EDGE / Math.max(input.getWidth(), input.getHeight()));
        var output = new BufferedImage(Math.max(1, (int) Math.round(input.getWidth() * scale)),
                Math.max(1, (int) Math.round(input.getHeight() * scale)),
                alpha ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB);
        var graphics = output.createGraphics();
        try {
            graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            graphics.drawImage(input, 0, 0, output.getWidth(), output.getHeight(), null);
        } finally {
            graphics.dispose();
        }
        return output;
    }

    private static BufferedImage orient(BufferedImage src, int orientation) {
        if (orientation < 2 || orientation > 8) return src;
        int width = src.getWidth();
        int height = src.getHeight();
        var result = new BufferedImage(orientation >= 5 ? height : width,
                orientation >= 5 ? width : height, src.getType());
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                int targetX = switch (orientation) {
                    case 2, 3 -> width - 1 - x;
                    case 5, 8 -> y;
                    case 6, 7 -> height - 1 - y;
                    default -> x;
                };
                int targetY = switch (orientation) {
                    case 3, 4 -> height - 1 - y;
                    case 5, 6 -> x;
                    case 7, 8 -> width - 1 - x;
                    default -> y;
                };
                result.setRGB(targetX, targetY, src.getRGB(x, y));
            }
        }
        return result;
    }

    private static int orientation(byte[] bytes, boolean jpeg) {
        var data = ByteBuffer.wrap(bytes);
        int start = jpeg ? 2 : 8;
        while (start <= bytes.length - (jpeg ? 4 : 12)) {
            if (jpeg) {
                if ((bytes[start] & 255) != 255) break;
                int marker = bytes[start + 1] & 255;
                if (marker == 0xda || marker == 0xd9) break;
                int length = Short.toUnsignedInt(data.getShort(start + 2));
                if (length < 2 || length > bytes.length - start - 2) break;
                if (marker == 0xe1 && length >= 16 && data.getInt(start + 4) == 0x45786966
                        && data.getShort(start + 8) == 0) {
                    return tiffOrientation(ByteBuffer.wrap(bytes, start + 10, length - 8).slice());
                }
                start += 2 + length;
            } else {
                int length = data.getInt(start);
                if (length < 0 || length > bytes.length - start - 12) break;
                if (data.getInt(start + 4) == 0x65584966) {
                    return tiffOrientation(ByteBuffer.wrap(bytes, start + 8, length).slice());
                }
                start += length + 12;
            }
        }
        return 1;
    }

    private static int tiffOrientation(ByteBuffer tiff) {
        if (tiff.capacity() < 8) return 1;
        short order = tiff.getShort(0);
        if (order == 0x4949) tiff.order(ByteOrder.LITTLE_ENDIAN);
        else if (order != 0x4d4d) return 1;
        if (tiff.getShort(2) != 42) return 1;
        int directory = tiff.getInt(4);
        if (directory < 8 || directory > tiff.capacity() - 2) return 1;
        int count = Short.toUnsignedInt(tiff.getShort(directory));
        int entry = directory + 2;
        for (int i = 0; i < count && entry <= tiff.capacity() - 12; i++, entry += 12) {
            if (tiff.getShort(entry) == 0x0112 && tiff.getShort(entry + 2) == 3 && tiff.getInt(entry + 4) == 1) {
                return Short.toUnsignedInt(tiff.getShort(entry + 8));
            }
        }
        return 1;
    }

    private static String digest(byte[] original) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(original));
        } catch (NoSuchAlgorithmException failure) {
            throw new IllegalStateException(failure);
        }
    }

    private static ComplaintFailure invalid() {
        return ComplaintFailure.validation(Map.of("images", "Invalid or corrupt image, or decoded image exceeds the pixel limit"));
    }
}
