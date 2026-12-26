# WoW Forever companion

One app for Ian and Kaleb's World of Warcraft: Forever characters and zones. It is replacing the pages in `companion/` and `atlas/`.

**Status:** being set up at https://wowf-companion.web.app with Steezi and Kaleb Mart. Anyone can look, and Ian and Kaleb sign in to make changes. See the [design](docs/superpowers/specs/2026-12-22-unified-companion-app-design.md).

## Try it on your own computer

This uses test data and never touches the live app.

```bash
npm ci
npm run local
```

Open http://127.0.0.1:5180, go to Settings and sign in as a test player. Everything resets when you stop it.

Contributors, human or agent, start with [CONTRIBUTING.md](CONTRIBUTING.md), then [AGENTS.md](AGENTS.md).
