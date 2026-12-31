/**
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Run from web-apps/build/: npm run test:scripts

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const EDITORS = ['documenteditor', 'spreadsheeteditor', 'presentationeditor', 'pdfeditor', 'visioeditor'];

const tempDirs = [];
after(() => tempDirs.forEach(dir => fs.rmSync(dir, { recursive: true, force: true })));

function tempDir() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-html-'));
    tempDirs.push(dir);
    return dir;
}

function deployHtml(repoRoot = ROOT) {
    const buildRoot = tempDir();
    const res = spawnSync(process.execPath, [path.join(repoRoot, 'build/scripts/deploy-html.js')], {
        encoding: 'utf8',
        env: { ...process.env, BUILD_ROOT: buildRoot, THEME: 'euro-office' },
    });
    return { res, apps: path.join(buildRoot, 'web-apps', 'apps') };
}

// A repo with one editor page and the given theme config.
function fakeRepo(page, meta) {
    const root = tempDir();
    const write = (rel, content) => {
        fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
        fs.writeFileSync(path.join(root, rel), content);
    };
    for (const rel of ['scripts/deploy-html.js', 'theme.config.mjs', 'replacements.manifest.mjs', 'about-html.mjs']) {
        write(`build/${rel}`, fs.readFileSync(path.join(ROOT, 'build', rel)));
    }
    write('theme/euro-office/meta/config.json', JSON.stringify(meta));
    write('apps/documenteditor/main/index_loader.html.deploy', page);
    return root;
}

let deployed;
before(() => { deployed = deployHtml(); });

for (const editor of EDITORS) {
    test(`${editor} loader page points at the theme's logos`, () => {
        assert.equal(deployed.res.status, 0, deployed.res.stderr);
        const page = path.join(deployed.apps, editor, 'main', 'index_loader.html');
        const html = fs.readFileSync(page, 'utf8');
        for (const variant of ['light', 'dark']) {
            const [, src] = html.match(new RegExp(`class="loader-logo loader-logo-${variant}" src="([^"]*)"`));
            const file = path.relative(deployed.apps, path.resolve(path.dirname(page), src));
            assert.equal(path.dirname(file), 'common/main/resources/img/header');
            for (const dir of ['apps/common/main/resources/img', 'theme/euro-office/assets/img']) {
                assert.ok(fs.existsSync(path.join(ROOT, dir, 'header', path.basename(file))), `${dir} lacks ${src}`);
            }
        }
    });
}

test('the theme config chooses the loader logos', () => {
    const { res, apps } = deployHtml(fakeRepo('{{LOADER_LOGO}} {{LOADER_LOGO_DARK}}',
        { loader_logo: 'a.svg', loader_logo_dark: 'b.svg' }));
    assert.equal(res.status, 0, res.stderr);
    const html = fs.readFileSync(path.join(apps, 'documenteditor/main/index_loader.html'), 'utf8');
    assert.equal(html, '../../common/main/resources/img/header/a.svg ../../common/main/resources/img/header/b.svg');
});

test('a placeholder without a value fails the build', () => {
    const { res } = deployHtml(fakeRepo('{{NO_SUCH_TOKEN}}', {}));
    assert.equal(res.status, 1);
    assert.match(res.stderr, /no value for \{\{NO_SUCH_TOKEN\}\} in documenteditor\/main\/index_loader\.html\.deploy/);
});
