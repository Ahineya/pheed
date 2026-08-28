import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { addBatch, openDatabase } from '../server/db.mjs';

const root = path.resolve(import.meta.dirname, '..');
let dir;
let dbPath;
let db;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pheed-cli-test-'));
  dbPath = path.join(dir, 'pheed.sqlite');
  db = openDatabase(dbPath);
  addBatch(db, {
    kind: 'fetch',
    cards: [{ url: 'https://example.com/mechanical', title: 'Mechanical calculator', description: 'Gears.' }]
  });
});

afterEach(() => {
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('CLI', () => {
  it('uses a useful default limit when --limit is omitted', () => {
    const output = runCli('cards', 'list');
    expect(output.cards).toHaveLength(1);
  });

  it('keeps --limit out of positional seen-search text', () => {
    const output = runCli('seen', 'search', 'mechanical calculator', '--limit', '5');
    expect(output.seen).toHaveLength(1);
  });

  it('reorders a batch from a JSON file', () => {
    const cards = runCli('cards', 'list').cards;
    const inputPath = path.join(dir, 'order.json');
    fs.writeFileSync(inputPath, JSON.stringify({
      batchId: cards[0].batch_id,
      cardIds: cards.map((card) => card.id)
    }));

    const output = runCli('cards', 'reorder', '--file', inputPath);
    expect(output).toMatchObject({ batchId: cards[0].batch_id, reordered: 1 });
  });
});

function runCli(...args) {
  const stdout = execFileSync(process.execPath, ['scripts/pheed.mjs', ...args], {
    cwd: root,
    env: { ...process.env, PHEED_DB_PATH: dbPath },
    encoding: 'utf8'
  });
  return JSON.parse(stdout);
}
