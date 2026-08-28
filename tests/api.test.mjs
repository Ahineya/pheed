import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../server/app.mjs';
import { addBatch, listFeedback, openDatabase } from '../server/db.mjs';

let dir;
let db;
let app;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pheed-api-test-'));
  db = openDatabase(path.join(dir, 'pheed.sqlite'));
  app = createApp({ db });
});

afterEach(() => {
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('API', () => {
  it('keeps a card after feedback and stores the text verbatim', async () => {
    addBatch(db, {
      kind: 'fetch',
      cards: [{ url: 'https://example.com/keep', title: 'Keep this', description: 'Worth attention.' }]
    });

    const feed = await request(app).get('/api/cards').expect(200);
    expect(feed.body.cards).toHaveLength(1);

    await request(app)
      .post(`/api/cards/${feed.body.cards[0].id}/feedback`)
      .send({ text: '  holy shit yes, more of this  ' })
      .expect(201);

    expect(listFeedback(db, { unresolved: true })[0].text).toBe('  holy shit yes, more of this  ');
    const after = await request(app).get('/api/cards').expect(200);
    expect(after.body.cards).toHaveLength(1);
  });

  it('stores feedback and dismisses the card in one request', async () => {
    addBatch(db, {
      kind: 'fetch',
      cards: [{ url: 'https://example.com/dismiss', title: 'Dismiss this', description: 'Not worth attention.' }]
    });
    const feed = await request(app).get('/api/cards').expect(200);

    await request(app)
      .post(`/api/cards/${feed.body.cards[0].id}/feedback`)
      .send({ text: 'bullshit corporate linkedin sewage', dismiss: true })
      .expect(201);

    expect(listFeedback(db, { unresolved: true })[0].text).toBe('bullshit corporate linkedin sewage');
    const after = await request(app).get('/api/cards').expect(200);
    expect(after.body.cards).toHaveLength(0);
  });

  it('paginates active cards and rejects whitespace-only feedback', async () => {
    addBatch(db, {
      kind: 'fetch',
      cards: [
        { url: 'https://example.com/one', title: 'One', description: 'First.' },
        { url: 'https://example.com/two', title: 'Two', description: 'Second.' }
      ]
    });

    const first = await request(app).get('/api/cards?limit=1&offset=0').expect(200);
    const second = await request(app).get('/api/cards?limit=1&offset=1').expect(200);
    expect(first.body.cards[0].title).toBe('One');
    expect(second.body.cards[0].title).toBe('Two');

    await request(app)
      .post(`/api/cards/${first.body.cards[0].id}/feedback`)
      .send({ text: '   ' })
      .expect(400);
    expect(listFeedback(db)).toHaveLength(0);
  });
});
