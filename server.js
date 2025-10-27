// server.js
const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
const DATA_DIR = path.join(__dirname, 'data');
const STUDENTS_FILE = path.join(DATA_DIR, 'students.json');

app.use(express.json());
// Allow any origin for development. In production restrict to your frontend origin.
app.use(cors({ origin: true, credentials: true }));

// Ensure data directory and students file exist
async function ensureDataFile() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    try {
      await fs.access(STUDENTS_FILE);
    } catch (err) {
      // If missing, create with empty array
      await fs.writeFile(STUDENTS_FILE, JSON.stringify([], null, 2));
    }
  } catch (err) {
    console.error('Error ensuring data file:', err);
    throw err;
  }
}

async function readStudents() {
  try {
    const raw = await fs.readFile(STUDENTS_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    // If corrupted or unreadable, reset to empty array to keep API alive
    console.error('Error reading students file:', err);
    await fs.writeFile(STUDENTS_FILE, JSON.stringify([], null, 2));
    return [];
  }
}

async function writeStudents(arr) {
  await fs.writeFile(STUDENTS_FILE, JSON.stringify(arr, null, 2));
}

// GET /api/students
app.get('/api/students', async (req, res) => {
  try {
    await ensureDataFile();
    const students = await readStudents();
    res.json(students);
  } catch (err) {
    res.status(500).json({ error: 'Unable to read students.' });
  }
});

// POST /api/students
app.post('/api/students', async (req, res) => {
  try {
    await ensureDataFile();
    const { name, age, course, year, status } = req.body;

    // Validation
    if (!name || typeof name !== 'string' || name.trim() === '') {
      return res.status(400).json({ error: 'Name is required and cannot be blank.' });
    }
    if (!course || typeof course !== 'string' || course.trim() === '') {
      return res.status(400).json({ error: 'Course is required and cannot be blank.' });
    }
    if (!year || typeof year !== 'string' || year.trim() === '') {
      return res.status(400).json({ error: 'Year is required and cannot be blank.' });
    }
    const ageNum = Number(age);
    if (age === undefined || Number.isNaN(ageNum) || ageNum <= 0) {
      return res.status(400).json({ error: 'Age is required and must be a number greater than 0.' });
    }

    const students = await readStudents();

    const newStudent = {
      id: uuidv4(),
      name: name.trim(),
      age: ageNum,
      course: course.trim(),
      year: year.trim(),
      status: status && typeof status === 'string' ? status : 'active',
      createdAt: new Date().toISOString()
    };

    students.push(newStudent);
    await writeStudents(students);

    res.status(201).json(newStudent);
  } catch (err) {
    console.error('Error adding student:', err);
    res.status(500).json({ error: 'Unable to add student.' });
  }
});

// Root health check
app.get('/', (req, res) => res.send('Student API is running'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
