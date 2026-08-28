import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { canonicalizeUrl } from './canonicalize.mjs';

const root = process.cwd();
const migrationsDir = path.join(root, 'migrations');

export function getDbPath() {
  return process.env.PHEED_DB_PATH || path.join(root, 'pheed.sqlite');
}

export function openDatabase(dbPath = getDbPath()) {
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  migrate(db);
  db.pragma('optimize');
  return db;
}

function migrate(db) {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT (datetime(\'now\')))');
  const applied = new Set(db.prepare('SELECT name FROM schema_migrations').all().map((row) => row.name));
  const files = fs.readdirSync(migrationsDir).filter((name) => name.endsWith('.sql')).sort();

  const apply = db.transaction((name, sql) => {
    db.exec(sql);
    db.prepare('INSERT INTO schema_migrations (name) VALUES (?)').run(name);
  });

  for (const name of files) {
    if (!applied.has(name)) {
      apply(name, fs.readFileSync(path.join(migrationsDir, name), 'utf8'));
    }
  }
}

export function listCards(db, { includeDismissed = false, limit = 50, offset = 0 } = {}) {
  const where = includeDismissed ? '' : 'WHERE c.dismissed_at IS NULL';
  return db.prepare(`
    SELECT c.*, b.kind AS batch_kind, b.request AS batch_request, b.created_at AS batch_created_at
    FROM cards c
    JOIN batches b ON b.id = c.batch_id
    ${where}
    ORDER BY b.created_at DESC, b.id DESC, c.batch_position ASC
    LIMIT ? OFFSET ?
  `).all(limit, offset);
}

export function reorderBatchCards(db, input) {
  const batchId = Number(input?.batchId ?? input?.batch_id);
  const cardIds = input?.cardIds ?? input?.card_ids;

  if (!Number.isInteger(batchId) || batchId < 1) {
    throw new Error('batchId must be a positive integer');
  }
  if (!Array.isArray(cardIds) || cardIds.length === 0) {
    throw new Error('cardIds array is required');
  }
  if (cardIds.some((id) => !Number.isInteger(id) || id < 1)) {
    throw new Error('cardIds must contain positive integers');
  }
  if (new Set(cardIds).size !== cardIds.length) {
    throw new Error('cardIds must not contain duplicates');
  }

  const existing = db.prepare('SELECT id FROM cards WHERE batch_id = ? ORDER BY batch_position ASC').all(batchId).map((row) => row.id);
  if (existing.length === 0) {
    throw new Error(`batch ${batchId} not found or has no cards`);
  }
  if (cardIds.length !== existing.length || existing.some((id) => !cardIds.includes(id))) {
    throw new Error('cardIds must contain every card in the batch exactly once');
  }

  const update = db.prepare('UPDATE cards SET batch_position = ? WHERE id = ? AND batch_id = ?');
  const tx = db.transaction(() => {
    cardIds.forEach((cardId, index) => update.run(index + 1, cardId, batchId));
    return { batchId, reordered: cardIds.length, cardIds };
  });
  return tx();
}

export function getStats(db) {
  const one = (sql) => db.prepare(sql).get().count;
  return {
    batches: one('SELECT count(*) AS count FROM batches'),
    cards: one('SELECT count(*) AS count FROM cards'),
    activeCards: one('SELECT count(*) AS count FROM cards WHERE dismissed_at IS NULL'),
    dismissedCards: one('SELECT count(*) AS count FROM cards WHERE dismissed_at IS NOT NULL'),
    seen: one('SELECT count(*) AS count FROM seen'),
    feedback: one('SELECT count(*) AS count FROM feedback'),
    unresolvedFeedback: one('SELECT count(*) AS count FROM feedback WHERE reconciled_at IS NULL')
  };
}

export function addFeedback(db, cardId, text) {
  if (typeof text !== 'string' || !text.trim()) {
    throw new Error('feedback text is required');
  }
  const card = db.prepare('SELECT id FROM cards WHERE id = ?').get(cardId);
  if (!card) {
    throw new Error(`card ${cardId} not found`);
  }
  const result = db.prepare('INSERT INTO feedback (card_id, text) VALUES (?, ?)').run(cardId, text);
  return db.prepare('SELECT * FROM feedback WHERE id = ?').get(result.lastInsertRowid);
}

export function addFeedbackAndDismiss(db, cardId, text) {
  return db.transaction(() => {
    const feedback = addFeedback(db, cardId, text);
    const card = dismissCard(db, cardId);
    return { feedback, card };
  })();
}

export function dismissCard(db, cardId) {
  const result = db.prepare('UPDATE cards SET dismissed_at = COALESCE(dismissed_at, datetime(\'now\')) WHERE id = ?').run(cardId);
  if (result.changes === 0) {
    throw new Error(`card ${cardId} not found`);
  }
  return db.prepare('SELECT * FROM cards WHERE id = ?').get(cardId);
}

export function listFeedback(db, { unresolved = false, limit = 100 } = {}) {
  const where = unresolved ? 'WHERE f.reconciled_at IS NULL' : '';
  return db.prepare(`
    SELECT
      f.*,
      c.url,
      c.canonical_url,
      c.story_key,
      c.title AS card_title,
      c.description AS card_description,
      c.source,
      c.published_at
    FROM feedback f
    JOIN cards c ON c.id = f.card_id
    ${where}
    ORDER BY f.created_at ASC, f.id ASC
    LIMIT ?
  `).all(limit);
}

export function resolveFeedback(db, ids) {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new Error('at least one feedback id is required');
  }
  const feedbackIds = [...new Set(ids)];
  if (feedbackIds.some((id) => !Number.isInteger(id) || id < 1)) {
    throw new Error('feedback ids must be positive integers');
  }
  const update = db.prepare('UPDATE feedback SET reconciled_at = COALESCE(reconciled_at, datetime(\'now\')) WHERE id = ?');
  const tx = db.transaction(() => feedbackIds.map((id) => {
    const changes = update.run(id).changes;
    if (changes === 0) throw new Error(`feedback ${id} not found`);
    return { id, changes };
  }));
  return tx();
}

