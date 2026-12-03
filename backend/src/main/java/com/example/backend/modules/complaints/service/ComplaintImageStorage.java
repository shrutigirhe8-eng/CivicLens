package com.example.backend.modules.complaints.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.file.Files;
import java.nio.file.FileSystems;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.nio.file.attribute.PosixFilePermissions;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Component
public class ComplaintImageStorage {
    private static final boolean POSIX = FileSystems.getDefault().supportedFileAttributeViews().contains("posix");
    private final Path root;

    public ComplaintImageStorage(@Value("${civiclens.complaints.storage-root:}") String configuredRoot) throws IOException {
        if (configuredRoot.isBlank()) {
            root = null;
            return;
        }
        var configured = Path.of(configuredRoot).toAbsolutePath().normalize();
        requirePrivate(configured);
        if (POSIX) Files.createDirectories(configured, PosixFilePermissions.asFileAttribute(
                PosixFilePermissions.fromString("rwx------")));
        else Files.createDirectories(configured);
        root = configured.toRealPath();
        requirePrivate(root);
    }

    private static void requirePrivate(Path path) {
        for (Path parent = path; parent != null; parent = parent.getParent()) {
            if (Files.exists(parent.resolve(".git")) || Files.isSymbolicLink(parent)) {
                throw new IllegalStateException("Complaint storage must be outside the repository and static directories");
            }
        }
    }

    public void write(UUID key, byte[] bytes) throws IOException {
        if (root == null) throw new IllegalStateException("Complaint storage is not configured");
        var path = root.resolve(key.toString());
        var options = java.util.Set.of(StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE, LinkOption.NOFOLLOW_LINKS);
        var channel = POSIX
                ? FileChannel.open(path, options, PosixFilePermissions.asFileAttribute(
                        PosixFilePermissions.fromString("rw-------")))
                : FileChannel.open(path, options);
        try (channel) {
            var buffer = ByteBuffer.wrap(bytes);
            while (buffer.hasRemaining()) channel.write(buffer);
            channel.force(true);
            if (POSIX) {
                try (var directory = FileChannel.open(root, StandardOpenOption.READ)) {
                    directory.force(true);
                }
            }
        } catch (IOException failure) {
            try {
                Files.deleteIfExists(path);
            } catch (IOException cleanup) {
                failure.addSuppressed(cleanup);
            }
            throw failure;
        }
    }

    public void delete(UUID key) throws IOException {
        if (root != null) Files.deleteIfExists(root.resolve(key.toString()));
    }

    public List<UUID> olderThan(Instant cutoff) throws IOException {
        if (root == null) return List.of();
        var keys = new ArrayList<UUID>();
        try (var paths = Files.newDirectoryStream(root)) {
            for (var path : paths) {
                if (!Files.isRegularFile(path, LinkOption.NOFOLLOW_LINKS)
                        || !Files.getLastModifiedTime(path, LinkOption.NOFOLLOW_LINKS).toInstant().isBefore(cutoff)) continue;
                String name = path.getFileName().toString();
                try {
                    var key = UUID.fromString(name);
                    if (key.toString().equals(name)) keys.add(key);
                } catch (IllegalArgumentException ignored) {
                    // Ignore files outside the storage key namespace.
                }
            }
        }
        return keys;
    }
}
