/**
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Run from web-apps/build/: npm run test:scripts
//
// editor-wopi.ejs merges the docs_api_config form field into the editor
// config with an inline mergeDeep helper. These tests take that helper out
// of the template and run it in a separate context.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const TEMPLATE = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
    '../../../apps/api/wopi/editor-wopi.ejs');

// Returns the source of `var <name> = function(...) {...}` from the template.
function extractFunction(source, name) {
    const start = source.indexOf(`var ${name} = function`);
    assert.notEqual(start, -1, `${name} not found in editor-wopi.ejs`);
    let depth = 0;
    for (let i = source.indexOf('{', start); i < source.length; i++) {
        if (source[i] === '{') depth++;
        else if (source[i] === '}' && --depth === 0)
            return source.slice(start, i + 1) + ';';
    }
    assert.fail(`${name} has no closing brace`);
}

const template = fs.readFileSync(TEMPLATE, 'utf8');
const helpers = extractFunction(template, 'isObject') + '\n' + extractFunction(template, 'mergeDeep');

// Merges `json` (parsed inside the context, as the page does) into `config`
// and reports the result and any properties that ended up on Object.prototype.
function merge(config, json) {
    const context = vm.createContext({ config, json });
    return JSON.parse(vm.runInContext(`${helpers}
        var result = mergeDeep(JSON.parse(JSON.stringify(config)), JSON.parse(json));
        JSON.stringify({ result: result, inherited: Object.keys(Object.prototype) });
    `, context));
}

const defaults = {
    width: '100%',
    editorConfig: { customization: { about: true }, coEditing: { change: false } },
};

test('docs_api_config keys cannot reach Object.prototype', () => {
    const cases = [
        '{"__proto__":{"marker1":"x"}}',
        '{"editorConfig":{"__proto__":{"marker2":"x"}}}',
        '{"editorConfig":{"customization":{"__proto__":{"marker3":"x"}}}}',
        '{"constructor":{"prototype":{"marker4":"x"}}}',
        '{"editorConfig":{"constructor":{"prototype":{"marker5":"x"}}}}',
    ];
    for (const json of cases) {
        const { result, inherited } = merge(defaults, json);
        assert.deepEqual(inherited, [], json);
        assert.deepEqual(result, defaults, json);
    }
});

test('docs_api_config still merges nested settings into the defaults', () => {
    const { result, inherited } = merge(defaults, JSON.stringify({
        type: 'desktop',
        editorConfig: {
            lang: 'de',
            customization: { goback: { url: 'https://example.com' }, about: false },
            plugins: { autostart: ['a', 'b'] },
        },
    }));
    assert.deepEqual(inherited, []);
    assert.deepEqual(result, {
        width: '100%',
        type: 'desktop',
        editorConfig: {
            customization: { about: false, goback: { url: 'https://example.com' } },
            coEditing: { change: false },
            lang: 'de',
            plugins: { autostart: ['a', 'b'] },
        },
    });
});
