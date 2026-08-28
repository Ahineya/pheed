#!/usr/bin/env node
import fs from 'node:fs';
import { addBatch, addFeedback, checkSeen, dismissCard, getStats, listCards, listFeedback, listSeen, openDatabase, reorderBatchCards, resolveFeedback } from '../server/db.mjs';

const args = process.argv.slice(2);
const db = openDatabase();

try {
  const [group, command] = args;
  let output;

  if (group === 'cards' && command === 'list') {
    output = { cards: listCards(db, { includeDismissed: hasFlag('--include-dismissed'), limit: numberFlag('--limit', 100) }) };
  } else if (group === 'cards' && command === 'add-batch') {
    output = addBatch(db, await readJsonInput());
  } else if (group === 'cards' && command === 'reorder') {
    output = reorderBatchCards(db, await readJsonInput());
  } else if (group === 'cards' && command === 'dismiss') {
    output = { card: dismissCard(db, requiredNumberArg(2, 'card id')) };
  } else if (group === 'feedback' && command === 'add') {
    output = { feedback: addFeedback(db, requiredNumberArg(2, 'card id'), textArg()) };
  } else if (group === 'feedback' && command === 'list') {
    output = { feedback: listFeedback(db, { unresolved: hasFlag('--unresolved'), limit: numberFlag('--limit', 100) }) };
  } else if (group === 'feedback' && command === 'resolve') {
    output = { resolved: resolveFeedback(db, idsArg()) };
  } else if (group === 'seen' && command === 'check') {
    output = { results: checkSeen(db, urlsArg()) };
  } else if (group === 'seen' && (command === 'list' || command === 'search')) {
    output = { seen: listSeen(db, { search: command === 'search' ? searchArg() : valueFlag('--query'), limit: numberFlag('--limit', 100) }) };
  } else if (group === 'stats') {
    output = getStats(db);
  } else {
    printHelp();
    process.exit(group ? 1 : 0);
  }

  console.log(JSON.stringify(output, null, 2));
} catch (error) {
  console.error(JSON.stringify({ error: error.message }, null, 2));
  process.exit(1);
} finally {
  db.close();
}

async function readJsonInput() {
  const file = valueFlag('--file');
  if (file) {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  }
  if (hasFlag('--stdin')) {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }
  throw new Error('provide --stdin or --file');
}

function hasFlag(flag) {
  return args.includes(flag);
}

function valueFlag(flag) {
  const index = args.indexOf(flag);
  return index === -1 ? null : args[index + 1];
}

function numberFlag(flag, fallback) {
  const raw = valueFlag(flag);
  if (raw === null) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${flag} must be a positive integer`);
  }
  return value;
}

function requiredNumberArg(index, label) {
  const value = Number(args[index]);
  if (!Number.isFinite(value)) throw new Error(`${label} is required`);
  return value;
}

function textArg() {
  const text = valueFlag('--text');
  if (!text) throw new Error('--text is required');
  return text;
}

function idsArg() {
  const ids = valueFlag('--ids')?.split(',').map((id) => Number(id.trim())).filter(Number.isInteger);
  if (!ids?.length) throw new Error('--ids is required');
  return ids;
}

function urlsArg() {
  const viaFlag = valueFlag('--urls');
  const urls = viaFlag ? viaFlag.split(',').map((url) => url.trim()).filter(Boolean) : args.slice(2);
  if (!urls.length) throw new Error('at least one URL is required');
  return urls;
}

function searchArg() {
  const query = valueFlag('--query');
  if (query) return query;
  const limitIndex = args.indexOf('--limit');
  const positional = args.slice(2, limitIndex === -1 ? undefined : limitIndex);
  return positional.join(' ');
}

function printHelp() {
  console.log(`Pheed CLI

Usage:
  node scripts/pheed.mjs cards list [--include-dismissed] [--limit N]
  node scripts/pheed.mjs cards add-batch --stdin
  node scripts/pheed.mjs cards add-batch --file batch.json
  node scripts/pheed.mjs cards reorder --stdin
  node scripts/pheed.mjs cards reorder --file order.json
  node scripts/pheed.mjs cards dismiss CARD_ID
  node scripts/pheed.mjs feedback add CARD_ID --text "verbatim feedback"
  node scripts/pheed.mjs feedback list [--unresolved] [--limit N]
  node scripts/pheed.mjs feedback resolve --ids 1,2,3
  node scripts/pheed.mjs seen check URL [URL...]
  node scripts/pheed.mjs seen list [--limit N]
  node scripts/pheed.mjs seen search "query" [--limit N]
  node scripts/pheed.mjs stats
`);
}
