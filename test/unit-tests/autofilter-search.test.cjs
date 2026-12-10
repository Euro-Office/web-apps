/**
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
'use strict';

const assert = require('node:assert');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const source = read('apps/spreadsheeteditor/main/app/view/AutoFilterDialog.js');
const match = source.match(/SSE\.Views\.AutoFilterDialog\.eoSearchPattern = function \(value\) \{([\s\S]*?)\n    \};/);
assert(match, 'eoSearchPattern should be exported for tests');
const SSE = { Views: { AutoFilterDialog: {} } };
new Function('SSE', `${match[0]}`)(SSE);
const eoSearchPattern = SSE.Views.AutoFilterDialog.eoSearchPattern;
const matches = (pattern, value) => new RegExp(eoSearchPattern(pattern), 'i').test(value);

test('Excel wildcards are translated to a case-insensitive contains RegExp', () => {
    assert.ok(matches('RC*99', 'RC-12399'));
    assert.ok(matches('RC*99', 'RC-99'));
    assert.ok(!matches('RC*99', 'RB-99'));
    assert.ok(matches('1.2*2500*1250*', '1.2*2500*1250*14'));
    assert.ok(matches('1.2*2500*1250*', '1.2x2500y1250'));
    assert.ok(matches('a?c', 'abc'));
    assert.ok(!matches('a?c', 'ac'));
    assert.ok(matches('5~*2', '5*2'));
    assert.ok(!matches('5~*2', '5x2'));
    assert.ok(matches('(1)', '(1)'));
    assert.ok(matches('[a]', '[a]'));
});

test('the search RegExp has no global flag, avoiding lastIndex state', () => {
    assert.doesNotMatch(source, /new RegExp\([^)]*,\s*'ig'\)/);
    assert.match(source, /new RegExp\(SSE\.Views\.AutoFilterDialog\.eoSearchPattern\(value\), 'i'\)/);
});

test('typing is debounced and Enter rebuilds immediately', () => {
    assert.match(source, /me\.clearSearchTimer\(\);\s*\n\s*me\.searchTimer = _\.delay\(function \(\) \{ me\.searchTimer = undefined; me\.setupDataCells\(\); \}, 250\);/);
    assert.match(source, /event\.keyCode == Common\.UI\.Keys\.RETURN[\s\S]*?me\.clearSearchTimer\(\);\s*\n\s*me\.setupDataCells\(\);/);
});

test('the list is capped at 10,000 values and hidden states are preserved', () => {
    assert.match(source, /visibleValueCount >= 10000/);
    assert.match(source, /textNotAllItems\s*:\s*'Not all items showing'/);
    assert.match(source, /for \(var throughIndex = 2; throughIndex < idxs\.length; throughIndex\+\+\)/);
    assert.match(read('apps/spreadsheeteditor/main/locale/en.json'), /"SSE\.Views\.AutoFilterDialog\.textNotAllItems": "Not all items showing"/);
    assert.match(read('apps/spreadsheeteditor/main/locale/fr.json'), /"SSE\.Views\.AutoFilterDialog\.textNotAllItems": "Tous les éléments ne sont pas affichés"/);
    assert.match(read('apps/spreadsheeteditor/main/locale/de.json'), /"SSE\.Views\.AutoFilterDialog\.textNotAllItems": "Nicht alle Elemente werden angezeigt"/);
});

test('bulk selection during a search never touches values that do not match (#99)', () => {
    assert.match(source, /if \(!me\.filter \|\| \(me\.filterMatches && me\.filterMatches\[throughIndex\]\)\)\s*\n\s*idxs\[throughIndex\] = check;/);
    assert.match(source, /filterMatches\[throughIndex\] = applyfilter;/);
    assert.match(source, /hiddenMatches\.push\(throughIndex\);/);
    assert.match(source, /\(this\.hiddenMatches \|\| \[\]\)\.forEach\(function\(throughIndex\) \{\s*\n\s*arr\[throughIndex-2\]\.asc_setVisible\(!!me\.filteredIndexes\[throughIndex\]\);/);
});

test('the debounce timer helper belongs to AutoFilterDialog, not to another dialog (#99)', () => {
    const start = source.indexOf('SSE.Views.AutoFilterDialog = Common.UI.Window.extend(');
    assert.ok(start > 0);
    const before = source.slice(0, start), inside = source.slice(start);
    assert.doesNotMatch(before, /clearSearchTimer/);
    assert.match(inside, /clearSearchTimer: function \(\) \{\s*\n\s*if \(this\.searchTimer\)/);
});
