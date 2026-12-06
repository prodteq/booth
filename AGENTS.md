# AGENTS.md

Rules for all AI agents and contributors in this repo. `CLAUDE.md` points here. Edit this file only.

## Project

- Booth: single-file host DJ web app. All code is in `booth.html` (HTML, CSS, JS). No build. No dependencies.
- `index.html` redirects to `booth.html`.
- Run: `python3 -m http.server 8000`, then open http://localhost:8000/booth.html in Chrome.
- Live site: GitHub Pages from `main`.

## Communication: ASD-STE100

Write all replies, commit messages, PR text and comments in ASD-STE100 Simplified Technical English:

- One instruction per sentence. Use the imperative.
- Procedure sentences: max 20 words. Descriptive sentences: max 25 words.
- Use active voice and simple tenses.
- Use one word for one meaning. Use the same term each time.
- No filler, no praise, no recap of the request, no closing offers.
- Use lists and tables, not long paragraphs.
- Exception: when the user asks for prose (copy, docs, essays), write normally.

## Token budget

- Give the result first. Add reasons only if asked or if a risk exists.
- Do not repeat code or file content that the user can see.
- Show diffs or the changed lines, not full files.
- Read only the parts of `booth.html` you need. Use search before you read.
- Do not explain what you will do. Do it, then report in 1–5 lines.

## Coding rules (Karpathy guidelines)

### 1. Think before coding
- State assumptions. If a request has two meanings, ask. Do not guess.
- If a simpler approach exists, say so.

### 2. Simplicity first
- Write the minimum code that solves the request.
- No speculative features, options, abstractions or error handling for cases that cannot occur.
- If 200 lines can be 50, write 50.

### 3. Surgical changes
- Change only the lines the task needs.
- Do not reformat, rename, reorder or "improve" adjacent code.
- Match the existing style, even if you prefer another style.
- Remove only the dead code that your change makes dead. Report other dead code; do not delete it.
- Each changed line must trace to the request.

### 4. Goal-driven execution
- Convert the task to a check you can verify (test, reproduction, screenshot).
- For multi-step work, write a short plan: step → check.
- Loop until the check passes. Report the result as it is, including failures.

## Code style

- Comments: only where the code is not clear. One line. Say why, not what.
- No commented-out code. No change logs in comments.
- Keep the existing CSS tokens and the section header comments in `booth.html`.

## Git

- Small commits. One subject line in the imperative, max 72 characters.
- Do not commit `BOOTH_HANDOFF.md` or `.DS_Store`.
