ALTER TABLE complaint_images
    DROP CONSTRAINT complaint_images_display_order_check,
    ADD CONSTRAINT complaint_images_display_order_check CHECK (display_order BETWEEN 0 AND 4);
