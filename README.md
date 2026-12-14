<div align="center">
  <img src="assets/images/logo.png" width="120" alt="BlueWhaleX logo">
  <h1>BLUEWHALEX</h1>
  <p><code>OPERATIONS / SOFTWARE / EMERGING TECHNOLOGY</code></p>
  <p><strong>Systems built for real work.</strong></p>
  <p>A bilingual portfolio by Kittiphum Prasomsap.</p>
  <p><a href="https://bluewhalex-pf.vercel.app"><strong>Explore the Portfolio ↗</strong></a></p>
</div>

---

## Mission

BlueWhaleX presents software built around real operational problems: clearer records, stronger workflows, useful automation, and technology that people can understand.

This repository is intentionally lean. It stores the production-ready portfolio deployed to Vercel, not a public product distribution or reusable starter template.

> Real problems. Clear systems. Production-minded delivery.

## Selected Systems

| System | Purpose | Access |
| --- | --- | --- |
| **NACC Overnight Parking Log** | Structures overnight patrol observations for review and pattern analysis. | Private |
| **NACC Official-Letter Parking Request & Allocation** | Coordinates requests, approvals, allocations, field work, evidence, and closure. | Private |
| **Starlink Mission Control** | Explains satellite-network concepts through a guided bilingual 3D experience. | [Live](https://starlink-plum.vercel.app) · [Code](https://github.com/Sleepingknight0/BWX-STARLINK) |
| **Chess Vision Assistant** | Records moves by hand, tracks legal game state, analyzes with Stockfish, and draws overlay guidance. | [Code](https://github.com/Sleepingknight0/chess-vision-assistant) |
| **Universal AI CLI Launcher** | Unifies account selection and supported AI command-line tools on Windows. | [Case study](projects/universal-ai-cli-launcher/README.md) |
| **AI-RC Mission Control** | Windows-first prototype for Codex sessions, streamed activity, and approval requests. | [Code](https://github.com/Sleepingknight0/AI-RC-mission-control) |

## Portfolio Build

The portfolio is a static site built with semantic HTML, CSS, and vanilla JavaScript, plus two small Vercel serverless functions for the WhaleX guide.

It includes English and Thai content, responsive layouts, a searchable project catalog, detailed system dossiers, mission-patch views of experience and projects, keyboard navigation, and reduced-motion support.

- `index.html` is the canonical source. `bluewhalex-portfolio.html` is its synchronized distribution copy.
- `assets/star-king/` renders the WhaleX AI orb with a vendored copy of Three.js.
- `assets/whalex/` contains the **Ask WhaleX** text guide, which answers from curated portfolio topics in `topics.json`.
- `api/route.mjs` asks OpenRouter only to pick the best-matching topic for a question; `api/status.mjs` reports whether the chat is connected.
- `projects/` holds supporting pages, such as the Universal AI CLI Launcher case study and the F1 race-day credits.

### Configuration

Ask WhaleX needs `OPENROUTER_API_KEY` in the Vercel project environment. Without it, the rest of the site works normally and the chat reports that it is unavailable. Voice chat exists in the code but is disabled on the public site.

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 BlueWhaleX.
