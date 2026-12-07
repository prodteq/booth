# Smart automix: spec, design, tasks

Status: draft 4, 2026-12-07. T1–T5 merged. Owner: architect (Claude Code cloud session).
This file is the contract for every agent on this work. If code and this file disagree, stop and ask the architect.

## 1. Goal

The host only queues songs. For each pair of songs, Booth picks the mix point, the transition and the effects.

## 2. Scope

| In | Out |
|---|---|
| Sound layer: new effects and a bridge beat, made in the browser | Local audio files |
| Song info: lyric timing (vocal map), BPM, loudness | Tab audio capture |
| Mix planner: rule table, variety | ML models, LLM calls |
| "Smart" transition style | Changes to guest mode |

## 3. Facts (verified 2026-12-07)

| Fact | Result |
|---|---|
| YouTube iframe `setPlaybackRate(1.05)` | `getPlaybackRate()` returns 1.05. Fine steps work. `getAvailablePlaybackRates()` lists 0.25 steps only. |
| YouTube iframe audio | Booth cannot read or process it. Volume, speed, seek and pause only. |
| LRCLIB `https://lrclib.net/api/get` | No key. `Access-Control-Allow-Origin: *`. Returns `syncedLyrics` in LRC format and `duration`. |
| Deezer `https://api.deezer.com/track/{id}` | No key. `bpm` and `gain` fields. No CORS: use JSONP (`output=jsonp`). Booth has `jsonp(url, ms)`. |
| Headless Chromium in the cloud container | Plays the YouTube iframe. Launch with the `HTTPS_PROXY` server, `bypass: 'localhost,127.0.0.1'`, and `ignoreHTTPSErrors: true`. |

## 4. Requirements

| ID | Requirement |
|---|---|
| R1 | A new style "Smart". With Smart, Booth builds a plan for each pair of songs. |
| R2 | Mix-out point: the host's "Mix out here" cue wins. Else use the vocal map. Else use the current default. |
| R3 | Mix-in point: the host's "Start here" cue wins. Else 0. |
| R4 | No vocal clash: in a long overlap, vocals of both songs must not play at the same time. |
| R5 | Sound layer: 8 sounds and a bridge beat. Its level follows the master volume and the talk-over duck. |
| R6 | Variety: Smart does not use the same style two times in a row. The air horn plays at most once in 4 mixes. |
| R7 | Setting "Song info", default on. Its note says that Booth sends the artist, title and length to lrclib.net and deezer.com. Off: no network calls. |
| R8 | Setting "Effects", default on. Off: no sound layer, and Smart does not pick `bridge` or `rewind`. |
| R9 | Fail safe: when a lookup fails or is slow, Booth mixes as it does today. No new error toasts. |
| R10 | iPhone: Booth cannot set YouTube volume there, so Smart uses `cut`. The sound layer still plays. |
| R11 | All code stays in `booth.html`. No build, no libraries, no sound files. |

## 5. Design

```
queue → songInfo(t, dur) ──cache──┐
                                  ▼
live deck ── autoCheck ── planMix({durA, ia, ib, cueA, cueB, last, fx, ios}) → Plan
                                  │
                                  ▼
                       mixNow → stepMix (volumes, speed) ──→ FX.play / FX.bridge
```

### 5.1 Sections in `booth.html`

Each task adds one new section at its own anchor. This keeps the git merges clean.

| Task | New section header | Insert directly before |
|---|---|---|
| T1 | `/* ---------- sound layer ---------- */` | `/* ---------- mixing ---------- */` |
| T2 | `/* ---------- song info ---------- */` | `/* ---------- Google Sign-In + YouTube Data API v3 ---------- */` |
| T3 | `/* ---------- mix planner ---------- */` | `/* ---------- clock ---------- */` |

T1, T2 and T3 must not change any line outside their own section. T4 does all wiring.

### 5.2 Shared formula: bridge length

