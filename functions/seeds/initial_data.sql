INSERT INTO packages (code, name, name_bn, price_bdt, was_price_bdt, email_count, folder_count, sort_order)
VALUES
  ('newbie',       'Newbie',       '১ লাখ ইমেইল',  99,  2500, 100000, 1,  1),
  ('standard',     'Standard',     '৫ লাখ ইমেইল',  299, 5000, 500000, 5,  2),
  ('professional', 'Professional', '১০ লাখ ইমেইল', 499, 10000, 1000000, 10, 3)
ON CONFLICT (code) DO UPDATE SET
  price_bdt = EXCLUDED.price_bdt,
  was_price_bdt = EXCLUDED.was_price_bdt,
  email_count = EXCLUDED.email_count,
  folder_count = EXCLUDED.folder_count;

INSERT INTO folders (code, status, email_count) VALUES
  ('CFBD01','available',100000), ('CFBD02','available',100000),
  ('CFBD03','available',100000), ('CFBD04','available',100000),
  ('CFBD05','available',100000), ('CFBD06','available',100000),
  ('CFBD07','available',100000), ('CFBD08','available',100000),
  ('CFBD09','available',100000), ('CFBD10','available',100000),
  ('CFBD11','available',100000), ('CFBD12','available',100000),
  ('CFBD13','available',100000), ('CFBD14','available',100000),
  ('CFBD15','available',100000), ('CFBD16','available',100000),
  ('CFBD17','available',100000), ('CFBD18','available',100000),
  ('CFBD19','available',100000), ('CFBD20','available',100000),
  ('CFBD21','available',100000), ('CFBD22','available',100000),
  ('CFBD23','available',100000), ('CFBD24','available',100000),
  ('CFBD25','available',100000), ('CFBD26','available',100000),
  ('CFBD27','available',100000), ('CFBD28','available',100000),
  ('CFBD29','available',100000), ('CFBD30','available',100000),
  ('CFBD31','coming_soon',100000), ('CFBD32','coming_soon',100000),
  ('CFBD33','coming_soon',100000), ('CFBD34','coming_soon',100000),
  ('CFBD35','coming_soon',100000), ('CFBD36','coming_soon',100000),
  ('CFBD37','coming_soon',100000), ('CFBD38','coming_soon',100000),
  ('CFBD39','coming_soon',100000), ('CFBD40','coming_soon',100000)
ON CONFLICT (code) DO NOTHING;

INSERT INTO promo_codes (code, discount_percent) VALUES
  ('EID25', 25), ('NEW10', 10), ('PUBLIC50', 50)
ON CONFLICT (code) DO NOTHING;

-- Popular Fiverr / Upwork freelance niches. Customer picks one before pricing.
-- Used purely for branding + dashboard organization; folder pool is shared.
INSERT INTO niches (slug, name_en, name_bn, icon, group_label, sort_order) VALUES
  ('logo-design',           'Logo Design',           'লোগো ডিজাইন',          '🎨', 'Design',  10),
  ('thumbnail-design',      'Thumbnail Design',      'থাম্বনেইল ডিজাইন',      '🖼️', 'Design',  20),
  ('uiux-design',           'UI/UX Design',          'UI/UX ডিজাইন',         '✏️', 'Design',  30),
  ('social-media-design',   'Social Media Design',   'Social Media ডিজাইন', '📱', 'Design',  40),
  ('poster-banner-design',  'Poster & Banner Design','পোস্টার ও ব্যানার',     '🪧', 'Design',  50),
  ('graphics-design',       'Graphics Design',       'গ্রাফিক্স ডিজাইন',      '🎨', 'Design',  60),

  ('video-editing',         'Video Editing',         'ভিডিও এডিটিং',          '🎬', 'Video',   110),
  ('youtube-video-editing', 'YouTube Video Editing', 'YouTube এডিটিং',      '▶️', 'Video',   120),
  ('shorts-reels-editing',  'Shorts & Reels Editing','Shorts & Reels',     '🎞️', 'Video',   130),
  ('tiktok-video-editing',  'TikTok Video Editing',  'TikTok এডিটিং',       '🎵', 'Video',   140),
  ('podcast-editing',       'Podcast Editing',       'পডকাস্ট এডিটিং',        '🎙️', 'Video',   150),
  ('ai-video-creation',     'AI Video Creation',     'AI ভিডিও',             '🤖', 'Video',   160),

  ('seo',                   'SEO',                   'SEO',                '📈', 'Marketing', 210),
  ('youtube-seo',           'YouTube SEO',           'YouTube SEO',        '🔍', 'Marketing', 220),

  ('wordpress-website',     'WordPress Website',     'WordPress ওয়েবসাইট',  '🌐', 'Web',     310),
  ('ecommerce-website',     'E-commerce Website',    'E-commerce ওয়েবসাইট', '🛒', 'Web',     320),
  ('dropshipping-website',  'Dropshipping Website',  'Dropshipping সাইট',  '📦', 'Web',     330),
  ('website-development',   'Website Development',   'ওয়েবসাইট ডেভেলপমেন্ট', '💻', 'Web',     340)
ON CONFLICT (slug) DO UPDATE SET
  name_en     = EXCLUDED.name_en,
  name_bn     = EXCLUDED.name_bn,
  icon        = EXCLUDED.icon,
  group_label = EXCLUDED.group_label,
  sort_order  = EXCLUDED.sort_order;
