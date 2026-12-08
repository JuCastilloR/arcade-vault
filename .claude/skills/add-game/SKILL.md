---
name: add-game
description: Writes the spec for a new playable game integrated into Arcade Vault (engine, player registry, Supabase catalog row and leaderboard), ported from resources/templates/started-games/ or designed from scratch. Spec only, no code.
disable-model-invocation: true
argument-hint: "<template folder (e.g. 03-tetris) or short game description>"
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(ls:*), Bash(cat:*), Bash(date:*)
---

# /add-game — Spec writer for playable games

## Session context

Today's date (use it for the spec header, never guess it):
!`date +%F`

Existing specs:
!`ls specs/ 2>/dev/null || echo "specs/ does not exist yet"`

Available reference templates:
!`ls resources/templates/started-games/ 2>/dev/null || echo "none"`

Playable games registry (already integrated):
!`cat components/games/registry.ts`

Migrations (the live catalog is built from them):
!`ls supabase/migrations/`

---

This skill produces **the spec** for adding ONE game to Arcade Vault, with its leaderboard. **You never write code here**; implementation is done later with `/spec-impl`. The game may come from a folder in `resources/templates/started-games/` or be designed from scratch.

The leaderboard needs nothing new in the backend: any row in `public.games` automatically appears in the Salón (`?juego=<id>`), the game Detail and `game_stats`, and `GamePlayer` already saves through `POST /api/scores`. So a game integration is: engine + canvas component + registry entry + catalog row (migration) + cover CSS.

Reply in the same language as the user's prompt. Specs are written in Spanish, matching SPEC 05/06.

## Flow

### Phase 1 — Context

1. Read `CLAUDE.md`, then `platform-contract.md` and `game-template.md` (both in this skill's directory).
1b. Read the `/spec` skill, which defines how specs are written in this repo: `.claude/skills/spec/SKILL.md` (phases, numbering, header, states, hard rules) and `.claude/skills/spec/template.md` (required sections and shape). Its rules apply to the spec you produce; where `/spec` and this skill differ, the game-specific rules here (platform contract, Spanish, `Borrador`) win on content and `/spec` wins on structure and process.
2. Read `specs/05-asteroids.md` and `specs/06-leaderboard-y-tabla-games.md` as the canonical reference, plus the latest registry entry in `components/games/registry.ts`.
3. Read every migration in `supabase/migrations/` to know the **live catalog**: ids, `sort_order`, `cat`, `color`, `cover`, titles. Also check `app/globals.css` for existing `.cover-*` classes.
4. If `$ARGUMENTS` matches a folder in `resources/templates/started-games/`: read **fully** its `README.md`, `CLAUDE.md` (if any), every `.js`, and list `assets/` and `specs/`. Never summarise a template you haven't read.
5. Otherwise, treat `$ARGUMENTS` as the game description. If empty, ask for a one-sentence description. If it doesn't fit in one sentence, or covers several games, split it: one game per spec.

### Phase 2 — Questions

Ask in blocks of 3–5 with `AskUserQuestion` (recommendation first, labelled). Only ask what you can't derive from the template or the repo. Always cover:

- **Fidelity:** identical gameplay to the template or changes? Which template features are dropped because React owns them (own pause key, restart key, level selector, internal game-over screen)? Sound: in or out of scope?
- **Catalog:** compare against the live catalog. If there is an equivalent placeholder (same genre/idea, e.g. Tetris ≈ CAÍDA, Arkanoid ≈ BLOQUE BUSTER), **default to replacing it**, as SPEC 05 did with ROCAS → ASTEROIDS: a NEW migration with `update` (never edit applied migrations), rename `.cover-*` in `app/globals.css`, check the old id has no stored scores or decide what happens to them, and note the old URL becomes 404. If there is no equivalent, a new migration with `insert` and the next `sort_order`. Confirm `id` (slug), `title`, `short`, `long`, `cat`, `color`, `cover`.
- **HUD:** does the game have lives and levels? If no lives → `lives: false` in the registry entry. Exact controls text for the line under the CRT.
- **Scoring:** how score is computed; can it exceed 1.000.000 (the `scores` check)? If yes, an explicit decision is required (raise the check by migration, or cap).
- **Assets:** sprites/sounds go to `public/games/<id>/`; list them.
- **From scratch only:** mechanics, controls, end condition, progression, difficulty.

Surface anything that deserves its own spec (touch controls, sound, extra levels) and ask whether it stays out of scope.

Stop asking when you can say: which files appear or change, the first and last executable step, how to verify. If all is known, write the whole spec without section-by-section confirmation.

### Phase 3 — Write

**Before writing the file**, re-read `.claude/skills/spec/SKILL.md` (Phases 3 and 4) and `.claude/skills/spec/template.md` and check the draft against them: header format, mandatory In / Out-of-scope blocks, data model, numbered steps that each leave the system functional, boolean acceptance criteria, decisions section, risks. Also check `specs/.spec-config.yml` exists (leave it untouched).

Fill `game-template.md`, replacing every `<...>` with real values. Copy the standard acceptance criteria from `platform-contract.md` and add game-specific ones that are **boolean and verifiable** (concrete numbers from the template's code: points, speeds, lines, levels). Include the "Decisiones tomadas y descartadas" section.

### Phase 4 — Save

1. Next number = highest in `specs/` + 1, two digits. Slug in kebab-case from the game (e.g. `07-tetris.md`).
2. Date from the session context. State `Borrador`.
3. `Depends on: SPEC 05, SPEC 06` (plus any other spec that touched `registry.ts`); verify each exists in `specs/`.
4. Write the file directly, don't ask permission; ask only if it already exists. Don't touch `specs/.spec-config.yml`.
5. Confirm: path, state `Borrador`, and that the next step is to review/approve it and run `/spec-impl NN-slug`. **Stop there.**

## Hard rules

- No code and no edits outside `specs/NN-*.md`. Never modify `resources/templates/`.
- Don't invent decisions the user didn't confirm; ask in Phase 2.
- One game per spec.
- A placeholder replacement always goes through a new migration, never an edit to an applied one.
- Never propose implementing after saving.