T1 and T3 both use this formula. The bridge is in 4/4. It has `beats = bars * 4`. The tempo of beat `k` (0-based) is `bpm_k = from + (to - from) * k / beats`. Beat `k` lasts `60 / bpm_k` seconds. The bridge length is the sum over all beats.

```js
function bridgeDur(from, to, bars) { let s = 0; for (let k = 0, n = bars * 4; k < n; k++) s += 60 / (from + (to - from) * k / n); return s; }
```

T3 owns `bridgeDur` (planner section). T1 calls it. Function declarations hoist, so the section order does not matter.

### 5.3 T1 contract: sound layer

```js
const FX = {
  unlock(),                    // create or resume the AudioContext; call from a user gesture; safe to call many times
  level(v),                    // 0..1 output level of the whole layer; T4 calls it from applyVol()
  play(name, o = {}),          // schedule one sound; returns {stop()}; returns a no-op handle when locked, off or unknown
  bridge(from, to, bars, o={}),// drum loop with a tempo glide; returns {stop(), dur}: dur === bridgeDur(from, to, bars), or 0 when nothing plays
  make(ctx, dest, name, t0, o) // build any sound (or 'bridge') on any BaseAudioContext; play(), bridge() and the tests use it
};
```

Options `o`: `at` (seconds from now, default 0), `dur` (seconds, for sweeps, siren and roll), `bpm` (for roll), `gain` (0..1, default 1). For `'bridge'` in `make`: `from`, `to`, `bars`.

| Name | Sound | Default length |
|---|---|---|
| `riser` | White noise, band-pass sweep up, volume up | `dur` 4 s |
| `downer` | Noise sweep down, volume down | `dur` 3 s |
| `impact` | Short noise burst and a low boom | ~1.5 s tail |
| `sub` | 808-style sine glide, 55 Hz to 35 Hz | 1.2 s |
| `horn` | Air horn: 3 short blasts of detuned saw waves | ~1.2 s |
| `siren` | Dub siren: square or sine with an LFO on pitch | `dur` 2 s |
| `rewind` | Tape spin-back whoosh: band-pass noise, pitch falls fast | 0.9 s |
| `roll` | Snare hits that speed up: 1/4, 1/8, 1/16, 1/32 notes | `dur`, tempo `bpm` (default 120) |
| `bridge` | Kick on each beat, clap on 2 and 4, closed hat on 8ths. Tempo per 5.2. | `bridgeDur(from, to, bars)` |

Limits: peak ≤ 0.9 for each sound at `gain` 1 and level 1. Put one `DynamicsCompressorNode` on the layer bus. The `AudioContext` is created only in `unlock()`. Before `unlock()`, `play()` and `bridge()` do nothing and do not throw.

### 5.4 T2 contract: song info

```js
async function songInfo(t, dur)  // t: queue track {id, title, author}; dur: video length in seconds, or 0 if unknown
                                 // resolves Info or null; never throws; uses the cache; one request per id at a time
function infoOf(t)               // sync: the cached Info or null
```

```js
Info = {
  v: 1, at: 1733500000000,  // version, time of lookup (ms)
  bpm: 0,                   // Deezer bpm; 0 = unknown
  gain: null,               // Deezer gain in dB; higher = louder; null = unknown
  vox: null,                // [[start, end], ...] vocal spans in seconds of THIS video, sorted, merged; null = unknown
  intro: null,              // first vocal start (s), null = unknown
  outro: null,              // last vocal end (s), null = unknown
  chorus: [],               // start (s) of each chorus run; may be empty
  src: ''                   // 'lrclib' when vox came from LRCLIB, else ''
}
```

Rules:

