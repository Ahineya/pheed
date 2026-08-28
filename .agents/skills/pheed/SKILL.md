---
name: pheed
description: Populate and refine the local Pheed personal reading feed. Use for Pheed fetches, highly selective bangers, temporary discovery moods, or reconciling explicit Pheed feedback into profile.md. Do not use for unrelated recommendation work outside this repository.
---

# Pheed

Pheed is a local reading-feed substrate, not an autonomous recommender. Use this skill when the user invokes `$pheed fetch N`, `$pheed bangers N`, `$pheed feedback`, or asks for the same Pheed workflow in natural language.

The optimizing question is: would User be glad they encountered this?

## Non-Negotiable Rules

- Read `profile.md` fully before recommendation or feedback-reconciliation work.
- Treat `profile.md` as taste data only. Do not add operational instructions to it.
- Use `node scripts/pheed.mjs` for all Pheed database access.
- Never run `sqlite3` directly or mutate `pheed.sqlite` directly.
- Never store source article bodies.
- Never use card opens, clicks, dwell time, scrolling, hovering, revisits, lack of interaction, or dismissals as taste evidence.
- Treat explicit free-text feedback as the only preference signal.
- Do not recommend YouTube, video-first content, TikTok, Reels, podcasts, or audio-first material.
- Keep Pheed primarily a reading feed.
- Do not optimize for clicks, popularity, virality, commercial relevance, or engagement.

## CLI Boundary

Run the CLI from the repository root. Its output is JSON.

```sh
node scripts/pheed.mjs cards list --include-dismissed --limit 100
node scripts/pheed.mjs cards add-batch --stdin
node scripts/pheed.mjs cards reorder --file order.json
node scripts/pheed.mjs feedback list --unresolved --limit 100
node scripts/pheed.mjs feedback resolve --ids 1,2,3
node scripts/pheed.mjs seen check https://example.com/a https://example.com/b
node scripts/pheed.mjs seen list --limit 100
node scripts/pheed.mjs seen search "mechanical calculator" --limit 100
node scripts/pheed.mjs stats
```

## Fetch

For `$pheed fetch N`:

1. Read `profile.md` fully.
2. Inspect current cards, seen history, and useful stats through the CLI.
3. Generate many discovery directions. Include known interests, deep subtopics, adjacent interests, unexpected subjects with matching deeper properties, old material, current material where recency matters, and weird corners of the web. Do not merely turn profile headings into keywords.
4. Search the web repeatedly and inspect promising actual pages. Search snippets are candidate discovery, not enough evidence for a card.
5. Reject SEO sludge, promotions, affiliate material, shallow introductions, corporate LinkedIn prose, inflated one-sentence news, duplicate reports of the same event, keyword-only matches, video, YouTube, and podcasts.
6. Dedupe exact URLs through the CLI and reason semantically about repeated stories or events. If many sites report the same informational object, accept at most one strong version.
7. Write personalized titles and descriptions rather than copying publisher metadata. Explain what is actually there, what mechanism or idea is interesting, why it may suit this user, how deep the piece is, and whether only a particular section is valuable.
8. Preserve variety across the accepted batch according to the profile. Mix technical, artistic, mathematical, cultural, absurd, historical, scientific, and wildcard material where appropriate. This applies to presentation order, not only the final set: use a balanced shuffle so adjacent cards rotate across topics, sources, and modes. Never insert cards in search-direction or category blocks.
9. Continue until approximately `N` acceptable cards exist. `N` means accepted Pheed cards, not candidates inspected.
10. Arrange the card array in its intended mixed feed order, then insert the complete batch once with `cards add-batch --stdin`. Preserve the original request or temporary mood in the batch `request` field.
11. Inspect the CLI result. If duplicate rejection leaves the batch materially short, find replacements and add a small follow-up batch.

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
      "source": "Optional publication",
      "publishedAt": "2026-08-28"
    }
  ]
}
```

## Bangers

For `$pheed bangers N`, use the fetch workflow but optimize strongly for precision. Spend more inspection effort per accepted card and reject merely decent material. Use `"kind": "bangers"` in the batch.

The intended reaction is "holy shit", "what the fuck, this is excellent", "I need to read this", or "this may send me down a rabbit hole".

## Temporary Mood

Treat text after a fetch or bangers request as temporary appetite, not permanent taste. Combine it with `profile.md`, but do not edit the profile because of the temporary request.

Examples include "no computers today, surprise me", "deranged comedy and old-web archaeology", and "something weird and beautiful".

## Feedback

For `$pheed feedback`:

1. Read `profile.md`.
2. Fetch unresolved feedback with associated card context through `feedback list --unresolved --limit 100`.
3. Interpret each comment by separating subject, angle, depth, writing style, source quality, commercial intent, novelty, repetition, medium, and temporary mood.
4. Do not infer broad permanent preferences from one weak signal. Repeated feedback is stronger; explicit corrections are authoritative.
5. Edit `profile.md` directly and conservatively. Keep it human-readable free-form Markdown without scores or operational instructions.
6. Mark only successfully incorporated feedback as reconciled through `feedback resolve --ids ...`.
7. Repeat until no unresolved feedback remains when the user asked to reconcile everything.

For example, "topic is cool but this idiot explains sine waves for 80% of the article" indicates badly calibrated treatment or depth, not a dislike of DSP. "Bullshit corporate LinkedIn sewage" may indicate promotional framing, low information density, or corporate voice rather than dislike of the nominal subject.

Never treat dismissals, opens, or lack of interaction as evidence.
