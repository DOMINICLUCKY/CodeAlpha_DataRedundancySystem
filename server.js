const express = require('express');
const crypto = require('crypto');
const path = require('path');

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const database = [];
const hashStore = new Set();

function normalizeString(value = '') {
  return String(value)
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function normalizePayload(payload = {}) {
  return {
    title: normalizeString(payload.title),
    content: normalizeString(payload.content)
  };
}

function stableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }

  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(',')}}`;
  }

  return JSON.stringify(value);
}

function generateDataHash(payload) {
  const normalized = normalizePayload(payload);
  return crypto.createHash('sha256').update(stableStringify(normalized)).digest('hex');
}

function tokenizeText(record) {
  return `${record.title} ${record.content}`.split(/[^a-z0-9]+/i).filter(Boolean);
}

function similarityScore(left, right) {
  const leftTokens = new Set(tokenizeText(normalizePayload(left)));
  const rightTokens = new Set(tokenizeText(normalizePayload(right)));

  if (!leftTokens.size || !rightTokens.size) {
    return 0;
  }

  let overlap = 0;
  leftTokens.forEach((token) => {
    if (rightTokens.has(token)) {
      overlap += 1;
    }
  });

  const union = new Set([...leftTokens, ...rightTokens]).size;
  return Math.round((overlap / union) * 100);
}

function buildSubmission(body = {}) {
  const title = body.title || body.name || '';
  const content = body.content || body.payload || body.data || '';
  return {
    title: String(title),
    content: typeof content === 'string' ? content : stableStringify(content)
  };
}

function cleanRecords(records) {
  return records.map((record) => ({
    id: record.id,
    title: record.title,
    content: record.content,
    hash: record.hash,
    createdAt: record.createdAt
  }));
}

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/api/task1/data', (req, res) => {
  res.json({ success: true, count: database.length, data: cleanRecords(database) });
});

app.post('/api/task1/insert', (req, res) => {
  const submission = buildSubmission(req.body);
  if (!submission.title || !submission.content) {
    return res.status(400).json({ success: false, message: 'All fields are required.' });
  }

  const normalized = normalizePayload(submission);
  const hash = generateDataHash(submission);

  if (hashStore.has(hash)) {
    return res.status(409).json({
      success: false,
      message: 'Redundant record detected. Entry rejected by deduplication engine.'
    });
  }

  const record = {
    id: `REC-${Date.now()}`,
    ...normalized,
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

app.post('/api/data/analyze', (req, res) => {
  const submission = buildSubmission(req.body);
  if (!submission.title && !submission.content) {
    return res.status(400).json({ success: false, message: 'A title or payload is required for analysis.' });
  }

  if (!database.length) {
    return res.json({ success: true, matchPercent: 0, exactMatch: false, bestMatch: null, analyzedAgainst: 0 });
  }

  const analysisTarget = normalizePayload(submission);
  const scoredRecords = database.map((record) => ({
    ...record,
    matchPercent: similarityScore(analysisTarget, record)
  }));

  scoredRecords.sort((left, right) => right.matchPercent - left.matchPercent);
  const bestMatch = scoredRecords[0];

  res.json({
    success: true,
    matchPercent: bestMatch ? bestMatch.matchPercent : 0,
    exactMatch: bestMatch ? bestMatch.matchPercent === 100 : false,
    analyzedAgainst: database.length,
    bestMatch: bestMatch
      ? {
          id: bestMatch.id,
          title: bestMatch.title,
          content: bestMatch.content,
          hash: bestMatch.hash,
          matchPercent: bestMatch.matchPercent
        }
      : null
  });
});

app.get('/api/data/export', (req, res) => {
  const exportPayload = {
    exportedAt: new Date().toISOString(),
    count: database.length,
    records: cleanRecords(database)
  };

  res.setHeader('Content-Disposition', 'attachment; filename="codealpha-clean-records.json"');
  res.json(exportPayload);
});

module.exports = app;

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`Server listening at http://localhost:${PORT}`));
}