1. Off switch: when `S.set.info === false`, resolve `null` and make no request.
2. Names: use `names(t)` for `artist` and `song`.
3. LRCLIB: `GET /api/get?artist_name=&track_name=&duration=<round(dur)>`. On 404, `GET /api/search?artist_name=&track_name=` and take the first result that has `syncedLyrics` and `|duration - dur| ≤ 3`. If `dur` is 0, skip `/api/get` (LRCLIB rejects `duration=0`) and take the first search result with `syncedLyrics`. Any `/api/get` answer without `syncedLyrics` also goes to the search.
4. Trust: if `dur > 0` and `|lyricDuration - dur| > 3`, set `vox`, `intro`, `outro` to null and `chorus` to `[]`. The video probably has an extra intro, so the times do not match.
5. Vocal spans: line `i` covers `[t_i, min(t_{i+1}, t_i + 6)]`. An empty line ends a span. Merge spans with a gap < 2.5 s.
6. Chorus: normalise each line (lower case, no punctuation). A line text that occurs 3 or more times is a chorus line. A run of chorus lines with gaps < 8 s is one chorus. `chorus` holds the start of each run.
7. Deezer: JSONP `https://api.deezer.com/search?q=artist:"A" track:"S"&limit=3&output=jsonp`. Take the first result with `|duration - dur| ≤ 6`. If none matches, or `dur` is 0, take the first result. Music videos often run longer than the album track; BPM and gain do not depend on that. Then JSONP `https://api.deezer.com/track/{id}?output=jsonp` for `bpm` and `gain`.
7a. (T5) If the quoted search finds nothing, search again with the plain query `A S`. If the Deezer `bpm` is 0 and the track has `preview` (30 s MP3, `Access-Control-Allow-Origin: *`), estimate the BPM from the preview in the browser. `bpmSrc` records `'deezer'`, `'audio'` or `''`. Half or double tempo is possible; the planner's ×0.5/×2 match handles it.
8. Run LRCLIB and Deezer in parallel. Time-out per request: 8 s.
9. Cache: `store.get('info', {})` / `store.set('info', …)`, map of video id → Info. Keep the newest 300. A result with no data is kept 7 days, then looked up again. Other results do not expire. A result where a request failed or timed out is returned but not cached.
10. Send only artist, title and length. Send no other data.

### 5.5 T3 contract: mix planner

```js
function planMix(x)   // pure; no DOM, no globals except bridgeDur
// x = {durA, ia, ib, cueA, cueB, last = [], fx = true, ios = false, rnd = Math.random}
//   durA: length of the live song (s); ia/ib: Info or null; cueA/cueB: {start?, out?}
//   last: keys of earlier plans, newest first; fx: sound layer on; ios: iPhone
// returns Plan
Plan = {
  key,        // 'blend' | 'layer' | 'quick' | 'cut' | 'drop' | 'slow' | 'bridge' | 'rewind'
  out,        // second in A where the mix starts
  inAt,       // second in B where B starts
  len,        // fade length (s): overlap length, or A's fade-out for 'drop' | 'slow' | 'bridge'
  bridge,     // {from, to, bars, dur} for 'bridge', else null
  fx,         // [{name, at, o}]; at = seconds after the mix start, or 'land' = when B starts to play
  why         // short text for the status line, e.g. 'BPM gap 12%: bridge'
}
```

Definitions:

- `gap` = BPM gap. Both BPMs > 0: the smallest of `|a·m − b| / max(a·m, b)` for `m` in {0.5, 1, 2}. Else null.
- `up` = energy goes up: `bpmB > bpmA · 1.06`, or `gainB − gainA > 2`. `down` = the reverse.
- `room` = `ib.intro − inAt` when known, else null.
- `safe(len)` = no vocal clash: A has no vox span in `[out, out + len]`, and B has no vox span in `[inAt, inAt + len]`. If either vox is null, `safe` is false.

Rules, in order:

