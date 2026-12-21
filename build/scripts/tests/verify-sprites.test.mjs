/**
 * SPDX-FileCopyrightText: Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Run from web-apps/build/: npm run test:scripts
// Each test builds a throwaway apps/ tree, so the check is exercised on cases
// main does not currently contain. The tree is removed when the test ends.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { verify } from '../verify-sprites.mjs';

const SCRIPT = fileURLToPath(new URL('../verify-sprites.mjs', import.meta.url));

// <tmp>/apps/… so a test can also place a file next to apps/
function tree(t, files) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-sprites-'));
    t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
    const root = path.join(tmp, 'apps');
    for (const [rel, body] of Object.entries(files)) {
        const abs = path.join(root, rel);
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, body);
    }
    return root;
}

const sprite = (...ids) => `<svg>${ids.map(id => `<symbol id="${id}"></symbol>`).join('')}</svg>`;
const page = (...sheets) => `<html><body>${sheets.map(s => `<inline src="${s}" />`).join('\n')}
<script src="../../../vendor/requirejs/require.js"></script><script>require(['app']);</script></body></html>`;
const view = cls => `define(['common/main/lib/component/Button'], function () { new Common.UI.Button({ iconCls: '${cls}' }); });`;
const base = {
    'common/main/lib/component/Button.js': 'define([], function () {});',
    'ed/main/app.js': "require(['ed/main/app/view/Toolbar'], function () {});",
    'ed/main/sprite.svg': sprite('btn-a'),
};
const run = (t, files, opts = { gated: [] }) => {
    const root = tree(t, { ...base, ...files });
    return { ...verify(root, opts), root };
};

test('passes when every requested icon is in an inlined sprite', t => {
    const r = run(t, { 'ed/main/index.html.deploy': page('sprite.svg'), 'ed/main/app/view/Toolbar.js': view('toolbar__icon btn-a') });
    assert.equal(r.failed, false, r.err.join('\n'));
    assert.deepEqual(r.warn, []);
});

test('fails on a page that does not inline the sprite that defines a requested icon', t => {
    // index_loader inlines a sprite, just not the one with btn-a (#286's shape)
    const r = run(t, { 'ed/main/index.html.deploy': page('header.svg', 'sprite.svg'), 'ed/main/index_loader.html.deploy': page('header.svg'),
                       'ed/main/header.svg': sprite('btn-header'), 'ed/main/app/view/Toolbar.js': view('toolbar__icon btn-a') });
    assert.equal(r.failed, true, 'MISSING is in HARD');
    assert.match(r.err.join('\n'), /^verify-sprites: MISSING ed\/main\/index_loader\.html\.deploy[\s\S]*btn-a/m);
    assert.doesNotMatch(r.err.join('\n'), /MISSING ed\/main\/index\.html\.deploy/);
});

test('a sprite tag that points at a missing file only warns: inline-svgs.js stops the build for it', t => {
    const r = run(t, { 'ed/main/index.html.deploy': page('sprite.svg', 'nope.svg') });
    assert.equal(r.failed, false, r.err.join('\n'));
    assert.match(r.warn.join('\n'), /WARN MISSING_SHEET ed\/main\/index\.html\.deploy — nope\.svg/);
});

test('reads <inline> tags as inline-svgs.js does', t => {
    // without "/>" inline-svgs.js leaves the tag alone, so the sprite is not inlined
    const unclosed = page('header.svg', 'sprite.svg').replace('<inline src="sprite.svg" />', '<inline src="sprite.svg">');
    const bad = run(t, { 'ed/main/index.html.deploy': unclosed, 'ed/main/header.svg': sprite('btn-header'),
                         'ed/main/app/view/Toolbar.js': view('btn-a') });
    assert.equal(bad.failed, true);
    assert.match(bad.err.join('\n'), /MISSING ed\/main\/index\.html\.deploy[\s\S]*btn-a/);
    // src need not be the first attribute
    const later = page('sprite.svg').replace('<inline src=', '<inline class="x" src=');
    const ok = run(t, { 'ed/main/index.html.deploy': later, 'ed/main/app/view/Toolbar.js': view('btn-a') });
    assert.equal(ok.failed, false, ok.err.join('\n'));
});

test('picks up the icons in every branch of an iconCls expression', t => {
    const src = "define([], function () { new Common.UI.Button({ iconCls: Common.UI.isRTL() ? 'toolbar__icon btn-next' : 'toolbar__icon btn-prev', caption: 'btn-not-an-icon' }); });";
    const r = run(t, { 'ed/main/index.html.deploy': page('sprite.svg'), 'ed/main/sprite.svg': sprite('btn-next'), 'ed/main/app/view/Toolbar.js': src });
    assert.equal(r.failed, true);
    assert.match(r.err.join('\n'), /btn-prev/);
    assert.doesNotMatch(r.err.join('\n'), /btn-next|btn-not-an-icon/);
});

test('picks up the icon in the first argument of createTitleButton', t => {
    const src = "define([], function () { function createTitleButton(iconid, slot) {} createTitleButton('toolbar__icon icon--inverse btn-print', $slot, true, 'P'); });";
    const r = run(t, { 'ed/main/index.html.deploy': page('sprite.svg'), 'ed/main/app/view/Toolbar.js': src });
    assert.equal(r.failed, true);
    assert.match(r.err.join('\n'), /btn-print/);
    assert.doesNotMatch(r.err.join('\n'), /btn-P\b/);
});

test('ignores icons in commented-out code', t => {
    const r = run(t, { 'ed/main/index.html.deploy': page('sprite.svg'),
                       'ed/main/app/view/Toolbar.js': `define([], function () {\n// new Common.UI.Button({ iconCls: 'btn-gone' });\n/* iconCls: 'btn-gone2' */\n});` });
    assert.deepEqual(r.warn, []);
    assert.equal(r.failed, false, r.err.join('\n'));
});

test('skips an id that is completed by a variable', t => {
    const src = "define([], function () { new Common.UI.Button({ iconCls: 'toolbar__icon btn-text-' + dir }); new Common.UI.Button({ iconCls: `toolbar__icon btn-align-${dir}` }); new Common.UI.Button({ iconCls: 'btn-b' }); });";
    const r = run(t, { 'ed/main/index.html.deploy': page('sprite.svg'), 'ed/main/app/view/Toolbar.js': src });
    assert.match(r.err.join('\n'), /btn-b/, 'a whole id in the same file still counts');
    assert.doesNotMatch(r.err.join('\n'), /btn-text-|btn-align-/);
});

test('skips svgicon classes, which templateBtnIcon draws from another sheet', t => {
    const r = run(t, { 'ed/main/index.html.deploy': page('sprite.svg'), 'ed/main/app/view/Toolbar.js': view('svgicon chart-bar btn-x') });
    assert.deepEqual(r.warn, []);
    assert.equal(r.failed, false, r.err.join('\n'));
});

test('warns, without failing, when a declared entry does not resolve', t => {
    const r = run(t, { 'ed/main/index.html.deploy': page('sprite.svg').replace("require(['app'])", "require(['apps'])") });
    assert.equal(r.failed, false, r.err.join('\n'));
    assert.match(r.warn.join('\n'), /WARN UNRESOLVED ed\/main\/index\.html\.deploy/);
});

test('reports a page that inlines no sprite at all without failing', t => {
    const r = run(t, { 'ed/forms/index.html.deploy': page(), 'ed/forms/app.js': "require(['ed/main/app/view/Toolbar'], function () {});",
                       'ed/main/app/view/Toolbar.js': view('btn-a') });
    assert.equal(r.failed, false, r.err.join('\n'));
    assert.match(r.warn.join('\n'), /WARN NO_SPRITES ed\/forms\/index\.html\.deploy — .*btn-a/);
});

test('skips a page with no AMD entry without failing', t => {
    const r = run(t, { 'ed/embed/index.html.deploy': '<html><script src="app-all.js"></script></html>' });
    assert.equal(r.failed, false, r.err.join('\n'));
    assert.match(r.out.join('\n'), /skipped +ed\/embed\/index\.html\.deploy/);
});

test('warns, without failing, on a sprite outside apps/, and still reads it', t => {
    const r = run(t, { 'ed/main/index.html.deploy': page('../../../shared.svg'), 'ed/main/app/view/Toolbar.js': view('btn-a') });
    fs.writeFileSync(path.join(path.dirname(r.root), 'shared.svg'), sprite('btn-a'));
    const again = verify(r.root, { gated: [] });
    assert.equal(again.failed, false, again.err.join('\n'));
    assert.match(again.warn.join('\n'), /WARN SHEET_OUTSIDE/);
});

test('discovers editors instead of listing them', t => {
    const r = run(t, { 'neweditor/main/index.html.deploy': page('sprite.svg'), 'neweditor/main/sprite.svg': sprite('btn-z'),
                       'neweditor/main/app.js': "require(['ed/main/app/view/Toolbar'], function () {});",
                       'ed/main/app/view/Toolbar.js': view('btn-a') });
    assert.match(r.err.join('\n'), /MISSING neweditor\/main\/index\.html\.deploy/);
});

const gate = { icons: ['btn-gated'], file: 'common/main/lib/view/Shared.js', when: 'this.appConfig.canX', flag: 'canX', editors: ['ed'] };
const gatedFiles = {
    'common/main/lib/view/Shared.js': "define([], function () { if (this.appConfig.canX) new Common.UI.Button({ iconCls: 'btn-gated' }); });",
    'ed/main/app.js': "require(['common/main/lib/view/Shared'], function () {});",
    'ed/main/app/controller/Main.js': 'this.appOptions.canX = true;',
    'other/main/app.js': "require(['common/main/lib/view/Shared'], function () {});",
    'other/main/sprite.svg': sprite('btn-a'),
    'other/main/index.html.deploy': page('sprite.svg'),
};

test('a gated icon is only required on the editors that show it', t => {
    const ok = run(t, { ...gatedFiles, 'ed/main/sprite.svg': sprite('btn-gated'), 'ed/main/index.html.deploy': page('sprite.svg') }, { gated: [gate] });
    assert.deepEqual(ok.warn, []);
    assert.equal(ok.failed, false, ok.err.join('\n'));
    const bad = run(t, { ...gatedFiles, 'ed/main/index.html.deploy': page('sprite.svg') }, { gated: [gate] });
    assert.match(bad.err.join('\n'), /MISSING ed\/main\/index\.html\.deploy[\s\S]*btn-gated/);
});

test('a gated icon is still required when another module on the page requests it', t => {
    // another view in the "other" editor starts using the icon for every user
    const r = run(t, { ...gatedFiles, 'ed/main/sprite.svg': sprite('btn-gated'), 'ed/main/index.html.deploy': page('sprite.svg'),
                       'other/main/app.js': "require(['common/main/lib/view/Shared', 'other/main/app/view/Toolbar'], function () {});",
                       'other/main/app/view/Toolbar.js': view('btn-gated') }, { gated: [gate] });
    assert.equal(r.failed, true);
    assert.match(r.err.join('\n'), /MISSING other\/main\/index\.html\.deploy[\s\S]*btn-gated/);
});

test('a stale gate warns, without failing, when its condition disappears, another editor sets the flag, or the icon is gone', t => {
    const files = { ...gatedFiles, 'ed/main/sprite.svg': sprite('btn-gated'), 'ed/main/index.html.deploy': page('sprite.svg') };
    const cond = run(t, { ...files, 'common/main/lib/view/Shared.js': "define([], function () { new Common.UI.Button({ iconCls: 'btn-gated' }); });" }, { gated: [gate] });
    assert.match(cond.warn.join('\n'), /WARN STALE_GATE .*no longer appears/);
    const commented = run(t, { ...files, 'common/main/lib/view/Shared.js': "define([], function () {\n// if (this.appConfig.canX)\nnew Common.UI.Button({ iconCls: 'btn-gated' }); });" }, { gated: [gate] });
    assert.match(commented.warn.join('\n'), /WARN STALE_GATE .*no longer appears/);
    const flag = run(t, { ...files, 'other/main/app/controller/Main.js': 'this.appOptions.canX = true;' }, { gated: [gate] });
    assert.equal(flag.failed, false, flag.err.join('\n'));
    assert.match(flag.warn.join('\n'), /WARN STALE_GATE .*canX is now also set in other/);
    const dead = run(t, { ...files, 'common/main/lib/view/Shared.js': 'define([], function () { if (this.appConfig.canX) {} });' }, { gated: [gate] });
    assert.equal(dead.failed, false, dead.err.join('\n'));
    assert.match(dead.warn.join('\n'), /WARN STALE_GATE btn-gated — no longer requested/);
});

test('runs when started through a symlink', t => {
    const root = tree(t, { ...base, 'ed/main/index.html.deploy': page('sprite.svg'), 'ed/main/app/view/Toolbar.js': view('btn-gone') });
    const tmp = path.dirname(root);
    const scripts = path.join(tmp, 'build', 'scripts');
    fs.mkdirSync(scripts, { recursive: true });
    fs.copyFileSync(SCRIPT, path.join(scripts, 'verify-sprites.mjs'));
    fs.symlinkSync(scripts, path.join(tmp, 'link'), 'junction');   // junction: no admin rights needed on Windows
    const r = spawnSync(process.execPath, [path.join(tmp, 'link', 'verify-sprites.mjs')], { encoding: 'utf8' });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /MISSING ed\/main\/index\.html\.deploy[\s\S]*btn-gone/);
});
