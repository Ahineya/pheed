import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { addFeedback, addFeedbackAndDismiss, dismissCard, getStats, listCards, openDatabase } from './db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

export function createApp({ db = openDatabase() } = {}) {
  const app = express();
  app.locals.db = db;
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/cards', (req, res, next) => {
    try {
      const limit = clampNumber(req.query.limit, 1, 100, 50);
      const offset = clampNumber(req.query.offset, 0, 1000000, 0);
      res.json({ cards: listCards(db, { limit, offset }) });
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/stats', (_req, res, next) => {
    try {
      res.json(getStats(db));
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/cards/:id/feedback', (req, res, next) => {
    try {
      const cardId = Number(req.params.id);
      if (req.body?.dismiss) {
        res.status(201).json(addFeedbackAndDismiss(db, cardId, req.body?.text));
      } else {
        res.status(201).json({ feedback: addFeedback(db, cardId, req.body?.text) });
      }
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/cards/:id/dismiss', (req, res, next) => {
    try {
      res.json({ card: dismissCard(db, Number(req.params.id)) });
    } catch (error) {
      next(error);
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const dist = path.join(root, 'dist');
    app.use(express.static(dist));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((error, _req, res, _next) => {
    res.status(error.message?.includes('not found') ? 404 : 400).json({ error: error.message || 'request failed' });
  });

  return app;
}

function clampNumber(value, min, max, fallback) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(parsed)));
}
