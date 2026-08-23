// tools/gen-crochet-data.js
// Regenerates Assets/Data/CrochetData.ts from crochet-data.json.
//
// The types live in tools/crochet-header.ts and are hand-maintained; the data
// literal is injected verbatim so the TS module can never drift from the JSON.
//
// Run: node tools/gen-crochet-data.js && node tools/verify-counts.js

const fs = require("fs")
const path = require("path")

const root = path.join(__dirname, "..")
const jsonPath = path.join(root, "crochet-data.json")
const headerPath = path.join(__dirname, "crochet-header.ts")
const outPath = path.join(root, "Assets", "Data", "CrochetData.ts")

const raw = fs.readFileSync(jsonPath, "utf8")
const library = JSON.parse(raw) // parse to fail loudly on malformed JSON
const header = fs.readFileSync(headerPath, "utf8")

// The index builder in the header runs before CROCHET_DATA would be declared if
// the literal came last, so the data goes in ahead of the lookups. Splitting on
// the marker keeps that ordering explicit rather than accidental.
const MARKER = "// ---------------------------------------------------------------------------\n// Lookups\n// ---------------------------------------------------------------------------"
const at = header.indexOf(MARKER)
if (at < 0) {
  throw new Error("header is missing the Lookups marker")
}

const before = header.slice(0, at)
const after = header.slice(at)

const literal =
  "// ---------------------------------------------------------------------------\n" +
  "// Data\n" +
  "// ---------------------------------------------------------------------------\n\n" +
  "export const CROCHET_DATA: CrochetLibrary = " +
  JSON.stringify(library, null, 2) +
  "\n\n"

fs.writeFileSync(outPath, before + literal + after)

let rounds = 0
for (const p of library.patterns) {
  for (const piece of p.pieces || []) {
    rounds += (piece.rounds || []).length
  }
}
console.log(
  `wrote ${outPath}\n  schema ${library.meta.schemaVersion}` +
    `\n  ${library.stitches.length} stitches, ${library.patterns.length} patterns, ${rounds} rounds` +
    `\n  ${(fs.statSync(outPath).size / 1024).toFixed(0)} KB`
)
