# Stitch Guide

A hands-free crochet pattern reader for Snap Specs, built with CLAD in Lens Studio.

Crochet patterns are dense notation written for paper. You read a line like
`[sc 2, inc] x6 (24)`, look down at your work, and by stitch nine you have lost
your place. Miscounts do not announce themselves either. You find out four rounds
later when the shape is wrong.

Stitch Guide puts the pattern in your field of view, tracks your position within
the round, and verifies the total against the pattern at every round boundary.

Built for the CLAD Summer Hackathon, Week 2: Guide.

---

## Status

| Area | State |
| --- | --- |
| Pattern data and schema | Complete, v3.0.0 |
| Count verification | Complete, all rounds reconcile |
| Carousel home screen | Complete |
| Gaze dwell input | Complete |
| Stitch stepper | Complete |
| Motion precompute layer | Complete, tested |
| Motion renderer | Not built |
| Beginner mode | <!-- text-only shipped / not shipped --> |

The motion diagram renderer is specified and its math layer is built and tested,
but the visual layer is not implemented. See [Roadmap](#roadmap).

---

## Requirements

- Lens Studio 5.22 or later
- A SPECS project target
- Claude Code, Codex or Cursor with the CLAD plugins installed

No Specs hardware is required to build or test. The Lens runs entirely offline,
so no Remote Service Gateway tokens or API credentials are needed.

## Running it

1. Open the project in Lens Studio.
2. Preview in the SPECS simulator.
3. Gaze at a pattern card to expand it, then dwell on CONFIRM to start.

To verify the data before making changes:

```
node tools/verify-counts.js
node tools/verify-motion.js
```

Both must pass before committing changes to `crochet-data.json`.

---

## Project structure

```
crochet-data.json              Pattern library and stitch definitions. Source of truth.
Assets/Data/CrochetData.ts     Typed module generated from the JSON.
Assets/Scripts/
  StitchMotionPath.ts          Catmull-Rom tessellation, arc-length lookup, playback.
  GazeDwellZone.ts             Dwell input with radial fill, hoverOnly mode.
tools/
  verify-counts.js             Derives every round total and asserts it matches.
  verify-motion.js             Phase contiguity, waypoint bounds, tessellation stability.
```

---

## The data model

Everything the Lens knows about crochet lives in `crochet-data.json`. Adding a
pattern requires no code changes.

### Stitches

Each stitch declares what it does to the stitch count:

```json
{
  "id": "inc",
  "name": "Increase",
  "ukName": "increase",
  "consumes": 1,
  "produces": 2,
  "commonMistake": "Accidentally moving to the next stitch for the second sc."
}
```

`consumes` and `produces` are what make verification work. Round totals are
derived from them rather than hardcoded, so a typo in a pattern surfaces as a
failing test rather than as a wrong shape four rounds later.

`ukName` exists because a US single crochet is a UK double crochet. Patterns
declare their `terminology` so the wrong convention cannot be silently applied.

### Patterns

Patterns contain `pieces`, each containing `rounds`, each containing `steps`.
Single-piece patterns have one piece.

Repeats stay unexpanded in the data:

```json
{
  "raw": "[sc 2, inc] x6 (24)",
  "expectedCount": 24,
  "steps": [
    { "repeat": 6, "sequence": [
      { "stitch": "sc", "count": 2 },
      { "stitch": "inc", "count": 1 }
    ]}
  ]
}
```

The runtime expands this for stepping but keeps the structure, so the display can
show which repetition you are in alongside the absolute position. That context is
what actually prevents losing your place.

### Counting rules

These are the ones that are easy to get wrong, and all are enforced by
`verify-counts.js`:

- A step with `countsAs` contributes exactly one stitch regardless of its `count`.
  A `ch 3` that counts as a `dc` is one `dc`, not three.
- A step with `excludeFromCount` is skipped. Turning chains and the `ch 1` in
  joined rounds are excluded.
- A `group` with `into: "sameStitch"` consumes one stitch total, not one per
  stitch in the group.
- `countUnit` selects what gets counted. Granny squares count `dc` and ignore
  chain spaces.
- Rounds with a null `expectedCount` and a `generativeRule` are generated at
  runtime rather than read. The granny square uses this so it can be worked to
  any size.

### Motion data

Stitches may carry a `motion` block describing the hook path as waypoints in a
normalized unit square, split into captioned phases:

```json
{
  "id": "pull-up",
  "caption": "Pull up a loop",
  "startPct": 0.42, "endPct": 0.62,
  "hookPath": [{"x":0.46,"y":0.31},{"x":0.48,"y":0.46},{"x":0.5,"y":0.58}],
  "loopsOnHook": 2
}
```

Phases must tile 0 to 1 contiguously. `StitchMotionPath.ts` tessellates them with
Catmull-Rom and builds an arc-length table so playback speed is uniform.

`mr` deliberately has no motion. A magic ring is a three-dimensional wrap that a
flat path misrepresents, so it carries a `beginnerAlternative` offering a chain
start instead.

---

## Design decisions

**Fully offline.** Voice recognition on Specs is cloud-backed, so VoiceML was cut
rather than compromise this. The payoff is no permission prompt, no token in
version control, no latency, and a Lens that works in a car or on a plane, which
is where people actually crochet.

**Gaze dwell, not pinch.** While crocheting your hands grip a hook and yarn under
tension. Pinching means breaking your grip, which is the friction the Lens exists
to remove. Gaze is the only input actually free. Pinch remains as a secondary path.

**Two-stage selection.** Gazing at a pattern card previews it and never selects.
A separate CONFIRM pill, placed well below the cards, starts the pattern. Without
this split, reading a card and choosing it are indistinguishable and browsing
becomes impossible.

**Takeover, not addition.** Specs offers roughly a 51-degree diagonal field of
view, and the user's head is tilted down at their work. There is no room for a
second panel, so beginner mode replaces the stepper content rather than sitting
beside it. You never need both at once anyway.

---

## Adding a pattern

1. Add the pattern object to `patterns` in `crochet-data.json`.
2. Run `node tools/verify-counts.js`.
3. If a round does not reconcile, fix the transcription. Do not adjust
   `expectedCount` to make the test pass. A mismatch means the data is wrong.

New stitches need `consumes` and `produces` at minimum. `motion` is optional and
falls back to a text explanation.

---

## Roadmap

- Motion diagram renderer: static scene layer, animated hook sprite, live yarn
  strand, loop stack on the hook shank
- Additional patterns: dumpling squishy, Hello Kitty amigurumi
- Bobble and treble crochet stitch definitions
- Persistent progress across sessions

---

## Credits

Patterns are adapted from freely published sources and reproduced here as
structured data for personal use. Built with [CLAD](https://developers.snap.com)
in Lens Studio.

<!-- Add license and author before publishing. -->
