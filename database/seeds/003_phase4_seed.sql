-- ============================================================
-- FrameStudio Phase 4 Seed Data: Complete Add-ons, Coupons & Tax Config
-- Idempotent inserts using ON DUPLICATE KEY UPDATE
-- ============================================================

SET NAMES utf8mb4;

-- Tax configuration setting (0% default unless configured)
INSERT INTO settings (setting_key, setting_group, setting_value, value_type, is_public) VALUES
  ('tax_rate_percent', 'commerce', '0', 'number', TRUE)
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);

-- Complete Add-ons Catalog (Covering all Phase 4 optional services)
INSERT INTO add_ons (id, slug, name, description, service_scope, price, currency, is_quantity_allowed, max_quantity, is_active, display_order) VALUES
  (1, 'aerial-drone-coverage', 'Drone Photography & 4K Aerials', 'CAA-certified aerial stills and sweeping cinema shots (subject to airspace & weather permissions).', 'all', 45000.00, 'LKR', FALSE, 1, TRUE, 1),
  (2, 'same-day-edit-film', 'Same-Day Reception Editing', 'Edited 3-minute cinema highlight & preview gallery premiered live during your evening reception.', 'all', 85000.00, 'LKR', FALSE, 1, TRUE, 2),
  (3, 'extra-coverage-hour', 'Extra Photography / Cinema Hours', 'Extend your photography and/or cinema crew by one full hour.', 'all', 28000.00, 'LKR', TRUE, 4, TRUE, 3),
  (4, 'italian-linen-album', 'Premium Italian Linen Photo Album', 'Handbound lay-flat archival album in champagne linen with gold foil debossing.', 'all', 65000.00, 'LKR', TRUE, 3, TRUE, 4),
  (5, 'cinematic-highlight-video', 'Cinematic Highlight Video', 'Add a 4-minute 4K color-graded highlight film to any photography-led booking.', 'all', 95000.00, 'LKR', FALSE, 1, TRUE, 5),
  (6, 'additional-edited-photos', 'Additional Edited Photographs (+50)', '50 extra hand-retouched fine-art photographs delivered in your private vault.', 'all', 22000.00, 'LKR', TRUE, 4, TRUE, 6),
  (7, 'pre-wedding-session', 'Pre-Wedding Photography Session', '2-hour editorial engagement session at a curated Colombo or coastal location.', 'all', 55000.00, 'LKR', FALSE, 1, TRUE, 7)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  description = VALUES(description),
  service_scope = VALUES(service_scope),
  price = VALUES(price);

-- Sample Active Promotional Coupons
INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount_amount, usage_limit, is_active) VALUES
  ('LUXE10', '10% Studio Privilege (orders over LKR 100,000)', 'percentage', 10.00, 100000.00, 50000.00, 100, TRUE),
  ('WELCOME15K', 'LKR 15,000 Welcome Credit on collections over LKR 80,000', 'fixed', 15000.00, 80000.00, NULL, 200, TRUE)
ON DUPLICATE KEY UPDATE
  description = VALUES(description),
  discount_value = VALUES(discount_value),
  is_active = TRUE;
