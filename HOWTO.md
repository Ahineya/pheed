# How to use Pheed

LLM-translated from Ukrainian, sorry if it’s not perfect.

## Code setup

Do the stuff manually, or ask your agent to set it up for you:

1. Install Node.js
2. Clone the repository: https://github.com/Ahineya/pheed
3. Run:

```bash
npm install
npm run dev
```

4. Open http://localhost:5173 in your browser

## ChatGPT / Codex setup

1. Open `profile.md`, copy its contents, and ask ChatGPT:

```text
Look at this profile template:

<paste the contents of profile.md here>

Then, gather your full computation power, explore what you know about me throughout all the chats (not only what is written in the "about user" section you receive in every chat). Then, make a similar profile description, but based on me, my interests and preferences.
```

2. Replace the contents of `profile.md` with whatever the machine gives you.

   Or ignore all that shit and just write your interests there manually.

3. In ChatGPT, create a new **project** — not just a chat — and set the `pheed` directory as its working folder.

4. In that project, open a new chat and type:

```text
$pheed fetch 100
```

This tells it to go grab 100 articles for your feed.

After that, refresh the browser page and the articles should be there.

`$pheed` is set up as a Codex skill. I haven’t tested it with other agents. Feel free to make a PR if you do.

You can ask it to fetch not just random articles, but something more specific, for example:

```text
$pheed fetch me 20 articles about bees and pollination
```

or:

```text
$pheed gimme a bunch of hilarious jokes and meme brainrot
```

In normal mode, `$pheed` will fetch articles that fit your interests as closely as possible, while occasionally allowing itself some freedom in the spirit of:

> “Based on this user’s interests, they might also be into this weird shit.”

## Feedback

In the UI, every card has a `feedback` link.

There you can write what exactly you like or dislike about that particular article — instead of the fucking useless **I don’t like this** buttons social networks give you.

`Save feedback` stores your feedback about the article.

`Dismiss` simply throws the card out of the feed.

`Save and dismiss` stores the feedback and throws the card out of the feed.

Feedback is the mechanism that lets the agent gently adjust `profile.md` over time and tune it toward your actual, more specific interests.

Nothing stops you from editing `profile.md` manually, of course, but for me it’s much more convenient to just write whatever I think while scrolling the feed and then forget about it.

To make the agent process all the feedback you’ve left, tell it:

```text
$pheed feedback
```

It will go through the latest hundred feedback entries, analyze them, and adjust `profile.md` accordingly.

---

I specifically tuned Pheed to discard podcasts and videos. If you want it to fetch those, feel free to edit SKILL.md and profile.md, or just ask LLM to do it for you.