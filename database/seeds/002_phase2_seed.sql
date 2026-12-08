-- ============================================================
-- FrameStudio Phase 2 Seed Data: Expanded Portfolio, Reviews & FAQs
-- Idempotent inserts using ON DUPLICATE KEY UPDATE
-- ============================================================

SET NAMES utf8mb4;

-- Additional Public Settings
INSERT INTO settings (setting_key, setting_group, setting_value, value_type, is_public) VALUES
  ('studio_hours', 'contact', 'Tue – Sun · 9:30 AM – 7:00 PM (Mon by Appointment)', 'string', TRUE),
  ('galle_atelier_address', 'contact', '18 Lighthouse Street, Galle Fort, Southern Province', 'string', TRUE),
  ('instagram_url', 'social', 'https://instagram.com', 'string', TRUE),
  ('youtube_url', 'social', 'https://youtube.com', 'string', TRUE)
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);

-- Additional Portfolio Items for richer category & media filtering
INSERT INTO portfolio_items (id, category_id, photographer_id, slug, title, location, media_type, image_url, aspect_ratio, caption, camera_gear, shot_year, is_featured, is_active, display_order) VALUES
  (9, 2, 4, 'bentota-monsoon-brand-film', 'Monsoon Sanctuary — Resort Film', 'Bentota Coastline', 'video', 'https://images.unsplash.com/photo-1518135714426-c18f5ffb6f4d?auto=format&fit=crop&w=1100&q=85', 'landscape', 'Moody twilight architectural cinema film for a boutique coastal sanctuary.', 'RED V-Raptor · Cooke Anamorphic', 2026, TRUE, TRUE, 9),
  (10, 4, 3, 'cinnamon-gardens-heritage-table', 'The Heritage Table — Culinary Study', 'Colombo 07', 'photo', 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1100&q=85', 'square', 'Sculpted directional lighting for a Michelin-trained tasting menu launch.', 'Hasselblad X2D 100C · 55mm', 2026, FALSE, TRUE, 10),
  (11, 3, 1, 'velvet-evening-lookbook', 'Velvet & Brass Lookbook', 'Galle Face Hotel', 'photo', 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1100&q=85', 'tall', 'Editorial eveningwear series pairing heritage corridors with warm flash falloff.', 'Leica SL2-S · 35mm APO', 2026, FALSE, TRUE, 11),
  (12, 1, 4, 'nuwara-eliya-garden-vows', 'Highland Mist Vows', 'Nuwara Eliya Estate', 'photo', 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=1100&q=85', 'portrait', 'Intimate highland elopement framed by cypress gardens and morning mist.', 'Sony A1 · 50mm f/1.2 GM', 2025, FALSE, TRUE, 12)
ON DUPLICATE KEY UPDATE title = VALUES(title), image_url = VALUES(image_url);

-- Additional Approved Client Reviews
INSERT INTO reviews (id, package_id, reviewer_name, reviewer_role, reviewer_avatar_url, rating, headline, comment, event_label, is_featured, status) VALUES
  (4, 1, 'Shenali Perera', 'Architectural Principal, Studio SP', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80', 5, 'Refined, calm studio direction with zero stiff posing.', 'Our executive and studio editorial portraits felt effortless. The lighting and warm tonal grading gave our entire architectural practice a cohesive visual voice.', 'Atelier Portrait · Colombo 07', FALSE, 'approved'),
  (5, 2, 'Ashan & Nadia Samarasinghe', 'Kandy Heritage Celebration', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80', 5, 'The 48-hour sneak peek arrived before we even boarded our flight.', 'Every detail from our morning Poruwa ceremony to our candlelit dinner was preserved with remarkable honesty and warmth. Worth every single rupee.', 'Signature Wedding · 180 Guests', FALSE, 'approved')
ON DUPLICATE KEY UPDATE headline = VALUES(headline), comment = VALUES(comment);

-- Frequently Asked Questions
INSERT INTO faqs (category, question, answer, display_order, is_active) VALUES
  ('Bookings & Deposits', 'How far in advance should we reserve our wedding or event date?', 'We recommend reserving wedding and multi-day celebrations 6 to 12 months in advance, as we accept a strictly limited number of commissions per month. Portrait and commercial shoots can typically be scheduled 2 to 4 weeks ahead.', 1, TRUE),
  ('Bookings & Deposits', 'How much deposit is required to lock a date?', 'All signature collections require a 30% booking retainer upon order confirmation, with the remaining 70% balance settled 7 days prior to your shoot date or split according to your booking agreement.', 2, TRUE),
  ('Bookings & Deposits', 'Can we customize a package with extra hours or drone cinema?', 'Yes. Every photography and cinema package can be tailored with CAA-certified 4K aerial drone coverage, same-day reception edits, additional coverage hours, and handbound Italian linen albums.', 3, TRUE),
  ('Deliverables & Vault', 'When do we receive our finished photographs and cinema films?', 'Wedding and major event clients receive a curated 48-hour editorial sneak peek. Complete fine-art still galleries are delivered within 14 to 21 days, and 4K cinema feature films within 28 days.', 4, TRUE),
  ('Deliverables & Vault', 'How are our final photos and videos delivered?', 'Your entire collection is delivered via a private, PIN-protected FrameStudio online vault supporting instant full-resolution 4K downloads, favorite selection lists, and secure family sharing.', 5, TRUE),
  ('Production & Travel', 'Do you travel outside Colombo for destination weddings or resort shoots?', 'Yes. Our crews regularly film in Galle Fort, Weligama, Tangalle, Kandy, Ella, and internationally across South Asia and Europe. Outstation logistics are outlined transparently before confirmation.', 6, TRUE),
  ('Production & Travel', 'What happens in case of rain or unexpected schedule changes?', 'We scout covered architectural alternatives in advance for every outdoor shoot and bring weather-sealed cinema and lighting kits. If you need to reschedule, retainers transfer smoothly to available dates.', 7, TRUE),
  ('Policies & Payments', 'Which online payment methods do you accept?', 'Online booking deposits and balances are processed securely via PayHere supporting Visa, Mastercard, American Express, and Sri Lankan local bank/mobile wallets. We never store raw card details.', 8, TRUE)
ON DUPLICATE KEY UPDATE answer = VALUES(answer), category = VALUES(category), display_order = VALUES(display_order);
