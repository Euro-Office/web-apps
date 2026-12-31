/**
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Run from web-apps/build/: npm run test:scripts
// The packages ship 3DPARTY.md with LICENSES/, so every listed library needs its text there.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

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

test('LICENSES/ has the licence texts of the installed npm packages', () => {
    const unchecked = new Set([
        'less', 'perfect-scrollbar', 'svg-injector', 'xregexp', // copied into vendor/
        'i18next', 'framework7', // mobile, not installed in build/
        'requirejs', // ships no licence file
    ]);
    const read = url => readFileSync(url, 'utf8').replace(/\s+/g, ' ').trim();
    const listed = [...readFileSync(new URL('3DPARTY.md', root), 'utf8')
        .matchAll(/^- (\S+) \(\[[^\]]+\]\((LICENSES\/[^)]+)\)/gm)];
    assert.ok(listed.length);
    for (const [, name, text] of listed) {
        if (unchecked.has(name)) continue;
        const pkg = new URL(`build/node_modules/${name}/`, root);
        // dompurify is used under Apache-2.0, not under its LICENSE-MPL.
        const files = readdirSync(pkg).filter(file => /^((mit-)?licen[sc]e|thirdpartynotices)(\.\w+)?$/i.test(file));
        assert.ok(files.length, `${name} ships no licence file`);
        for (const file of files)
            assert.ok(read(new URL(text, root)).includes(read(new URL(file, pkg))), `${name}: ${text} differs from the package's ${file}, update it`);
    }
});
