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
