/**
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Run from web-apps/build/: npm run test:scripts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const API_SRC = readFileSync(new URL('../../../apps/api/documents/api.js', import.meta.url), 'utf8');

function element(tag) {
    return { tag, style: {}, parentNode: null, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } };
}

function loadApi() {
    const parent = {
        child: null,
        replaceChild(next, prev) { prev.parentNode = null; next.parentNode = this; this.child = next; },
    };
    const placeholder = element('div');
    placeholder.parentNode = parent;
    parent.child = placeholder;
    const alerts = [];
    const window = {
        alerts,
        alert: (msg) => alerts.push(msg),
        location: { search: '' },
        addEventListener() {},
        removeEventListener() {},
        JSON,
    };
    const document = {
        currentScript: null,
        body: { style: {} },
        getElementById: (id) => (id === 'placeholder' && parent.child === placeholder ? placeholder : null),
        getElementsByTagName: () => [{ src: 'https://ds.example/web-apps/apps/api/documents/api.js' }],
        createElement: element,
    };
    vm.runInNewContext(API_SRC, { window, document, console });
    return { DocsAPI: window.DocsAPI, alerts, parent };
}

const config = (document) => ({ documentType: 'word', document: { url: 'https://files.example/a.docx', fileType: 'docx', ...document }, editorConfig: {} });

test('DocEditor rejects a config without a string document.key', () => {
    for (const key of [undefined, '', 42]) {
        const { DocsAPI, alerts, parent } = loadApi();
        new DocsAPI.DocEditor('placeholder', config({ key }));
        assert.equal(alerts.length, 1, `key=${key}`);
        assert.equal(parent.child.tag, 'div', `key=${key}: no iframe`);
    }
});

test('DocEditor opens with a document.key and adds no top-level defaults to the passed config', () => {
    const { DocsAPI, alerts, parent } = loadApi();
    const passed = config({ key: 'abc123' });
    const keys = Object.keys(passed);
    new DocsAPI.DocEditor('placeholder', passed);
    assert.deepEqual(alerts, []);
    assert.equal(parent.child.tag, 'iframe');
    assert.match(parent.child.src, /documenteditor/);
    assert.deepEqual(Object.keys(passed), keys, 'top-level defaults go to the shallow copy');
});

test('internal editors pass a string document.key to DocEditor', () => {
    const files = [
        'apps/common/main/lib/controller/ExternalDiagramEditor.js',
        'apps/common/main/lib/controller/ExternalMergeEditor.js',
        'apps/common/main/lib/controller/ExternalOleEditor.js',
    ];
    const read = (file) => readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8');
    for (const file of files) {
        const call = read(file).slice(read(file).indexOf('new DocsAPI.DocEditor('));
        assert.match(call, /document\s*:\s*\{[^}]*\bkey\s*:\s*'x+'\.replace\(/, file);
    }
    const desktop = read('apps/api/documents/index.html.desktop');
    assert.match(desktop, /const key = urlParams\["key"\] \|\| 'x+'\.replace\(/);
    assert.match(desktop, /docparams = \{\s*key: key,/);
});

test('destroyEditor blanks the iframe and puts the placeholder back right away', () => {
    const { DocsAPI, parent } = loadApi();
    const editor = new DocsAPI.DocEditor('placeholder', config({ key: 'abc123' }));
    const iframe = parent.child;
    editor.destroyEditor();
    assert.equal(iframe.src, 'about:blank');
    assert.equal(parent.child.tag, 'div');
    assert.equal(parent.child.attrs.id, 'placeholder');
});
