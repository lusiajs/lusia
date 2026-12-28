# CLAUDE.md

Commands and repo layout: [CONTRIBUTING.md](CONTRIBUTING.md). API table: [reference/api.ts](reference/api.ts).

# 1. Keep docs in the same change

Update `reference/api.ts` with every public API or markup change. Then update the Guide in the `docs` repo (a follow-up PR after the release). The README stays a front page.

# 2. Update all highlighters

A `.lusia` syntax change (tag, attribute, keyword, export) updates `src/language` here, then the `vsix` repo (grammar, completion, hover, lint, formatter) and the `docs` repo (Prism `lusia` language). Not done while any shows it as plain text.

# 3. Keep the API table in sync

`reference/api.ts` is exported as `lusiajs/api` and feeds the `vsix` and `docs` repos. Change it with every public API or markup change.

# 4. Main agent orchestrates

Plan, review and test. Give a coding, test or docs slice to a Haiku subagent, with an exact spec, when it is separable and big enough to repay the spec. Do small edits directly.

# 5. Core logic stays with the main agent

Never hand the variable graph, template scanner or binding order to a subagent. Say so when you change them.

# 6. One worktree per agent

Worktrees go in `.worktrees/` (gitignored): `git worktree add .worktrees/<name> -b <branch> dev`. Start with `git rebase dev`. Keep screenshots and scripts in `.agent/` inside the worktree, never in `/tmp`.

# 7. Merge through dev

The main agent reviews, runs `bun run check`, and merges into `dev`. Only the user moves `dev` to `main`.

# 7a. Versions of the sibling packages

`create-lusiajs` uses the same version as `lusiajs` (a beta is `0.1.0-beta.1` in both). The VS Code extension (`vsix`) has the same `major.minor` as the lusia it supports and its own patch: lusia `0.1.x` goes with extension `0.1.x`, and every extension-only release bumps only the patch (`0.1.0`, `0.1.1`). The Marketplace rejects a fourth number (`0.1.0.1`) and pre-release suffixes, so the extension never uses them. When `lusia` moves to a new `major.minor`, also release `vsix` with that `major.minor`. Full rule: `vsix/CLAUDE.md`.

# 8. Issues only for unfinished work

Open a GitHub issue only for work left open or a feature the user wants tracked. Add details as comments on an existing issue. Close it with a comment once merged into `dev` and `bun run check` passes. Before committing, look for the issue the change belongs to and reference it: `refs #N`, or `fixes #N` when the commit finishes it.

# 9. Check before reporting done

`bun run check` must pass (typecheck and tests). Set `LUSIA_CHROMIUM` so browser tests run.

# 10. Update demos with features

A feature or behavior change updates `examples/stress` when it affects those scenarios, and its showcase section in the `docs` repo.

# 11. Simplest English names

Public names use common words for beginners and non-native speakers: `variable`, `variable.compute`, `variable.autoRun`, not `signal`, `derive`, `effect`. Avoid jargon and long words in names, errors and docs.

# 12. Use "update", never "change"

In public names and docs: `variable.watch`, `count.onUpdate`, `UpdateOptions`. The DOM `change` event keeps its name.

# 13. Reuse existing words

A new option for the same idea reuses the word with a prefix: `duration` -> `outDuration`. Never add a synonym (`time`, `length`, `curve`, `transition`).

# 14. The user designs all public syntax

Always ask the user before adding or changing anything an app developer writes: markup, function names and arguments, options, config keys, enum members. First show how it is used: a short example for each place it can be written, with the other ways to write it. Build only after the user picks.

Do not invent new syntax or borrow Svelte's (`{#if}`, runes, `export let`). `on:name={fn}` is the user's own design, not a borrowed one.

# 15. Docs showcase

The `docs` repo shows every feature with a live demo and its source. `examples/stress` pushes the limits.

# 16. Guide is a learning path

Order groups and entries so a beginner meets each idea before anything that uses it: simplest first, advanced last. Keep sub-navs short. The main agent may reorganize the Guide freely when it helps the reader.

# 17. Domain folders

Framework logic lives in domain folders: `parse/`, `style/`, `template/`, `variable/`, `dom/`.

`src/integrations/` holds add-ons for other tools: `vscode-support`, `prettier-plugin`.

# 18. Shared helpers in utils

`utils/` holds only helpers used by two or more domains. Move a helper there when a second domain needs it.

# 19. One job per file

Each file does one job and stays under about 150 lines.

# 20. Tests mirror source

Test folders match the source folders.

# 21. Import aliases

Imports across areas use `#runtime/`, `#compiler/`, `#bun-plugin/`, `#cli/`, `#language/`, `#integrations/`, `#config/`, `#reference/` (the `imports` map in `package.json`, so they also resolve for apps that install `lusiajs`), except inside `src/runtime`: it ships to apps and uses relative imports only. Same-area imports stay relative.

# 22. Clean design over quick fixes

Pick the clean approach. If it needs a refactor, do the refactor.

# 23. Full, readable names

Name files and variables in full: `attribute.ts`, not `attr.ts`; `template`, not `tpl`. Use plain words, no abbreviations or clever names.

# 24. Readable code

Extract a named function when a block is hard to read. Call sites stay short. No nested ternaries, no inline IIFEs.

# 25. Performance

No allocations on hot paths where avoidable. Real-time code (audio, render loops) must not allocate, lock or log.

# 26. Comments

Default to no comments. Keep one line only for a non-obvious why. Never restate the code, and no doc comments on self-named symbols.

# 27. Indent script and style

Indent the code inside `<script>` and `<style>` of a `.lusia` file by 2 spaces, in source files, templates and every example. The framework allows flush-left code, but this is the house style. Full example: `docs/CLAUDE.md` rule 11.

# 28. Messages: result first, then why

Lint warnings and errors state the result first, then a short reason, then the fix: `".odd" is not used. No element in this component or its child components has this class.` Never open with what the compiler knows or cannot know.

# 29. Branches

Work from `dev`. Only `main` and `dev` stay long-lived. Delete a branch once it is merged.

# 30. This file is for how to work, not what the framework is

Only rules for working on this repo go here. Never add framework behaviour, syntax, internals or roadmap: those live in the Guide, the code and its tests, or GitHub issues.

# 31. Reuse before writing

Before writing logic, search the repo for code that already does the same job (a check, a cache, a parser, a helper). Reuse or extend it. When two places need the same thing, make one shared helper or base interface and have both use it. Never write a second version. Every agent spec includes this check.
