package com.example.backend.modules.complaints;

import com.example.backend.modules.complaints.exception.ComplaintFailure;
import com.example.backend.modules.complaints.service.ComplaintImageProcessor;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

import static org.junit.jupiter.api.Assertions.*;

class ComplaintImageProcessorTests {
    private final ComplaintImageProcessor processor = new ComplaintImageProcessor();

    @Test
    void appliesExifOrientationResizesAndRemovesMetadata() throws Exception {
        var jpeg = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(2100, 1050, BufferedImage.TYPE_INT_RGB), "jpeg", jpeg);
        var original = jpeg.toByteArray();
        var exif = HexFormat.of().parseHex("ffe1002245786966000049492a0008000000010012010300010000000600000000000000");
        var oriented = new ByteArrayOutputStream();
        oriented.write(original, 0, 2);
        oriented.write(exif);
        oriented.write(original, 2, original.length - 2);
        var optimized = processor.optimize(oriented.toByteArray());
        assertEquals(1024, optimized.width());
        assertEquals(2048, optimized.height());
        assertEquals("image/jpeg", optimized.mediaType());
        assertFalse(new String(optimized.bytes(), StandardCharsets.ISO_8859_1).contains("Exif"));
        assertEquals(2048, ImageIO.read(new ByteArrayInputStream(optimized.bytes())).getHeight());
    }

    @Test
    void rejectsCorruptionAndDisallowedImageType() throws Exception {
        var gif = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(8, 8, BufferedImage.TYPE_INT_RGB), "gif", gif);
        assertEquals(ComplaintFailure.Kind.UNSUPPORTED_MEDIA,
                assertThrows(ComplaintFailure.class, () -> processor.optimize(gif.toByteArray())).kind());
        assertEquals(ComplaintFailure.Kind.VALIDATION,
                assertThrows(ComplaintFailure.class,
                        () -> processor.optimize(new byte[] {(byte) 255, (byte) 216, (byte) 255})).kind());
    }
}
