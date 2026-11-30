/**
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Run from web-apps/build/ after npm ci: npm run test:scripts

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VENDORS } from '../../vendor.manifest.mjs';

const REPO_ROOT    = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const NODE_MODULES = path.join(REPO_ROOT, 'build', 'node_modules');

const tempDirs = [];
after(() => tempDirs.forEach(dir => fs.rmSync(dir, { recursive: true, force: true })));

test('every vendor manifest source exists', () => {
    const missing = VENDORS
        .map(v => path.join(v.local ? path.join(REPO_ROOT, 'vendor') : NODE_MODULES, v.src))
        .filter(src => !fs.existsSync(src));
    assert.deepEqual(missing, []);
});

test('every vendor/ symlink resolves into build/node_modules', () => {
    const links = execFileSync('git', ['-C', REPO_ROOT, 'ls-files', '-s', 'vendor'], { encoding: 'utf8' })
        .split('\n').filter(l => l.startsWith('120000')).map(l => l.split('\t')[1]);
    assert.ok(links.length > 0);
    assert.deepEqual(links.filter(l => !fs.existsSync(path.join(REPO_ROOT, l))), []);
});

// jQuery 3.8.0 defers its style support tests until the frame is visible, which
// replaced our hidden-frame patch (bug 71422). Older versions need that patch back.
test('shipped jQuery is at least 3.8.0', () => {
    const jquery  = VENDORS.find(v => v.name === 'jquery');
    const version = /jQuery v(\d+)\.(\d+)\./.exec(fs.readFileSync(path.join(NODE_MODULES, jquery.src), 'utf8'));
    assert.ok(version, `no jQuery version header in ${jquery.src}`);
    const [major, minor] = version.slice(1).map(Number);
    assert.ok(major > 3 || (major === 3 && minor >= 8), version[0]);
});

function buildInto(args) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-notice-'));
    tempDirs.push(dir);
    execFileSync(process.execPath, args, {
        cwd: path.join(REPO_ROOT, 'build'),
        env: { ...process.env, BUILD_ROOT: dir, PRODUCT_VERSION: '9.9.9', BUILD_NUMBER: '1', NODE_ENV: 'production' },
        stdio: 'ignore',
    });
    return dir;
}

test('deployed vendor scripts keep their licence notice', () => {
    const dir = buildInto(['scripts/deploy-common.js']);
    const missing = VENDORS.filter(v => !v.dir && v.dest.endsWith('.js'))
        .filter(v => !/license|copyright|\(c\)/i.test(fs.readFileSync(path.join(dir, 'web-apps', v.dest), 'utf8').slice(0, 1000)))
        .map(v => v.dest);
    assert.deepEqual(missing, []);
});

test('editor bundle keeps the Backbone and Underscore copyright lines', () => {
    const dir = buildInto([path.join('node_modules', 'webpack', 'bin', 'webpack.js'), '--config', 'webpack.documenteditor.mjs']);
    const bundle = fs.readFileSync(path.join(dir, 'web-apps/apps/documenteditor/main/app.js'), 'utf8');
    assert.match(bundle, /\(c\) 2010-\d{4} Jeremy Ashkenas and DocumentCloud/);
    assert.match(bundle, /\(c\) 2009-\d{4} Jeremy Ashkenas, Julian Gonggrijp/);
});
