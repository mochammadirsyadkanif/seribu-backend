-- ============================================================
--  SeribuCerita — PostgreSQL Schema
--  Railway: otomatis dijalankan via DATABASE_URL
--  Lokal  : psql -U postgres -d seribucerita -f schema.sql
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── SUPERADMINS ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS superadmins (
  id             BIGSERIAL    PRIMARY KEY,
  username       TEXT         NOT NULL UNIQUE,
  password_hash  TEXT         NOT NULL,
  last_login     TIMESTAMPTZ,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ============================================================
-- SUPERADMIN DEFAULT:
--   username : superadmin
--   password : Admin@1234   ← GANTI setelah login pertama!
--
-- Hash dibuat dengan bcrypt rounds=10 untuk "Admin@1234"
-- (bukan "password" — hash lama di repo salah)
-- ============================================================
INSERT INTO superadmins (username, password_hash) VALUES
  ('superadmin', '$2b$10$rQYkMrqDMQBUbMwp8H0b0eCz7GzXhZcH2w6H/jJX0LtqnKuqLUwfS')
ON CONFLICT (username) DO NOTHING;

-- ─── ARTICLES ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS articles (
  id          BIGSERIAL    PRIMARY KEY,
  title       TEXT         NOT NULL,
  excerpt     TEXT,
  category    TEXT         NOT NULL,
  tag         TEXT,
  tag_bg      TEXT,
  tag_color   TEXT,
  emoji       TEXT,
  read_time   TEXT,
  date        TEXT,
  author      TEXT,
  author_role TEXT,
  image       TEXT,
  hero_image  TEXT,
  content     JSONB,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── CHAT CONVERSATIONS ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS chat_conversations (
  id            TEXT         PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  user_id       TEXT         NOT NULL,
  title         TEXT         NOT NULL DEFAULT 'Percakapan Baru',
  emotion       TEXT         NOT NULL DEFAULT 'neutral',
  message_count INTEGER      NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_convos_user_id ON chat_conversations (user_id);

-- ─── CHAT MESSAGES ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS chat_messages (
  id               BIGSERIAL    PRIMARY KEY,
  conversation_id  TEXT         NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
  role             TEXT         NOT NULL CHECK (role IN ('user','bot')),
  text             TEXT         NOT NULL,
  emotion          TEXT,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_convo_id ON chat_messages (conversation_id);

-- ─── SEED ARTIKEL ────────────────────────────────────────────────────────────
INSERT INTO articles (title, excerpt, category, tag, tag_bg, tag_color, emoji, read_time, date, author, author_role, image, hero_image, content) VALUES
(
  '5 Cara Mengelola Stres Sehari-hari Melalui Kesadaran Penuh',
  'Temukan bagaimana jeda kecil yang disengaja sepanjang hari dapat mengubah respons stres dan membawa ketenangan yang lebih dalam.',
  'kesadaran','Kesadaran Penuh','rgba(203,233,224,0.50)','#314C46','🧘','5 menit',
  '12 Oktober 2024','Dr. Amira Santoso','Psikolog Klinis',
  'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=700&h=400&fit=crop&q=80',
  'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=720&h=400&fit=crop&q=80',
  '[{"type":"paragraph","text":"Di dunia kita yang serba cepat, kita sering menyamakan kemajuan dengan intensitas. Kita mendorong lebih keras, bergerak lebih cepat, dan mengharapkan hasil yang langsung. Namun, penyembuhan sejati sering kali berasal dari melambat."},{"type":"quote","text":"Kesadaran bukan tentang menghilangkan pikiran, melainkan tentang mengamatinya tanpa terjebak di dalamnya."},{"type":"heading","text":"Menemukan Irama Anda"},{"type":"paragraph","text":"Mulailah dengan pilihan kecil yang sadar. Daripada mengambil ponsel pertama kali di pagi hari, cobalah bernapas dalam selama lima menit dan rasakan kehadiran tubuhmu."}]'
),
(
  'Menciptakan Tempat Suci untuk Tidur: Panduan Utama',
  'Ubah lingkungan kamar tidur Anda menjadi surga untuk istirahat yang dalam dan restoratif setiap malam.',
  'tidur','Tidur','rgba(234,221,255,0.50)','#665C7C','🌙','6 menit',
  '08 Oktober 2024','Novia Lestari, M.Psi','Konselor Kesehatan Mental',
  'https://images.unsplash.com/photo-1631157769375-dc2e8b7c3b2e?w=700&h=400&fit=crop&q=80',
  'https://images.unsplash.com/photo-1631157769375-dc2e8b7c3b2e?w=720&h=400&fit=crop&q=80',
  '[{"type":"paragraph","text":"Kualitas tidur kita secara langsung mempengaruhi kesehatan mental, emosional, dan fisik. Namun banyak dari kita mengabaikan pentingnya menciptakan lingkungan yang benar-benar mendukung istirahat yang dalam."},{"type":"quote","text":"Tidur yang berkualitas bukan kemewahan, itu adalah fondasi dari kesehatan mental yang baik."},{"type":"heading","text":"Ritual Malam yang Menenangkan"},{"type":"paragraph","text":"Ciptakan rutinitas malam yang konsisten: matikan layar 1 jam sebelum tidur, mandi air hangat, dan baca buku fisik."}]'
),
(
  'Seni Mendengarkan Aktif dalam Percakapan yang Bermakna',
  'Pelajari keterampilan komunikasi dasar untuk menumbuhkan empati dan koneksi yang lebih dalam dalam hubungan Anda.',
  'hubungan','Hubungan','#E1E3E2','#191C1C','❤️','5 menit',
  '01 Oktober 2024','Latifah Nurazizah, S.Psi','Psikolog',
  'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=700&h=400&fit=crop&q=80',
  'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=720&h=400&fit=crop&q=80',
  '[{"type":"paragraph","text":"Mendengarkan aktif adalah salah satu keterampilan komunikasi yang paling kuat namun paling sering diabaikan."},{"type":"quote","text":"Mendengarkan adalah bentuk cinta yang paling murni yang dapat kita berikan kepada orang lain."},{"type":"heading","text":"Teknik Mendengarkan Aktif"},{"type":"paragraph","text":"Hadirkan diri sepenuhnya: jauhkan ponsel, buat kontak mata, dan arahkan tubuh ke arah lawan bicara."}]'
),
(
  'Mengenali Tanda-tanda Burnout Sebelum Terlambat',
  'Burnout bukan sekadar kelelahan biasa. Pelajari cara mengenali sinyal awal dan langkah nyata untuk memulihkan energi mental Anda.',
  'stress','Stres','rgba(255,237,213,0.70)','#92400e','🔥','7 menit',
  '20 September 2024','Dr. Amira Santoso','Psikolog Klinis',
  'https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=700&h=400&fit=crop&q=80',
  'https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=720&h=400&fit=crop&q=80',
  '[{"type":"paragraph","text":"Burnout adalah kondisi kelelahan fisik dan emosional akibat stres kronis yang tidak tertangani, terutama di lingkungan kerja. Ini bukan kelemahan karakter."},{"type":"quote","text":"Burnout terjadi saat kita mencoba memberi lebih dari yang kita miliki, terlalu lama, tanpa mengisi ulang diri sendiri."},{"type":"heading","text":"Tanda-tanda Burnout yang Sering Diabaikan"},{"type":"paragraph","text":"Mudah tersinggung, sulit berkonsentrasi, kehilangan motivasi untuk hal yang dulu kamu sukai, dan merasa hampa meski sudah beristirahat."}]'
)
ON CONFLICT DO NOTHING;
