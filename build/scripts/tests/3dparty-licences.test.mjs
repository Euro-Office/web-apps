/**
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Run from web-apps/build/: npm run test:scripts
// The packages ship 3DPARTY.md with LICENSES/, so every listed library needs its text there.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../../../', import.meta.url);

test('every 3DPARTY.md library links an existing text in LICENSES/', () => {
    const lines = readFileSync(new URL('3DPARTY.md', root), 'utf8').split('\n').filter(line => line.startsWith('- '));
    assert.ok(lines.length);
    for (const line of lines) {
        const entry = line.match(/^- (\S+) \((.*)\)$/);
        assert.ok(entry, `unexpected 3DPARTY.md line format: ${line}`);
        const texts = [...entry[2].matchAll(/\]\((LICENSES\/[^)]+)\)/g)].map(m => m[1]);
        assert.ok(texts.length, `${entry[1]} links no text in LICENSES/`);
        for (const text of texts)
            assert.ok(existsSync(new URL(text, root)), `${entry[1]}: ${text} is missing`);
    }
});

test('3DPARTY.md versions match the versions the builds resolve', () => {
    const resolved = lock => Object.fromEntries(Object.entries(JSON.parse(readFileSync(new URL(lock, root), 'utf8')).packages)
        .filter(([path]) => /^node_modules\/[^/]+$/.test(path)).map(([path, pkg]) => [path.slice('node_modules/'.length), pkg.version]));
    const desktop = resolved('build/package-lock.json');
    const mobile = resolved('vendor/framework7-react/npm-shrinkwrap.json');
    const listed = readFileSync(new URL('3DPARTY.md', root), 'utf8').split('\n')
        .map(line => line.match(/^- (\S+) \(\[[^\]]+\]\([^)]+\), \[(?:\S+@|v)?([^\]]+)\]/)).filter(Boolean);
    // The shipped less is the copy in vendor/less; the build's own less only compiles the styles.
    const vendored = new Set(['less']);
    let checked = 0;
    for (const [, name, version] of listed) {
        if (vendored.has(name)) continue;
        const pins = [desktop[name], mobile[name]].filter(Boolean);
        if (!pins.length) continue;
        checked++;
        assert.ok(pins.includes(version), `${name}: 3DPARTY.md says ${version}, the builds resolve ${pins.join(', ')}`);
    }
    assert.ok(checked >= 8, `only ${checked} entries matched a lock file`);
});
