# Pheed

[Human-readable HOWTO](HOWTO.md)
Everything after this was LLM-generated.

Pheed is a local personal reading feed. It is deliberately not an autonomous recommender system.

The intelligence lives in an external coding agent such as Codex, Claude Code, or Cursor. Pheed provides durable state and a pleasant human interface around that.

Pheed optimizes for one question:

> Would user be glad he encountered this?

It does not optimize for engagement, clicks, dwell time, popularity, virality, commercial relevance, or likelihood of opening.

Pheed does not infer preference from clicks or opens. Opening a card sends no event to the server and records nothing. Dismissing a card only removes it from the visible feed; it is not negative feedback. Keeping a card is not positive feedback.

The only meaningful preference signal is explicit natural-language feedback written by the user.

## Setup

```sh
npm install
```

## Development

```sh
npm run dev
```

Open the Vite URL shown in the terminal. The API runs locally on port `4174`.

By default, the feed is at:

```text
http://localhost:5173
```

## Production

```sh
npm run build
npm start
```

The production Node process serves both the built SPA and the API.

Open:

```text
http://localhost:4174
```

## Database

Pheed uses one local SQLite database at:

```text
pheed.sqlite
```

Override the location with:

```sh
PHEED_DB_PATH=/path/to/pheed.sqlite npm start
```

SQLite is configured with WAL mode, foreign keys, and a busy timeout. No database daemon is required.

## CLI

Agents should use the CLI for all database access:

```sh
node scripts/pheed.mjs cards list --limit 100
node scripts/pheed.mjs cards add-batch --stdin
node scripts/pheed.mjs cards add-batch --file batch.json
node scripts/pheed.mjs cards reorder --file order.json
node scripts/pheed.mjs cards dismiss 12
node scripts/pheed.mjs feedback add 12 --text "holy shit yes, more of this"
node scripts/pheed.mjs feedback list --unresolved --limit 100
node scripts/pheed.mjs feedback resolve --ids 1,2,3
node scripts/pheed.mjs seen check https://example.com/a https://example.com/b
node scripts/pheed.mjs seen list --limit 100
node scripts/pheed.mjs seen search "mechanical calculator"
node scripts/pheed.mjs stats
```

All CLI output is JSON.

Batch input:

```json
{
  "kind": "fetch",
  "request": "fetch 100",
  "cards": [
    {
      "url": "https://example.com/article",
      "storyKey": "optional semantic dedupe key",
      "originalTitle": "Optional source title",
      "title": "Personalized Pheed title",
      "description": "Personalized description",
      "source": "Optional source",
      "publishedAt": "2026-08-28"
    }
  ]
}
```

The CLI canonicalizes URLs, rejects already-seen canonical URLs, transactionally creates a batch, inserts accepted cards, registers accepted cards as seen, preserves batch order, and reports accepted and rejected cards. Agents should submit a balanced, shuffled order that rotates topics and sources instead of grouping discovery categories together. Existing batches can be repaired with `cards reorder` using `{ "batchId": 1, "cardIds": [3, 1, 2] }`.

## Using the Feed

Click a card's title or description to open its source in a new tab. Pheed sends no click or open event.

For each card:

- `Save feedback` stores the textarea verbatim and keeps the card.
- `Save + dismiss` stores the textarea, then removes the card from the feed.
- `Dismiss` removes the card without creating taste evidence.

Use `Load more` at the end of a large feed.

## Agent Population

The repository skill lives at:

```text
.agents/skills/pheed/SKILL.md
```

Codex discovers repository skills from `.agents/skills` when the task is opened at this project root. No separate installation is needed. If `pheed` does not appear in the skill selector after an update, restart Codex.

In Codex, explicitly invoke it with:

```text
$pheed fetch 100
```

```text
$pheed bangers 10
```

```text
$pheed fetch 100
I'm in the mood for deranged comedy, memes and weird internet archaeology.
```

The agent should read `profile.md`, inspect state through the CLI, search and inspect real pages, reject garbage aggressively, generate personalized card copy, and insert one batch through the CLI.

For agents that do not support Codex's `$skill` mention syntax, point them at `.agents/skills/pheed/SKILL.md` and ask for the same workflow in natural language, such as `Pheed fetch 100`.

## Feedback Reconciliation

Use:

```text
$pheed feedback
```

The agent should read unresolved feedback through the CLI, inspect associated card context, update `profile.md` conservatively, then mark reconciled feedback through the CLI.

Feedback text is stored verbatim. Pheed does not classify it, score it, or automatically mutate `profile.md`.
