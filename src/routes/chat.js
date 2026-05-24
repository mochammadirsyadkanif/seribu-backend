import { Router } from "express";
import pool from "../db/pool.js";

const router = Router();

// ── GET /api/chat/history?user_id= ───────────────────────────────────────────
router.get("/history", async (req, res, next) => {
  try {
    const { user_id } = req.query;
    if (!user_id) {
      const e = new Error("user_id wajib diisi"); e.status = 400; throw e;
    }
    const result = await pool.query(
      `SELECT id, title, emotion, created_at, updated_at, message_count
       FROM chat_conversations WHERE user_id=$1 ORDER BY updated_at DESC`,
      [user_id]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) { next(err); }
});

// ── GET /api/chat/history/:convoId?user_id= ───────────────────────────────────
router.get("/history/:convoId", async (req, res, next) => {
  try {
    const { user_id } = req.query;
    if (!user_id) {
      const e = new Error("user_id wajib diisi"); e.status = 400; throw e;
    }
    const convo = await pool.query(
      "SELECT * FROM chat_conversations WHERE id=$1 AND user_id=$2",
      [req.params.convoId, user_id]
    );
    if (convo.rows.length === 0) {
      const e = new Error("Percakapan tidak ditemukan"); e.status = 404; throw e;
    }
    const msgs = await pool.query(
      "SELECT * FROM chat_messages WHERE conversation_id=$1 ORDER BY created_at ASC",
      [req.params.convoId]
    );
    res.json({ success: true, data: { ...convo.rows[0], messages: msgs.rows } });
  } catch (err) { next(err); }
});

// ── POST /api/chat/history ────────────────────────────────────────────────────
router.post("/history", async (req, res, next) => {
  try {
    const { user_id, title = "Percakapan Baru" } = req.body;
    if (!user_id) {
      const e = new Error("user_id wajib diisi"); e.status = 400; throw e;
    }
    const result = await pool.query(
      `INSERT INTO chat_conversations (user_id, title, emotion, message_count)
       VALUES ($1, $2, 'neutral', 0) RETURNING *`,
      [user_id, title]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
});

// ── POST /api/chat/history/:convoId/messages ──────────────────────────────────
router.post("/history/:convoId/messages", async (req, res, next) => {
  try {
    const { user_id, role, text, emotion } = req.body;

    if (!user_id || !role || !text) {
      const e = new Error("user_id, role, text wajib"); e.status = 400; throw e;
    }
    if (!["user", "bot"].includes(role)) {
      const e = new Error("role harus 'user' atau 'bot'"); e.status = 400; throw e;
    }

    const convo = await pool.query(
      "SELECT * FROM chat_conversations WHERE id=$1 AND user_id=$2",
      [req.params.convoId, user_id]
    );
    if (convo.rows.length === 0) {
      const e = new Error("Percakapan tidak ditemukan"); e.status = 404; throw e;
    }
    const c = convo.rows[0];

    const msg = await pool.query(
      "INSERT INTO chat_messages (conversation_id, role, text, emotion) VALUES ($1,$2,$3,$4) RETURNING *",
      [req.params.convoId, role, text, emotion || null]
    );

    // Update conversation metadata
    const sets = ["message_count = message_count + 1", "updated_at = NOW()"];
    const vals = [];
    let idx = 1;

    if (emotion) {
      sets.push(`emotion = $${idx++}`);
      vals.push(emotion);
    }
    if (c.message_count === 0 && role === "user") {
      sets.push(`title = $${idx++}`);
      vals.push(text.slice(0, 50) + (text.length > 50 ? "..." : ""));
    }

    vals.push(req.params.convoId);
    await pool.query(
      `UPDATE chat_conversations SET ${sets.join(", ")} WHERE id = $${idx}`,
      vals
    );

    res.status(201).json({ success: true, data: msg.rows[0] });
  } catch (err) { next(err); }
});

// ── PATCH /api/chat/history/:convoId ─────────────────────────────────────────
// BUG FIX: original code had variable shadowing with `i` causing wrong param count
router.patch("/history/:convoId", async (req, res, next) => {
  try {
    const { user_id, title, emotion } = req.body;
    if (!user_id) {
      const e = new Error("user_id wajib"); e.status = 400; throw e;
    }

    const sets = ["updated_at = NOW()"];
    const vals = [];
    let idx = 1;

    if (title)   { sets.push(`title = $${idx++}`);   vals.push(title); }
    if (emotion) { sets.push(`emotion = $${idx++}`); vals.push(emotion); }

    // convoId and user_id appended last
    vals.push(req.params.convoId);
    vals.push(user_id);

    const result = await pool.query(
      `UPDATE chat_conversations
       SET ${sets.join(", ")}
       WHERE id = $${idx++} AND user_id = $${idx}
       RETURNING *`,
      vals
    );

    if (result.rows.length === 0) {
      const e = new Error("Percakapan tidak ditemukan"); e.status = 404; throw e;
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
});

// ── DELETE /api/chat/history/:convoId?user_id= ────────────────────────────────
router.delete("/history/:convoId", async (req, res, next) => {
  try {
    const { user_id } = req.query;
    if (!user_id) {
      const e = new Error("user_id wajib"); e.status = 400; throw e;
    }
    // CASCADE will handle chat_messages, but explicit delete is safer
    await pool.query("DELETE FROM chat_messages WHERE conversation_id=$1", [req.params.convoId]);
    const result = await pool.query(
      "DELETE FROM chat_conversations WHERE id=$1 AND user_id=$2 RETURNING id",
      [req.params.convoId, user_id]
    );
    if (result.rows.length === 0) {
      const e = new Error("Percakapan tidak ditemukan"); e.status = 404; throw e;
    }
    res.json({ success: true, message: "Percakapan dihapus" });
  } catch (err) { next(err); }
});

// ── DELETE /api/chat/history?user_id= (hapus semua percakapan user) ───────────
router.delete("/history", async (req, res, next) => {
  try {
    const { user_id } = req.query;
    if (!user_id) {
      const e = new Error("user_id wajib"); e.status = 400; throw e;
    }
    // Get all conversation IDs for this user
    const convos = await pool.query(
      "SELECT id FROM chat_conversations WHERE user_id=$1",
      [user_id]
    );
    const ids = convos.rows.map((r) => r.id);
    if (ids.length > 0) {
      await pool.query("DELETE FROM chat_messages WHERE conversation_id = ANY($1)", [ids]);
      await pool.query("DELETE FROM chat_conversations WHERE user_id=$1", [user_id]);
    }
    res.json({ success: true, message: `${ids.length} percakapan dihapus` });
  } catch (err) { next(err); }
});

export default router;
