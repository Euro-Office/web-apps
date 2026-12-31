/**
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Run from web-apps/build/: npm run test:scripts
//
// editor-wopi.ejs maps CheckFileInfo onto the editor permissions. canComment is
// an inline helper in that template; take it out and run it in a separate
// context, like wopi-merge.test.mjs does for mergeDeep.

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
vm.runInContext(extractFunction(template, 'canReview') + '\n' +
    extractFunction(template, 'canComment'), context);
const canReview = context.canReview;
const canComment = context.canComment;

test('a WOPI reviewer can comment without UserCanWrite', () => {
    const fileInfo = { UserCanReview: true, SupportsReviewing: true, UserCanWrite: false };
    assert.equal(canComment(false, canReview(fileInfo), fileInfo), true);
});

test('a WOPI editor and a UserCanOnlyComment user can still comment', () => {
    assert.equal(canComment(true, true, {}), true);
    assert.equal(canComment(false, false, { UserCanOnlyComment: true }), true);
});

test('a viewer without review or comment permission cannot comment', () => {
    const fileInfo = { UserCanReview: false, UserCanWrite: false };
    assert.equal(canComment(false, canReview(fileInfo), fileInfo), false);
    assert.equal(canComment(false, canReview({}), {}), false);
});

test('SupportsReviewing=false turns both review and review-based comments off', () => {
    const fileInfo = { UserCanReview: true, SupportsReviewing: false, UserCanWrite: false };
    assert.equal(canReview(fileInfo), false);
    assert.equal(canComment(false, canReview(fileInfo), fileInfo), false);
});