1. `inAt` = `cueB.start || 0`.
2. `out` = `cueA.out` if set. Else, if `ia.outro` is known and `durA − ia.outro ≥ 6`: `out = max(ia.outro + 0.5, durA − 40)`. Else `out = durA − len − 1`, with the `len` of the candidate rule. Clamp `out` to `[durA · 0.5, durA − 2]`.
3. `ios` → `cut`, `len` 0.15, `fx` `[{name: 'impact', at: 'land'}]` if `fx`.
4. `gap ≤ 0.06` and `safe(L)` with `L = clamp(room ?? 8, 6, 16)` → `layer` if `room ≥ 12`, else `blend`, `len = L`. Add `riser` (`dur = L`) at 0 if `up` and `rnd() < 0.3`.
5. `gap > 0.06` → `bridge` or `drop`, 50/50. `bridge`: `from = bpmA`, `to = bpmB` (after the ×0.5/×2 match), `bars` 4 if the tempo change ≤ 15%, else 8. `len` 4. fx: `riser` at 0 (`dur = len + bridge.dur`), `impact` at `'land'`. `drop`: `len` 6, fx `riser` at 0 (`dur` 6), `impact` and `sub` at `'land'`.
6. `down` (and no rule above matched) → `slow` + `downer` at 0, or `blend` + `downer`, 50/50.
7. Known vox but not `safe` → `quick`, `drop` or `rewind`, weights 2, 2, 1. `rewind`: `len` 0.6, fx `rewind` at 0 and `impact` at `'land'`.
8. Else (no info) → weighted pick: `blend` 3, `layer` 2, `quick` 2, `drop` 2, `rewind` 1, `cut` 1. Garnish: `drop` → `impact` at `'land'`; `rewind` → as in rule 7; `quick` → `horn` at 0 with chance 0.15.
9. `fx === false` → never `bridge` or `rewind` (use `drop` instead) and `fx = []`.
10. Variety: if `key === last[0]`, take the next choice from the same rule. Drop `horn` if `last` has a horn plan in the newest 3 (T4 stores keys as `key` or `key+horn`).
11. Non-fixed `len` for `blend`, `layer`: 6–16. Fixed lengths: `quick` 2, `cut` 0.15, `rewind` 0.6, `slow` 3.

### 5.6 T4: integration (after T1–T3 merge)

| Area | Change |
|---|---|
| `STYLES` | Add `smart: {name: 'Smart', hint: 'Picks for each song', kind: 'overlap'}`, `bridge: {name: 'Bridge', hint: 'A beat carries the change', kind: 'seq'}`, `rewind: {name: 'Rewind', hint: 'Spin back, slam in', kind: 'seq', fixed: 0.6}`. |
| `mixNow` | If the style is `smart`, build the plan and use `plan.key` and `plan.len`. Fire `fx` with numeric `at` through `FX.play`. Keep the plan on `mixing`. |
| `stepMix` | `bridge`: fade A out over `len`, run `FX.bridge`, then land B at `len + bridge.dur`. `rewind`: A at full volume for 0.3 s, then 0. |
| Landing | When B reaches state 1, fire fx with `at: 'land'`. |
| `autoCheck` / `mixPoint` | With `smart`, use `plan.out`. Build the plan once for each live song and next song. |
| Prefetch | Call `songInfo` for the live song and the next song. Use the player length for A and `t.dur` (or 0) for B. |
| Audio unlock | Call `FX.unlock()` on Start, Mix and the first pointer or key press. |
| Level | `FX.level(S.set.fx === false ? 0 : (S.set.master / 100) * (1 - 0.75 * duck) * 0.8)` in `applyVol`. |
| Settings | Toggles "Effects" (`S.set.fx`) and "Song info" (`S.set.info`), both default on, with the R7 note. |
| Text | Update "the six transition styles" in the help. Show `plan.why` in the mix sub text. |
| Default | New installs start with `smart`. Saved settings keep their style. |

## 6. Tasks

