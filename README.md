<p align="center">
  <img src="docs/offset.svg" width="246" alt="offset!" />
</p>

<h1 align="center">osu! player analytics</h1>

<p align="center">
  <a href="https://github.com/nukyro/offset-osu/actions/workflows/ci.yml"><img src="https://github.com/nukyro/offset-osu/actions/workflows/ci.yml/badge.svg?branch=main" alt="Build and tests" /></a>
</p>

<p align="center">
  See which plays shape your skill profile, find a map to practice, and estimate what a better score would add to your PP.
</p>

<p align="center">
  <a href="https://github.com/nukyro/offset-osu/releases/latest/download/Offset-Windows.zip"><b>Download for Windows</b></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#from-scores-to-practice">Practice</a> ·
  <a href="#how-the-numbers-work">Methodology</a> ·
  <a href="docs/development.md">Development</a>
</p>

![Player overview with global and country ranks, accuracy, a six-axis skill chart and PP history](docs/screenshots/overview.jpg)

**offset!** is a self-hosted dashboard for **osu!standard, osu!taiko, osu!catch and osu!mania**. Look up a public profile by username, ID or profile URL. The same dashboard works in English and Russian on desktop and mobile.

## Quick start

### Windows x64

[Download Offset-Windows.zip](https://github.com/nukyro/offset-osu/releases/latest/download/Offset-Windows.zip), extract the entire folder and double-click **Start-Offset.cmd**. The launcher opens the dashboard in your browser. Keep the terminal open while using it. Node.js is included.

The [release notes](https://github.com/nukyro/offset-osu/releases/latest) include the SHA-256 checksum. If you upgrade, stop the server and back up `offset.sqlite` first. It contains your local archive.

### From source on macOS, Linux or Windows

Install **Node.js 24** with npm. [Download the source](https://github.com/nukyro/offset-osu/archive/refs/heads/main.zip) and extract it, or clone the repository with Git.

```sh
git clone https://github.com/nukyro/offset-osu.git
cd offset-osu
```

From the project root, run

```sh
npm ci
npm run dev
```

Open [127.0.0.1:5268 in English](http://127.0.0.1:5268/?lang=en) or [на русском](http://127.0.0.1:5268/?lang=ru). If the port is busy, use the address printed in your terminal. Press <kbd>Ctrl</kbd> + <kbd>C</kbd> to stop.

The local server creates a SQLite database on first launch. No osu! password or API key is required. Live lookups need an internet connection.

<details>
<summary><b>Search shortcuts and the start screen</b></summary>

![Search by username, ID or link, choose a ruleset, or jump to rankings, comparisons and favorites](docs/screenshots/home.jpg)

- Press <kbd>/</kbd>, <kbd>Ctrl</kbd> + <kbd>K</kbd> or <kbd>⌘</kbd> + <kbd>K</kbd> to focus search.
- Type `123` to find an ID or `@123` to look up a numeric username.
- Use <kbd>↑</kbd> and <kbd>↓</kbd> to choose a suggestion and <kbd>Enter</kbd> to open it.
- Switch between **RU** and **EN** in the header. Your browser remembers the choice.

</details>

## From scores to practice

Suppose short bursts feel comfortable, but long streams break your combo. Here is a way to pick the next map.

1. Open **Skills** in osu!standard and select **Analyze all top plays**. The dashboard reads available beatmap files and counts runs, jumps and rhythm changes.
2. Select **Streams**. Inspect the plays behind the rating and the number of maps analyzed. A small sample can skew the result.
3. Choose **Find maps**. Adjust the star range and mods, then check how many notes belong to streams and how long the runs get.
4. Open a map for its density chart. Bookmark it for your next session.

<p align="center">
  <img width="32%" src="docs/screenshots/skills-mobile.jpg" alt="Mobile skill chart showing six ratings and analysis coverage" />
  &nbsp;&nbsp;
  <img width="32%" src="docs/screenshots/practice-mobile.jpg" alt="Mobile practice search filtered to streams, showing a suggested map and its longest run" />
</p>

On each results page, offset! shortlists up to six maps outside the loaded top plays, checks available patterns and suggests up to three matches. Changing the page gives it a new pool.

## Compare two players

A higher PP total can hide a close matchup. In the example below, mrekk leads in speed, while WhiteCat has a one-point edge in estimated stamina. The overlay and the underlying numbers use the same ruleset.

![Side-by-side comparison of mrekk and WhiteCat with profile statistics and overlapping skill charts](docs/screenshots/comparison.jpg)

## Explore the dashboard

| If you want to… | Open | What to look for |
| --- | --- | --- |
| Revisit an old personal best | **Scores → Top history** | Filter by year, mods or map ID, including scores that dropped out of the current top. |
| Decide whether to retry a score | **Scores → Calculate PP** | Change accuracy, combo, misses and mods. Compare raw PP, full-combo PP and estimated profile gain. |
| Check consistency | **Progress** | Inspect PP, rank, accuracy, play count or ranked score over 30 days, 90 days, one year or all available history. |
| Find a benchmark | **Rankings** | Browse world or country tables by PP or ranked score, then open a profile. |
| Review milestones | **Achievements** and **Stats** | Explore medals by rarity, badges, peak rank, hit counts and grade totals. |
| Work with the data | **More actions → Download JSON** | Export loaded profile data or save filtered results, played maps and progress tables as CSV. |

## How the numbers work

### Skill ratings

The [skill model](lib/skills.ts) evaluates up to 100 passed plays worth PP in the selected ruleset. Each skill combines three normalized signals.

| Map demands | Execution | Play value |
| --- | --- | --- |
| **57%** · Pattern, tempo and difficulty | **28%** · Accuracy and misses | **15%** · Square-root-scaled PP, capped at 1,600 pp |

Each rating averages up to 12 of the strongest matching plays. Fewer than three qualifying plays produce a dash. A value of 80 describes the model’s estimate on a 0–100 scale. It carries no official rank or percentile.

<details>
<summary><b>Which skills does each ruleset measure?</b></summary>

| Ruleset | Six radar axes |
| --- | --- |
| osu!standard | Aim, speed, accuracy, stamina, reading, technique |
| osu!taiko | Rhythm, speed, accuracy, stamina, reading, control |
| osu!catch | Movement, speed, accuracy, stamina, reading, control |
| osu!mania | Chords, speed, accuracy, stamina, reading, long notes |

Standard also separates jumps, streams, bursts and rhythm. The [pattern reader](lib/pattern.ts) analyzes hit objects in available `.osu` files. Missing files limit coverage. These estimates describe map structure and score outcomes. They cannot locate individual replay mistakes.

</details>

### Weighted PP

Imagine your top two plays are worth **100 pp** and **90 pp**. You improve the second to **120 pp**, moving it into first place.

| | First play | Second play | Weighted total |
| --- | ---: | ---: | ---: |
| Before | 100 | 90 × 0.95 | 185.5 |
| After | 120 | 100 × 0.95 | 215.0 |

The play improved by 30 pp. Your weighted gain is **29.5 pp**. The [projection](lib/performance.ts) replaces an older score on the same difficulty and reweights the loaded top 100. Bonus PP and scores below that cutoff are outside the estimate.

## Data and privacy

Public profiles and plays come from [osu!](https://osu.ppy.sh/) and [hinai](https://mirror.hinamizawa.ai/). The dashboard uses [osu!track](https://ameobea.me/osutrack/) for historical data, [Score Rank](https://score.respektive.pw/) for ranked-score history and hinai’s rosu-pp calculations for supported simulations.

- **Browser** · Language, contrast, favorites and recent profiles stay in local storage.
- **Server** · Profiles, loaded scores, map summaries and daily snapshots are stored in SQLite or D1. Refreshing a profile updates the latest snapshot for that UTC day.
- **Coverage** · Each installation builds its own archive as profiles are viewed. Blank calendar cells can mean missing snapshots. A saved leaderboard may appear while the first live page loads. Screenshots show public profiles at capture time.

## Development

**React 19 · TypeScript · esbuild · Node.js 24 · SQLite · optional Cloudflare Workers + D1**

```sh
npm run verify
```

This type-checks the code, runs offline tests, builds the app and starts a temporary server to verify assets and API behavior. See the [developer guide](docs/development.md) for the source layout, local storage, Windows builds and the optional Worker adapter.

[Report a bug or suggest a feature](https://github.com/nukyro/offset-osu/issues/new/choose). Include the ruleset and the steps you took. Please keep databases and private exports out of public issues.

### Ideas for future releases

- Rank near-FCs by estimated weighted gain.
- Compare accuracy across different parts of a session.
- Add a weekly challenge on shared maps.

---

Independent community project. No affiliation with osu! or ppy. See [credits and third-party notices](THIRD_PARTY.md).
