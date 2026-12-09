/**
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Run from web-apps/build/ after npm ci: npm run test:scripts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const LOCALE_JS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'apps', 'common', 'locale.js');

// Loads locale.js with ?lang=<lang> against a fake server that only has `files`,
// resolves once it has stopped fetching, and returns the fetched paths.
function loadLocale(lang, files) {
    return new Promise(resolve => {
        const fetched = [];
        let idle;
        const settle = () => { clearTimeout(idle); idle = setTimeout(() => resolve({ fetched, currentLang: ctx.Common.Locale.getCurrentLanguage() }), 20); };
        const ctx = {
            Common: {},
            location: { search: '?lang=' + lang },
            console: { log() {} },
            setTimeout,
            fetch: url => {
                fetched.push(url);
                settle();
                const file = url.replace(/^locale\//, '');
                return Promise.resolve(files.includes(file)
                    ? { ok: true, json: () => Promise.resolve({ 'A.B.c': file }) }
                    : { ok: false });
            },
        };
        ctx.window = ctx;
        vm.runInNewContext(fs.readFileSync(LOCALE_JS, 'utf8'), ctx);
    });
}

test('nb falls back to the no catalogue before English', async () => {
    const { fetched, currentLang } = await loadLocale('nb-NO', ['no.json', 'en.json']);
    assert.deepEqual(fetched, ['locale/nb.json', 'locale/no.json']);
    assert.equal(currentLang, 'no');
});

test('nb loads its own catalogue when it exists', async () => {
    const { fetched } = await loadLocale('nb', ['nb.json', 'no.json', 'en.json']);
    assert.deepEqual(fetched, ['locale/nb.json']);
});

test('4-letter languages still fall back to the 2-letter one', async () => {
    const { fetched } = await loadLocale('pt-PT', ['pt.json', 'en.json']);
    assert.deepEqual(fetched, ['locale/pt-pt.json', 'locale/pt.json']);
});

test('unknown languages still fall back to English', async () => {
    const { fetched, currentLang } = await loadLocale('xx', ['en.json']);
    assert.deepEqual(fetched, ['locale/xx.json', 'locale/en.json']);
    assert.equal(currentLang, 'en');
});

// The mobile editors load locales through i18next. i18next is not installed in
// build/, so read the fallbackLng literal from each config and check the chain
// i18next resolves from it: the language's own list, else `default`.
for (const editor of ['documenteditor', 'presentationeditor', 'spreadsheeteditor', 'visioeditor']) {
    test(`${editor} mobile: nb falls back to no before English`, () => {
        const src = fs.readFileSync(path.join(path.dirname(LOCALE_JS), '..', editor, 'mobile', 'src', 'lib', 'i18n.js'), 'utf8');
        const expr = /fallbackLng:\s*(.+?),\s*\n/.exec(src)[1];
        const fallbackLng = vm.runInNewContext('(' + expr + ')', { Common: { Locale: { defaultLang: 'en' } } });
        const chain = lng => [lng, ...[].concat(fallbackLng[lng] || fallbackLng.default || fallbackLng)];
        assert.deepEqual(chain('nb'), ['nb', 'no', 'en']);
        assert.deepEqual(chain('nl'), ['nl', 'en']);
    });
}