| ID | Owner | Depends on | Output | Done when |
|---|---|---|---|---|
| T1 | Agent A (Claude subagent) | — | Sound layer section | Section 7 checks for T1 pass |
| T2 | Agent B (Claude subagent) | — | Song info section | Section 7 checks for T2 pass |
| T3 | Agent C (Claude subagent) | — | Mix planner section | Section 7 checks for T3 pass |
| T4 | Agent D (Claude subagent) | T1, T2, T3 merged | Wiring, UI, settings | Section 7 checks for T4 pass |
| H1 | Hermes (Linear, `agent:hermes`) | — | Data coverage study of LRCLIB and Deezer | Receipts on the ticket |
| H2 | Hermes (Linear, `agent:hermes`) | T4 pushed | macOS Chrome and Safari smoke test | Receipts on the ticket |
| R | Architect | each task | Review, merge, end-to-end check | All checks pass on the branch |

## 6.1 Review decisions (architect, after T1–T3)

| Item | Decision |
|---|---|
| T2: Deezer first result when no length match | Accepted. Spec 5.4 rule 7 updated. Known miss: "Happy" first result has `bpm` 0. |
| T2: failed lookups were cached for 7 days | Fixed. Not cached now. |
| T3: `drop` repeats when effects are off; `cut` repeats on iPhone | Accepted. Rule order wins over variety. |
| T3: energy down with a vocal clash gives `slow` or `blend` | Accepted for now. Watch in testing. |
| T1: `play()` gives no sound while the AudioContext is suspended | Accepted. T4 must call `FX.unlock()` on user gestures. |
| `FX`, `songInfo`, `planMix` are inside the page's block scope | Tests inject a line into the served copy to reach them. The repo file does not expose them. |

### After T4

| Item | Decision |
|---|---|
| Real YouTube does not play in the cloud container (YouTube blocks it) | T4 checks ran on a fake YouTube player. H2 on the Mac mini is the first real playback check. |
| A locked or muted sound layer made the bridge wait in silence | Fixed. `FX.bridge` returns `dur` 0 and B lands at once. |
| Manual bridge glided 178 → 120 BPM | Fixed. It glides to the nearest of B, B×2, B÷2 and uses 8 bars above a 15% change. |
| Fade-length slider looked active with Smart | Fixed. It is off and shows "Auto". |
| Song info looked up with no length skipped the timing check | Fixed. Info keeps `dur`, and Booth looks up again when the length is known. |
| `startFirst` waits forever when a video never plays | Existing defect, not in scope. Reported. |
| T5 estimator: 14/14 correct on known BPMs (4 at half tempo); 8/8 coverage on songs Deezer had no BPM for | Accepted. "Last Last" gives 117.3; the real tempo is probably about 88 (a 4:3 error). Watch it. |

## 7. Checks

| Task | Check |
|---|---|
| T1 | In headless Chromium, render each sound and a bridge (120 → 128, 4 bars) with `FX.make` on an `OfflineAudioContext`. Each output is not silent (RMS > 0.01), has peak ≤ 0.9 and no NaN. Bridge length equals `bridgeDur` ± 10 ms. Kick onsets: first gap ≈ 60/120 s, last gap ≈ 60/128 s (± 3%). `play()` before `unlock()` does not throw. |
| T2 | Unit cases for the LRC parse, vocal spans, chorus and trust rule, run in the page. Live lookups for the 4 `DEMO` songs return Info with `bpm > 0` for at least 3. Cache hit makes no request. `S.set.info = false` makes no request. |
| T3 | Node script loads only the planner section and runs a table of ≥ 15 cases, one per rule and edge (no info, iPhone, fx off, cue wins, half-time BPM, vocal clash, variety). 1000 random runs: every plan has a valid key, `out` in range, `len` > 0, no `bridge`/`rewind` with `fx` off. |
| T4 | Headless Chromium end-to-end on `booth.html` with real YouTube: queue 3 demo songs, set Smart, seek near the mix point, see 2 automatic mixes complete with no console errors. Each new style runs once by hand. Effects off and Song info off work. Screenshot of the host view. |

Test scripts live outside the repo, in the session scratchpad. Report their path and output.
