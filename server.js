const express = require('express');
const crypto = require('crypto');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const database = [];
const hashStore = new Set();

function generateDataHash(data) {
  const normalized = JSON.stringify(data, Object.keys(data).sort()).toLowerCase().trim();
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/api/task1/data', (req, res) => {
  res.json({ success: true, count: database.length, data: database });
});

app.post('/api/task1/insert', (req, res) => {
  const { title, content } = req.body;
  if (!title || !content) {
    return res.status(400).json({ success: false, message: 'All fields are required.' });
  }

  const payload = { title, content };
  const hash = generateDataHash(payload);

  if (hashStore.has(hash)) {
    return res.status(409).json({
      success: false,
      message: 'Redundant record detected. Entry rejected by deduplication engine.'
    });
  }

  const record = {
    id: `REC-${Date.now()}`,
    ...payload,
    hash,
    createdAt: new Date().toISOString()
  };

  hashStore.add(hash);
  database.push(record);

  res.status(201).json({
    success: true,
    message: 'Data verified unique and appended to system.',
    data: record
  });
});

module.exports = app;

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`Server listening at http://localhost:${PORT}`));
}
