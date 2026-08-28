import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { addBatch, addFeedback, dismissCard, getStats, listCards, listFeedback, openDatabase, reorderBatchCards, resolveFeedback } from '../server/db.mjs';

let dir;
let db;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pheed-test-'));
  db = openDatabase(path.join(dir, 'pheed.sqlite'));
});

afterEach(() => {
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('database behavior', () => {
  it('adds a batch atomically and rejects duplicate canonical URLs', () => {
    const result = addBatch(db, {
      kind: 'fetch',
      request: 'fetch 2',
      cards: [
        { url: 'https://example.com/a?utm_source=x', title: 'A', description: 'First' },
        { url: 'https://example.com/a', title: 'A duplicate', description: 'Second' }
      ]
    });

    expect(result.accepted).toHaveLength(1);
    expect(result.rejected).toHaveLength(1);
    expect(listCards(db).map((card) => card.title)).toEqual(['A']);
  });

  it('rolls back the batch if a card cannot be registered as seen', () => {
    db.exec(`
      CREATE TRIGGER reject_seen
      BEFORE INSERT ON seen
      BEGIN
        SELECT RAISE(ABORT, 'seen insert failed');
      END
    `);

    expect(() => addBatch(db, {
      kind: 'fetch',
      cards: [{ url: 'https://example.com/atomic', title: 'Atomic', description: 'Must roll back.' }]
    })).toThrow('seen insert failed');

    expect(getStats(db)).toMatchObject({ batches: 0, cards: 0, seen: 0 });
  });

  it('stores feedback verbatim and resolves it later', () => {
    addBatch(db, {
      kind: 'fetch',
      cards: [{ url: 'https://example.com/b', title: 'B', description: 'Card' }]
    });
    const card = listCards(db)[0];
    addFeedback(db, card.id, '  holy shit yes, more of this  ');

    const unresolved = listFeedback(db, { unresolved: true });
    expect(unresolved[0].text).toBe('  holy shit yes, more of this  ');

    resolveFeedback(db, [unresolved[0].id]);
    expect(listFeedback(db, { unresolved: true })).toHaveLength(0);
  });

  it('rejects empty feedback and resolves requested ids atomically', () => {
    addBatch(db, {
      kind: 'fetch',
      cards: [{ url: 'https://example.com/feedback', title: 'Feedback', description: 'Context' }]
    });
    const card = listCards(db)[0];
    expect(() => addFeedback(db, card.id, '   ')).toThrow('feedback text is required');
    const first = addFeedback(db, card.id, 'first');
    addFeedback(db, card.id, 'second');

    expect(() => resolveFeedback(db, [first.id, 999999])).toThrow('not found');
    expect(listFeedback(db, { unresolved: true })).toHaveLength(2);
  });

  it('dismisses without deleting or creating feedback', () => {
    addBatch(db, {
      kind: 'fetch',
      cards: [{ url: 'https://example.com/c', title: 'C', description: 'Card' }]
    });
    dismissCard(db, listCards(db)[0].id);

    expect(listCards(db)).toHaveLength(0);
    expect(listCards(db, { includeDismissed: true })).toHaveLength(1);
    expect(listFeedback(db)).toHaveLength(0);
  });

  it('reorders a complete batch atomically', () => {
    addBatch(db, {
      kind: 'fetch',
      cards: [
        { url: 'https://example.com/one', title: 'One', description: 'First' },
        { url: 'https://example.com/two', title: 'Two', description: 'Second' },
        { url: 'https://example.com/three', title: 'Three', description: 'Third' }
      ]
    });
    const cards = listCards(db);

    reorderBatchCards(db, { batchId: cards[0].batch_id, cardIds: [cards[2].id, cards[0].id, cards[1].id] });

    expect(listCards(db).map((card) => card.title)).toEqual(['Three', 'One', 'Two']);
    expect(() => reorderBatchCards(db, {
      batchId: cards[0].batch_id,
      cardIds: [cards[0].id, cards[1].id]
    })).toThrow('every card');
    expect(listCards(db).map((card) => card.title)).toEqual(['Three', 'One', 'Two']);
  });
});
