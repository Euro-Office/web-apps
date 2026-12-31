/**
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Run from web-apps/build/: npm run test:scripts
//
// editor-wopi.ejs answers Get_User_State from lastUserActivity, updated by the
// onUserActivity editor event. Take the state helper out of the template and
// run it in a separate context, like wopi-merge.test.mjs does for mergeDeep.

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
const context = vm.createContext({});
vm.runInContext(extractFunction(template, 'getUserState'), context);
const getUserState = context.getUserState;

test('a freshly opened document is active', () => {
    assert.deepEqual({ ...getUserState(10000, 10000) }, { State: 'active', Elapsed: 0 });
});

test('recent activity is active and Elapsed is whole seconds', () => {
    assert.deepEqual({ ...getUserState(29999, 10000) }, { State: 'active', Elapsed: 19 });
});

test('30 seconds without input is idle', () => {
    assert.deepEqual({ ...getUserState(40000, 10000) }, { State: 'idle', Elapsed: 30 });
    assert.deepEqual({ ...getUserState(90000, 10000) }, { State: 'idle', Elapsed: 80 });
});

test('a clock that moved backwards still reports zero Elapsed', () => {
    assert.deepEqual({ ...getUserState(5000, 10000) }, { State: 'active', Elapsed: 0 });
});

test('the template wires Get_User_State and onUserActivity', () => {
    assert.match(template, /'Get_User_State': function/);
    assert.match(template, /_postMessage\('Get_User_State_Resp'/);
    assert.match(template, /"onUserActivity": onUserActivity/);
    assert.match(template, /lastUserActivity = Date\.now\(\);/);
});
