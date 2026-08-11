# CodeAlpha Data Redundancy System

Standalone Task 1 project for SHA-256 based deduplication, similarity analysis, and clean record export.

## Run Locally

```bash
npm install
npm start
```

Open `http://localhost:3000`.

## Features

- Normalized SHA-256 hashing for title/content payloads
- Similarity analysis endpoint at `/api/data/analyze`
- JSON export endpoint at `/api/data/export`
- Offline localStorage fallback in the UI
- CSV export from the dashboard

## Deployment

This folder is ready to deploy as an isolated Vercel Node project. `vercel.json` already points to `server.js`.