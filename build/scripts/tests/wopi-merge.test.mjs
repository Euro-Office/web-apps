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

// Runs the page's two merges: `json` (parsed inside the context, as the page
// does) into `config`, then the host's `trusted` settings on top. Reports the
// result, any properties that ended up on Object.prototype, and whether the
// result still has Object.prototype as its prototype. The result leaves the
// context as JSON, which drops prototypes, so that last check has to run
// inside it.
function merge(config, json, trusted = {}) {
    const context = vm.createContext({ config, json, trusted: JSON.stringify(trusted) });
    return JSON.parse(vm.runInContext(`${helpers}
        var result = mergeDeep(JSON.parse(JSON.stringify(config)), JSON.parse(json));
        result = mergeDeep(result, JSON.parse(trusted));
        JSON.stringify({
            result: result,
            inherited: Object.keys(Object.prototype),
            plainPrototype: Object.getPrototypeOf(result) === Object.prototype,
        });
    `, context));
}

// Runs the page's own `var docs_api_config = JSON.parse(...)` line with the
// data attribute set to `json` and returns the parsed value as JSON text.
function parseLikeThePage(json) {
    const match = template.match(/var docs_api_config = (JSON\.parse\(.*\));\n/);
    assert.ok(match, 'docs_api_config parse not found in editor-wopi.ejs');
    const document = { getElementById: () => ({ getAttribute: () => json }) };
    return vm.runInContext(`JSON.stringify(${match[1]})`, vm.createContext({ document }));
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
        const { result, inherited, plainPrototype } = merge(defaults, json);
        assert.deepEqual(inherited, [], json);
        assert.deepEqual(result, defaults, json);
        assert.equal(plainPrototype, true, json);
    }
});

test('docs_api_config cannot replace the prototype of the config', () => {
    const cases = [
        '{"__proto__":null}',
        '{"__proto__":[1]}',
    ];
    for (const json of cases) {
        const { result, inherited, plainPrototype } = merge(defaults, json);
        assert.equal(plainPrototype, true, json);
        assert.deepEqual(inherited, [], json);
        assert.deepEqual(result, defaults, json);
    }
});

test('host settings merged after docs_api_config still apply', () => {
    // Stands in for the host's second merge; the page also passes handlers
    // under "events", which JSON cannot carry, so a string marks the slot.
    const trusted = {
        document: { permissions: { copy: false, print: false } },
        events: { onRequestClose: 'handler' },
    };
    const cases = [
        '{"document":{"permissions":[]}}',
        '{"document":{"permissions":true}}',
        '{"document":{"permissions":1}}',
        '{"document":[]}',
        '{"events":true}',
    ];
    for (const json of cases) {
        const { result } = merge(defaults, json, trusted);
        assert.deepEqual(result.document, trusted.document, json);
        assert.deepEqual(result.events, trusted.events, json);
    }
});

test('docs_api_config still merges nested settings into the defaults', () => {
    const { result, inherited, plainPrototype } = merge(defaults, JSON.stringify({
        type: 'desktop',
        editorConfig: {
            lang: 'de',
            customization: { goback: { url: 'https://example.com' }, about: false },
            plugins: { autostart: ['a', 'b'] },
        },
    }));
    assert.deepEqual(inherited, []);
    assert.equal(plainPrototype, true);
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

test('docs_api_config drops "__proto__" keys when it is parsed', () => {
    // mergeDeep copies arrays as they are, so a key inside one is only
    // caught here.
    const parsed = parseLikeThePage('{"editorConfig":{"lang":"de","__proto__":{"y":1},' +
        '"recent":[{"title":"a","__proto__":{"x":1}}]}}');
    assert.equal(parsed.includes('__proto__'), false, parsed);
    assert.deepEqual(JSON.parse(parsed), { editorConfig: { lang: 'de', recent: [{ title: 'a' }] } });
});
