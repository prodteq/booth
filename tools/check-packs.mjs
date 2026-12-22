#!/usr/bin/env node

/**
 * Keyless pack health checker for Booth starter packs.
 * Uses YouTube oEmbed (no API key required).
 *
 * Usage:
 *   node tools/check-packs.mjs [path/to/file]
 *
 * If no file is provided, checks:
 *   1. booth.html (if PACKS const is found)
 *   2. orchestration/briefs/booth-starter-packs.md (or ~/brain/orchestration/briefs/booth-starter-packs.md)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MIN_OK_PER_PACK = 20;

function findSourceFile(argPath) {
  if (argPath && fs.existsSync(argPath)) {
    return path.resolve(argPath);
  }

  const candidates = [
    'booth.html',
    '../booth/booth.html',
    '~/fun-stuff-crabby/booth/booth.html',
    'orchestration/briefs/booth-starter-packs.md',
    '../orchestration/briefs/booth-starter-packs.md',
    path.join(process.env.HOME || '', 'brain/orchestration/briefs/booth-starter-packs.md')
  ];

  for (const cand of candidates) {
    const resolved = cand.startsWith('~')
      ? path.join(process.env.HOME || '', cand.slice(1))
      : path.resolve(process.cwd(), cand);
    if (fs.existsSync(resolved)) {
      return resolved;
    }
  }

  throw new Error('No source file found containing starter packs.');
}

function parsePacksFromFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');

  // 1. Try JS const PACKS = { ... }
  const jsMatch = content.match(/const\s+PACKS\s*=\s*(\{[\s\S]*?\});/);
  if (jsMatch) {
    try {
      // Evaluate safe object literal
      const fn = new Function(`return ${jsMatch[1]};`);
      return fn();
    } catch (e) {
      console.warn('Failed to eval PACKS const:', e.message);
    }
  }

  // 2. Try JSON code block (```json ... ```)
  const jsonBlocks = content.matchAll(/```json\s*([\s\S]*?)```/g);
  for (const match of jsonBlocks) {
    try {
      const parsed = JSON.parse(match[1]);
      if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
        // verify structure
        const firstKey = Object.keys(parsed)[0];
        if (Array.isArray(parsed[firstKey])) {
          return parsed;
        }
      }
    } catch {}
  }

  // 3. Try parsing markdown tables under pack headers (e.g. ### Pack 1: Bollywood Party)
  const packs = {};
  const sections = content.split(/^###\s+/m);
  for (const section of sections) {
    const lines = section.trim().split('\n');
    const header = lines[0] || '';
    let packKey = null;
    if (/bollywood/i.test(header)) packKey = 'bollywood';
    else if (/pop/i.test(header)) packKey = 'pop';
    else if (/hip\s*hop/i.test(header)) packKey = 'hiphop';
    else if (/dance|house/i.test(header)) packKey = 'dance';

    if (packKey) {
      packs[packKey] = [];
      for (const line of lines.slice(1)) {
        // Match format: | Title | Artist | `id` |
        const tableMatch = line.match(/^\|\s*\d+\s*\|\s*([^|]+)\|\s*([^|]+)\|\s*`?([a-zA-Z0-9_-]{11})`?\s*\|/);
        if (tableMatch) {
          packs[packKey].push({
            title: tableMatch[1].trim(),
            artist: tableMatch[2].trim(),
            id: tableMatch[3].trim()
          });
          continue;
        }
        // Match numbered list: 1. Title — Artist (`id`)
        const listMatch = line.match(/^\d+\.\s+([^\—\-]+)[\—\-]\s+([^\(]+)\s*\(`?([a-zA-Z0-9_-]{11})`?\)/);
        if (listMatch) {
          packs[packKey].push({
            title: listMatch[1].trim(),
            artist: listMatch[2].trim(),
            id: listMatch[3].trim()
          });
        }
      }
    }
  }

  if (Object.keys(packs).length > 0) {
    return packs;
  }

  throw new Error(`Could not parse PACKS from ${filePath}`);
}

async function checkVideo(id) {
  const url = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`;
  try {
    const res = await fetch(url);
    if (res.status === 200) {
      const data = await res.json();
      return { ok: true, status: 200, title: data.title, author: data.author_name };
    }
    return { ok: false, status: res.status, error: `HTTP ${res.status}` };
  } catch (err) {
    return { ok: false, status: 0, error: err.message };
  }
}

async function main() {
  const targetFile = findSourceFile(process.argv[2]);
  console.log(`Checking Booth starter packs from: ${targetFile}\n`);

  const packs = parsePacksFromFile(targetFile);
  const packKeys = Object.keys(packs);

  if (packKeys.length === 0) {
    console.error('Error: No packs found.');
    process.exit(1);
  }

  let allPacksPass = true;
  const summary = [];

  for (const packKey of packKeys) {
    const tracks = packs[packKey];
    console.log(`=== Pack: ${packKey} (${tracks.length} tracks) ===`);
    let okCount = 0;

    for (let i = 0; i < tracks.length; i++) {
      const track = tracks[i];
      const result = await checkVideo(track.id);
      if (result.ok) {
        okCount++;
        console.log(`  ✓ [${i + 1}/${tracks.length}] ${track.title} - ${track.artist} (${track.id})`);
      } else {
        console.error(`  ✗ [${i + 1}/${tracks.length}] ${track.title} - ${track.artist} (${track.id}) -> Error: ${result.error}`);
      }
    }

    const passed = okCount >= MIN_OK_PER_PACK;
    if (!passed) allPacksPass = false;

    summary.push({
      pack: packKey,
      total: tracks.length,
      ok: okCount,
      passed: passed ? 'PASS' : 'FAIL'
    });
    console.log(`Pack Result: ${okCount}/${tracks.length} OK (Min required: ${MIN_OK_PER_PACK})\n`);
  }

  console.log('================ SUMMARY ================');
  console.table(summary);

  if (allPacksPass) {
    console.log('\nAll packs passed health check!');
    process.exit(0);
  } else {
    console.error('\nOne or more packs failed health check (fewer than 20 OK tracks).');
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Checker error:', err);
  process.exit(1);
});
