-- ============================================================
-- FrameStudio Curated Sample Data Seed
-- Idempotent inserts using ON DUPLICATE KEY UPDATE
-- ============================================================

SET NAMES utf8mb4;

-- 1. Public CMS & Studio Settings
INSERT INTO settings (setting_key, setting_group, setting_value, value_type, is_public) VALUES
  ('studio_name', 'brand', 'FrameStudio', 'string', TRUE),
  ('studio_tagline', 'brand', 'Cinema & Still Photography Atelier', 'string', TRUE),
  ('hero_headline', 'homepage', 'Timeless Stories, Captured in Light & Motion.', 'string', TRUE),
  ('hero_subheadline', 'homepage', 'Editorial wedding photography, 4K cinema films, luxury portraits, and bespoke brand visuals crafted across Sri Lanka and destination venues worldwide.', 'string', TRUE),
  ('studio_email', 'contact', 'concierge@framestudio.lk', 'string', TRUE),
  ('studio_phone', 'contact', '+94 11 284 9200', 'string', TRUE),
  ('studio_address', 'contact', '42 Ward Place, Cinnamon Gardens, Colombo 07', 'string', TRUE),
  ('default_currency', 'commerce', 'LKR', 'string', TRUE),
  ('default_deposit_percent', 'commerce', '30', 'number', TRUE)
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);

