import express from "express";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
app.use(express.json());

// __dirname for ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = path.join(__dirname, "db.json");

async function readDB() {
  try {
    const raw = await fs.readFile(DB_PATH, "utf-8");
    const data = JSON.parse(raw || "{}");
    if (!data.students) data.students = [];
    return data;
  } catch (err) {
    // if db.json missing, create it
    const init = { students: [] };
    await fs.writeFile(DB_PATH, JSON.stringify(init, null, 2), "utf-8");
    return init;
  }
}

async function writeDB(data) {
  await fs.writeFile(DB_PATH, JSON.stringify(data, null, 2), "utf-8");
}

// ✅ GET /students  (fetch all)
app.get("/students", async (req, res) => {
  const db = await readDB();
  return res.json({
    success: true,
    count: db.students.length,
    data: db.students,
  });
});

// ✅ POST /students (add new)
app.post("/students", async (req, res) => {
  const { name, course, year } = req.body;

  if (!name || !course || typeof year !== "number") {
    return res.status(400).json({
      success: false,
      message: "name, course and year (number) are required",
    });
  }

  const db = await readDB();
  const maxId = db.students.reduce((m, s) => Math.max(m, s.id || 0), 0);
  const newStudent = {
    id: maxId + 1,
    name,
    course,
    year,
  };

  db.students.push(newStudent);
  await writeDB(db);

  return res.status(201).json({
    success: true,
    message: "Student added successfully",
    data: newStudent,
  });
});

// ✅ PUT /students (update by id in body)
app.put("/students", async (req, res) => {
  const { id, name, course, year } = req.body;

  if (typeof id !== "number") {
    return res.status(400).json({
      success: false,
      message: "id (number) is required in body",
    });
  }

  const db = await readDB();
  const idx = db.students.findIndex((s) => s.id === id);

  if (idx === -1) {
    return res.status(404).json({
      success: false,
      message: `Student not found with id ${id}`,
    });
  }

  // Ensure at least one field is updated
  const noUpdates =
    typeof name === "undefined" &&
    typeof course === "undefined" &&
    typeof year === "undefined";

  if (noUpdates) {
    return res.status(400).json({
      success: false,
      message: "Provide at least one field to update: name/course/year",
    });
  }

  if (typeof year !== "undefined" && typeof year !== "number") {
    return res.status(400).json({
      success: false,
      message: "year must be a number",
    });
  }

  const updated = {
    ...db.students[idx],
    ...(typeof name !== "undefined" ? { name } : {}),
    ...(typeof course !== "undefined" ? { course } : {}),
    ...(typeof year !== "undefined" ? { year } : {}),
  };

  db.students[idx] = updated;
  await writeDB(db);

  return res.json({
    success: true,
    message: "Student updated successfully",
    data: updated,
  });
});

// ✅ DELETE /students/:id (delete by param id)
app.delete("/students/:id", async (req, res) => {
  const id = Number(req.params.id);

  if (Number.isNaN(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid id",
    });
  }

  const db = await readDB();
  const idx = db.students.findIndex((s) => s.id === id);

  if (idx === -1) {
    return res.status(404).json({
      success: false,
      message: `Student not found with id ${id}`,
    });
  }

  const deleted = db.students.splice(idx, 1)[0];
  await writeDB(db);

  return res.json({
    success: true,
    message: "Student deleted successfully",
    data: deleted,
  });
});

app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
