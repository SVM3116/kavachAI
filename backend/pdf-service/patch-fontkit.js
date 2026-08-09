/**
 * patch-fontkit.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Applies a null-anchor guard patch to @pdf-lib/fontkit@1.1.1
 *
 * WHY THIS PATCH IS NEEDED:
 *   @pdf-lib/fontkit's GPOSProcessor.getAnchor() crashes with:
 *     "Cannot read properties of null (reading 'xCoordinate')"
 *   when processing Devanagari GPOS mark-to-base positioning.
 *
 *   In complex Devanagari fonts (NotoSansDevanagari), some GPOS anchor records
 *   have offset=0 (null pointer), meaning the anchor is optional/absent.
 *   The original fontkit code doesn't guard against null anchor objects.
 *
 *   On Linux (GCP Cloud Run), fontkit parses more GPOS tables aggressively
 *   than on Windows, exposing this crash for Hindi letters.
 *
 * WHAT IT PATCHES:
 *   In dist/fontkit.umd.js — getAnchor() function:
 *     Before: var x = anchor.xCoordinate;  (crashes when anchor is null)
 *     After:  if (!anchor) return { x: 0, y: 0 };  (safe null guard)
 *
 * This script is run via "postinstall" in package.json after npm ci/install.
 * ─────────────────────────────────────────────────────────────────────────────
 */

'use strict';

const fs   = require('fs');
const path = require('path');

const TARGET = path.join(
  __dirname,
  'node_modules',
  '@pdf-lib',
  'fontkit',
  'dist',
  'fontkit.umd.js'
);

if (!fs.existsSync(TARGET)) {
  console.warn('[patch-fontkit] fontkit.umd.js not found — skipping patch.');
  process.exit(0);
}

let src = fs.readFileSync(TARGET, 'utf8');

// ── Idempotency checks — skip if already patched by ANY known patch format ──
if (src.includes('KAVACHAI_NULL_ANCHOR_GUARD')) {
  console.log('[patch-fontkit] Already patched (KAVACHAI_NULL_ANCHOR_GUARD marker found) — skipping.');
  process.exit(0);
}

// Also skip if the older "PATCH:" comment format is present (manual local dev patch)
if (src.includes('// PATCH: guard against null anchors')) {
  console.log('[patch-fontkit] Already patched (PATCH: comment format found) — skipping.');
  process.exit(0);
}

// ── Original unpatched getAnchor function body (fontkit@1.1.1 from npm) ─────
// This is the exact text present in a freshly npm-ci-installed fontkit@1.1.1.
const ORIGINAL = `\t  _proto.getAnchor = function getAnchor(anchor) {\n\t    // TODO: contour point, device tables\n\t    var x = anchor.xCoordinate;`;

// ── Patched version with null guard inserted before the TODO comment ─────────
const PATCHED  = `\t  _proto.getAnchor = function getAnchor(anchor) {\n\t    // KAVACHAI_NULL_ANCHOR_GUARD: guard against null anchors in Devanagari GPOS\n\t    if (!anchor) return { x: 0, y: 0 };\n\t    // TODO: contour point, device tables\n\t    var x = anchor.xCoordinate;`;

if (!src.includes(ORIGINAL)) {
  console.warn('[patch-fontkit] Target pattern not found in fontkit.umd.js.');
  console.warn('[patch-fontkit] fontkit version may differ from expected 1.1.1. Skipping safely.');
  process.exit(0);
}

src = src.replace(ORIGINAL, PATCHED);
fs.writeFileSync(TARGET, src, 'utf8');
console.log('[patch-fontkit] Successfully patched fontkit.umd.js with Devanagari null-anchor guard.');