-- 2. Photographers & Cinematographers
INSERT INTO photographers (id, slug, display_name, title, specialty, bio, years_experience, portrait_url, instagram_handle, awards_summary, is_featured, is_active, display_order) VALUES
  (1, 'aryan-wickramasinghe', 'Aryan Wickramasinghe', 'Founder & Principal Editorial Photographer', 'photography', 'Specializing in natural-light fine art weddings and Vogue-inspired editorial portraiture across heritage estates and coastal sanctuaries.', 11, 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=900&q=85', '@aryan.frames', 'AsiaWPA Gold Medalist 2024', TRUE, TRUE, 1),
  (2, 'maya-senanayake', 'Maya Senanayake', 'Director of Cinematography', 'videography', 'Crafting anamorphic 4K wedding films and luxury brand documentaries driven by ambient sound design and unhurried storytelling.', 9, 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&q=85', '@mayasen.cinema', 'South Asia Film Craft Honoree', TRUE, TRUE, 2),
  (3, 'devon-perera', 'Devon Perera', 'Senior Commercial & Fashion Photographer', 'photography', 'Architectural precision meets warm editorial lighting for high-fashion lookbooks, luxury hospitality, and studio portraits.', 8, 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=900&q=85', '@devon.atelier', 'Featured in Harper''s Bazaar Asia', TRUE, TRUE, 3),
  (4, 'nadia-fernando', 'Nadia Fernando', 'Lead Documentary & Aerial Filmmaker', 'hybrid', 'Licensed aerial cinematographer and candid documentary storyteller capturing destination elopements and architectural landscapes.', 7, 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=900&q=85', '@nadia.motion', 'CAA Certified Drone Pilot', TRUE, TRUE, 4)
ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), bio = VALUES(bio);

-- 3. Portfolio Categories
INSERT INTO portfolio_categories (id, slug, name, description, cover_image_url, display_order, is_active) VALUES
  (1, 'weddings', 'Weddings', 'Intimate ceremonies, grand heritage celebrations, and editorial bridal portraits.', 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1000&q=85', 1, TRUE),
  (2, 'cinema', 'Cinema Films', '4K anamorphic storytelling with curated music licensing and live vows.', 'https://images.unsplash.com/photo-1518135714426-c18f5ffb6f4d?auto=format&fit=crop&w=1000&q=85', 2, TRUE),
  (3, 'editorial', 'Editorial & Fashion', 'Studio portraiture, luxury fashion campaigns, and magazine lookbooks.', 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1000&q=85', 3, TRUE),
  (4, 'commercial', 'Luxury Brands', 'Architectural resorts, fine dining, and bespoke product campaigns.', 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=85', 4, TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- 4. Portfolio Items
INSERT INTO portfolio_items (id, category_id, photographer_id, slug, title, location, media_type, image_url, aspect_ratio, caption, camera_gear, shot_year, is_featured, is_active, display_order) VALUES
  (1, 1, 1, 'galle-fort-twilight-vows', 'Twilight Vows at Galle Fort', 'Galle Fort, Sri Lanka', 'photo', 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1100&q=85', 'tall', 'Golden-hour ceremony framed against 17th-century coral stone ramparts.', 'Leica SL2-S · 50mm Summilux', 2026, TRUE, TRUE, 1),
  (2, 3, 3, 'ivory-silk-atelier-series', 'The Ivory Silk Atelier', 'Colombo 07 Studio', 'photo', 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1100&q=85', 'portrait', 'Sculpted studio chiaroscuro portrait for Autumn Bridal Couture.', 'Hasselblad X2D 100C · 90mm', 2026, TRUE, TRUE, 2),
  (3, 2, 2, 'ella-mist-elopement-film', 'Above the Tea Mist — Short Film', 'Nine Arch Highlands, Ella', 'video', 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1100&q=85', 'landscape', '4K 24fps anamorphic highlight film captured at dawn over misty valleys.', 'RED Komodo 6K · Atlas Orion', 2026, TRUE, TRUE, 3),
  (4, 1, 1, 'monsoon-courtyard-reception', 'Candlelit Courtyard Reception', 'Tintagel Colombo', 'photo', 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1100&q=85', 'portrait', 'Warm tungsten candleglow and documentary champagne toasts.', 'Sony A1 · 35mm f/1.4 GM', 2025, TRUE, TRUE, 4),
  (5, 4, 3, 'cliffside-pavilion-architecture', 'Cliffside Pavilion Resonance', 'Weligama Coast', 'photo', 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1100&q=85', 'landscape', 'Architectural hospitality commission at blue hour.', 'Canon EOS R5 · TS-E 24mm', 2026, TRUE, TRUE, 5),
  (6, 3, 4, 'noir-evening-portrait', 'Noir & Champagne Study', 'Bentota Heritage Villa', 'photo', 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1100&q=85', 'tall', 'Editorial portrait balancing warm shadow contrast and medium-format grain.', 'Sony A7R V · 85mm f/1.4 GM', 2026, TRUE, TRUE, 6),
  (7, 2, 2, 'oceanfront-cinema-sangeet', 'Rhythms by the Indian Ocean', 'Tangalle Bay', 'video', 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1100&q=85', 'square', 'Multi-cam gimbal and aerial cinema coverage of a three-day celebration.', 'Sony FX6 · DJI Inspire 3', 2025, TRUE, TRUE, 7),
  (8, 1, 1, 'kandy-royal-botanical-walk', 'Morning Solitude in Peradeniya', 'Kandy Royal Gardens', 'photo', 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=1100&q=85', 'portrait', 'Unhurried couple editorial beneath century-old rain trees.', 'Leica Q3 · 28mm Summilux', 2026, TRUE, TRUE, 8)
ON DUPLICATE KEY UPDATE title = VALUES(title), image_url = VALUES(image_url);

-- 5. Packages
INSERT INTO packages (id, slug, name, tagline, service_type, category, description, base_price, currency, deposit_percentage, duration_hours, deliverables_summary, turnaround_days, cover_image_url, is_featured, is_popular, is_active, display_order) VALUES
  (1, 'atelier-portrait-session', 'Atelier Portrait & Editorial', 'Curated studio or golden-hour location portraiture', 'photography', 'Portrait & Editorial', 'Designed for couples, engagements, executive portraits, and intimate editorial stories. Includes wardrobe styling guidance, tethered previews, and bespoke fine-art retouching.', 85000.00, 'LKR', 30.00, 3.0, '75+ Fine-Art Retouched Stills · Private Online Vault', 7, 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=85', TRUE, FALSE, TRUE, 1),
  (2, 'signature-wedding-collection', 'Signature Wedding Collection', 'Full-day documentary & editorial wedding photography', 'photography', 'Weddings', 'Our flagship photography experience with two senior photographers capturing every quiet glance, architectural detail, and late-night celebration in timeless filmic color.', 295000.00, 'LKR', 30.00, 10.0, '600+ Curated Stills · Fine-Art Heirloom Album · 48h Sneak Peek', 21, 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=85', TRUE, TRUE, TRUE, 2),
  (3, 'cinema-auteur-film', 'Auteur 4K Cinema Film', 'Anamorphic storytelling with 4K aerials & live audio', 'videography', 'Cinema Films', 'Dual cinema-camera coverage on Sony FX6 & RED bodies with wireless lapel audio for vows and speeches, drone sequences, and custom theatrical color grading.', 265000.00, 'LKR', 30.00, 10.0, '8–10 Min Feature Film · 90s Social Teaser · Full Ceremony Cut', 28, 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=900&q=85', TRUE, FALSE, TRUE, 3),
  (4, 'grand-lumiere-combo', 'Grand Lumiere Photo + Cinema', 'Complete visual direction for premier celebrations', 'combo', 'Complete Coverage', 'Unified creative direction combining two senior photographers, two cinematographers, aerial drone coverage, and coordinated post-production color science.', 510000.00, 'LKR', 30.00, 12.0, '850+ Stills · 12 Min 4K Feature · Same-Week Preview · Luxury Box', 28, 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=85', FALSE, FALSE, TRUE, 4)
ON DUPLICATE KEY UPDATE name = VALUES(name), base_price = VALUES(base_price);

-- 6. Package Features
INSERT INTO package_features (package_id, feature_text, is_highlighted, display_order) VALUES
  (1, '1 Lead Editorial Photographer (3 hours)', TRUE, 1),
  (1, 'Studio lighting setup or 1 outdoor location', FALSE, 2),
  (1, '75 high-resolution colour-graded images', TRUE, 3),
  (1, 'Private PIN-protected digital gallery (12 months)', FALSE, 4),
  (1, 'Pre-shoot creative moodboard consultation', FALSE, 5),

  (2, '2 Senior Photographers (up to 10 hours)', TRUE, 1),
  (2, '600+ individually colour-graded photographs', TRUE, 2),
  (2, '48-hour editorial sneak-peek gallery (25 frames)', TRUE, 3),
  (2, '12x12 Italian Linen Heirloom Photo Album (40 spreads)', FALSE, 4),
  (2, 'Private 4K download vault with guest sharing controls', FALSE, 5),

  (3, '2 Cinematographers shooting 4K 10-bit RAW/Log', TRUE, 1),
  (3, 'Licensed 4K Aerial Drone cinematography', TRUE, 2),
  (3, '8–10 min Cinematic Feature + 90 sec vertical reel', TRUE, 3),
  (3, 'Dual-system crystal-clear vow & toast audio recording', FALSE, 4),
  (3, 'Licensed orchestral & ambient soundtrack stems', FALSE, 5),

  (4, '4-person synchronized Photo & Cinema team (12 hours)', TRUE, 1),
  (4, '850+ Stills + 12 min 4K Feature Film + Teaser', TRUE, 2),
  (4, 'Complimentary Engagement Portrait Session', TRUE, 3),
  (4, 'Bespoke Walnut & Brass Archival Print Box', FALSE, 4)
ON DUPLICATE KEY UPDATE feature_text = VALUES(feature_text);

-- 7. Add-ons
INSERT INTO add_ons (id, slug, name, description, service_scope, price, currency, is_quantity_allowed, max_quantity, is_active, display_order) VALUES
  (1, 'aerial-drone-coverage', '4K Aerial Drone Sequence', 'CAA-certified aerial photography and sweeping cinema establishing shots.', 'all', 45000.00, 'LKR', FALSE, 1, TRUE, 1),
  (2, 'same-day-edit-film', 'Same-Day Reception Edit', 'Edited 3-minute cinema highlight premiered live during your evening reception.', 'videography', 85000.00, 'LKR', FALSE, 1, TRUE, 2),
  (3, 'extra-coverage-hour', 'Additional Hour of Coverage', 'Extend your photography and/or cinema crew by one full hour.', 'all', 28000.00, 'LKR', TRUE, 4, TRUE, 3),
  (4, 'italian-linen-album', 'Bespoke Italian Linen Album', 'Handbound lay-flat archival album in champagne linen with gold foil debossing.', 'photography', 65000.00, 'LKR', TRUE, 3, TRUE, 4)
ON DUPLICATE KEY UPDATE name = VALUES(name), price = VALUES(price);

-- 8. Approved Testimonials / Reviews
INSERT INTO reviews (id, package_id, reviewer_name, reviewer_role, reviewer_avatar_url, rating, headline, comment, event_label, is_featured, status) VALUES
  (1, 2, 'Kaveesha & Damian Rodrigo', 'Galle Fort Destination Wedding', 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=300&q=80', 5, 'Every frame looks like a still from a European art film.', 'Aryan and Maya blended seamlessly into our wedding weekend. When our private gallery arrived, we relived every quiet emotion we thought no one had noticed.', 'Wedding · 220 Guests', TRUE, 'approved'),
  (2, 3, 'Tarini Jayawardena', 'Creative Director, Ceylon Botanics', 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=300&q=80', 5, 'Unmatched light control and effortless commercial direction.', 'FrameStudio delivered our global resort launch campaign ahead of schedule. Their architectural precision and warm color palette elevated our entire brand identity.', 'Brand Campaign · Weligama', TRUE, 'approved'),
  (3, 4, 'Rohan & Claire De Silva', 'Colombo Heritage Reception', 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=300&q=80', 5, 'The same-day cinema edit left our entire ballroom speechless.', 'Having both photography and cinema under one unified creative studio meant zero friction on the day. The 4K feature film still brings tears to our parents'' eyes.', 'Photo + Cinema · Colombo 07', TRUE, 'approved')
ON DUPLICATE KEY UPDATE headline = VALUES(headline), comment = VALUES(comment);

-- 9. Sample Availability Calendar Entries (Demonstrating realistic booked slots)
INSERT INTO availability (photographer_id, date_slot, time_period, status, reason) VALUES
  (1, DATE_ADD(CURDATE(), INTERVAL 14 DAY), 'full_day', 'booked', 'Confirmed Wedding Commission'),
  (2, DATE_ADD(CURDATE(), INTERVAL 14 DAY), 'full_day', 'booked', 'Confirmed Cinema Commission'),
  (3, DATE_ADD(CURDATE(), INTERVAL 21 DAY), 'full_day', 'blocked', 'Commercial Resort Shoot - Tangalle')
ON DUPLICATE KEY UPDATE status = VALUES(status);
