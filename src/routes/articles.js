import { Router } from "express";
import pool from "../db/pool.js";
import { requireSuperAdmin } from "../middleware/auth.js";

const router = Router();

// ── PUBLIC ────────────────────────────────────────────────────────────────────

// GET /api/articles
router.get("/", async (req, res, next) => {
  try {
    const { category, search, limit = 10, page = 1 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const conditions = [];
    const values = [];
    let idx = 1;

    if (category && category !== "semua") {
      conditions.push(`category = $${idx++}`);
      values.push(category);
    }
    if (search) {
      conditions.push(`(title ILIKE $${idx} OR excerpt ILIKE $${idx})`);
      values.push(`%${search}%`);
      idx++;
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const countRes = await pool.query(`SELECT COUNT(*) FROM articles ${where}`, values);
    const total = parseInt(countRes.rows[0].count);

    const dataRes = await pool.query(
      `SELECT id, title, excerpt, category, tag, tag_bg, tag_color,
              emoji, read_time, date, author, author_role, image
       FROM articles ${where}
       ORDER BY created_at DESC
       LIMIT $${idx++} OFFSET $${idx++}`,
      [...values, Number(limit), offset]
    );

    res.json({
      success: true,
      data: dataRes.rows,
      meta: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (err) { next(err); }
});

// GET /api/articles/categories
router.get("/categories", async (req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT DISTINCT category, tag, tag_bg, tag_color FROM articles ORDER BY category"
    );
    res.json({ success: true, data: result.rows });
  } catch (err) { next(err); }
});

// GET /api/articles/:id
router.get("/:id", async (req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT * FROM articles WHERE id = $1",
      [req.params.id]
    );
    if (result.rows.length === 0) {
      const err = new Error("Artikel tidak ditemukan"); err.status = 404; throw err;
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
});

// ── SUPERADMIN ONLY ───────────────────────────────────────────────────────────

// POST /api/articles
router.post("/", requireSuperAdmin, async (req, res, next) => {
  try {
    const {
      title, excerpt, category, tag, tag_bg, tag_color,
      emoji, read_time, date, author, author_role,
      image, hero_image, content,
    } = req.body;

    if (!title || !category) {
      const err = new Error("title dan category wajib diisi"); err.status = 400; throw err;
    }

    const result = await pool.query(
      `INSERT INTO articles
         (title, excerpt, category, tag, tag_bg, tag_color, emoji,
          read_time, date, author, author_role, image, hero_image, content)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING *`,
      [
        title, excerpt, category, tag, tag_bg, tag_color, emoji,
        read_time, date, author, author_role, image, hero_image,
        content ? JSON.stringify(content) : null,
      ]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
});

// PATCH /api/articles/:id
router.patch("/:id", requireSuperAdmin, async (req, res, next) => {
  try {
    const allowed = [
      "title","excerpt","category","tag","tag_bg","tag_color",
      "emoji","read_time","date","author","author_role",
      "image","hero_image","content",
    ];
    const fields = [];
    const values = [];
    let idx = 1;

    allowed.forEach((k) => {
      if (req.body[k] !== undefined) {
        fields.push(`${k} = $${idx++}`);
        values.push(k === "content" ? JSON.stringify(req.body[k]) : req.body[k]);
      }
    });

    if (fields.length === 0) {
      return res.status(400).json({ success: false, message: "Tidak ada field yang diupdate" });
    }

    values.push(req.params.id);
    const result = await pool.query(
      `UPDATE articles SET ${fields.join(", ")} WHERE id = $${idx} RETURNING *`,
      values
    );
    res.json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
});

// DELETE /api/articles/:id
router.delete("/:id", requireSuperAdmin, async (req, res, next) => {
  try {
    await pool.query("DELETE FROM articles WHERE id = $1", [req.params.id]);
    res.json({ success: true, message: "Artikel dihapus" });
  } catch (err) { next(err); }
});

export default router;
