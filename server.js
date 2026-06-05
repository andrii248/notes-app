const express = require("express");
const path = require("path");
const fs = require("fs");
const { Pool } = require("pg");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, "data.json");

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

const usePostgres = !!process.env.DATABASE_URL;
let pool = null;

if (usePostgres) {
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl:
      process.env.NODE_ENV === "production"
        ? { rejectUnauthorized: false }
        : false,
  });
}

function readLocalNotes() {
  if (!fs.existsSync(DATA_FILE)) return [];
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8") || "[]");
}

function writeLocalNotes(notes) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(notes, null, 2));
}

async function initDb() {
  if (!usePostgres) {
    if (!fs.existsSync(DATA_FILE)) writeLocalNotes([]);
    return;
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS notes (
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      content TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

app.get("/api/health", async (req, res) => {
  try {
    if (usePostgres) await pool.query("SELECT 1");

    res.json({
      status: "ok",
      storage: usePostgres ? "postgresql" : "local-json",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
});

app.get("/api/notes", async (req, res) => {
  try {
    if (usePostgres) {
      const result = await pool.query(
        "SELECT * FROM notes ORDER BY created_at DESC",
      );
      return res.json(result.rows);
    }

    const notes = readLocalNotes().sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at),
    );

    return res.json(notes);
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch notes" });
  }
});

app.post("/api/notes", async (req, res) => {
  const { title, content } = req.body;

  if (!title?.trim() || !content?.trim()) {
    return res.status(400).json({
      message: "Title and content are required",
    });
  }

  try {
    if (usePostgres) {
      const result = await pool.query(
        "INSERT INTO notes (title, content) VALUES ($1, $2) RETURNING *",
        [title.trim(), content.trim()],
      );

      return res.status(201).json(result.rows[0]);
    }

    const notes = readLocalNotes();

    const newNote = {
      id: Date.now(),
      title: title.trim(),
      content: content.trim(),
      created_at: new Date().toISOString(),
    };

    notes.unshift(newNote);
    writeLocalNotes(notes);

    return res.status(201).json(newNote);
  } catch (error) {
    return res.status(500).json({ message: "Failed to create note" });
  }
});

app.delete("/api/notes/:id", async (req, res) => {
  const { id } = req.params;

  try {
    if (usePostgres) {
      await pool.query("DELETE FROM notes WHERE id = $1", [id]);
      return res.json({ message: "Note deleted" });
    }

    const notes = readLocalNotes();
    const filtered = notes.filter((note) => String(note.id) !== String(id));
    writeLocalNotes(filtered);

    return res.json({ message: "Note deleted" });
  } catch (error) {
    return res.status(500).json({ message: "Failed to delete note" });
  }
});

app.use((req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
      console.log(
        `Storage mode: ${usePostgres ? "PostgreSQL" : "local JSON fallback"}`,
      );
    });
  })
  .catch((err) => {
    console.error("Startup error:", err.message);
    process.exit(1);
  });