export function listSeen(db, { search, limit = 100 } = {}) {
  if (search) {
    const term = `%${search}%`;
    return db.prepare(`
      SELECT * FROM seen
      WHERE canonical_url LIKE ? OR title LIKE ? OR story_key LIKE ?
      ORDER BY first_seen_at DESC
      LIMIT ?
    `).all(term, term, term, limit);
  }
  return db.prepare('SELECT * FROM seen ORDER BY first_seen_at DESC LIMIT ?').all(limit);
}

export function checkSeen(db, urls) {
  const stmt = db.prepare('SELECT * FROM seen WHERE canonical_url = ?');
  return urls.map((url) => {
    const canonicalUrl = canonicalizeUrl(url);
    return { url, canonicalUrl, seen: Boolean(stmt.get(canonicalUrl)) };
  });
}

export function addBatch(db, input) {
  if (!input || typeof input !== 'object') {
    throw new Error('batch input must be an object');
  }
  const cards = Array.isArray(input.cards) ? input.cards : [];
  if (!cards.length) {
    throw new Error('cards array is required');
  }

  const rejected = [];
  const candidates = [];
  const inputUrls = new Set();

  cards.forEach((card, index) => {
    try {
      const canonicalUrl = canonicalizeUrl(card.url);
      const title = String(card.title || '').trim();
      const description = String(card.description || '').trim();

      if (!title || !description) {
        rejected.push({ index, url: card.url, reason: 'missing title or description' });
      } else if (inputUrls.has(canonicalUrl)) {
        rejected.push({ index, url: card.url, canonicalUrl, reason: 'duplicate canonical_url' });
      } else {
        inputUrls.add(canonicalUrl);
        candidates.push({ card, index, canonicalUrl, title, description });
      }
    } catch (error) {
      rejected.push({ index, url: card?.url, reason: error.message });
    }
  });

  const insertBatch = db.prepare('INSERT INTO batches (kind, request) VALUES (?, ?)');
  const insertCard = db.prepare(`
    INSERT INTO cards (
      batch_id, batch_position, url, canonical_url, story_key, original_title,
      title, description, source, published_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertSeen = db.prepare(`
    INSERT INTO seen (canonical_url, story_key, title)
    VALUES (?, ?, ?)
  `);
  const seenByUrl = db.prepare('SELECT canonical_url FROM seen WHERE canonical_url = ?');
  const cardByUrl = db.prepare('SELECT canonical_url FROM cards WHERE canonical_url = ?');

  const tx = db.transaction(() => {
    const batch = insertBatch.run(input.kind || 'custom', input.request || null);
    const accepted = [];

    for (const candidate of candidates) {
      const { card, index, canonicalUrl, title, description } = candidate;
      if (seenByUrl.get(canonicalUrl) || cardByUrl.get(canonicalUrl)) {
        rejected.push({ index, url: card.url, canonicalUrl, reason: 'duplicate canonical_url' });
        continue;
      }

      const row = insertCard.run(
        batch.lastInsertRowid,
        index + 1,
        card.url,
        canonicalUrl,
        card.storyKey || card.story_key || null,
        card.originalTitle || card.original_title || null,
        title,
        description,
        card.source || null,
        card.publishedAt || card.published_at || null
      );
      insertSeen.run(canonicalUrl, card.storyKey || card.story_key || null, title);
      accepted.push({ index, id: row.lastInsertRowid, canonicalUrl });
    }

    rejected.sort((a, b) => a.index - b.index);
    return { batchId: batch.lastInsertRowid, accepted, rejected };
  });

  return tx();
}
