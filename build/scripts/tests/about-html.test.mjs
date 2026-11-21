/**
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Run from web-apps/build/: npm run test:scripts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aboutHtml } from '../../about-html.mjs';

function legal(commits) {
    process.env.BUILD_COMMITS = commits;
    process.env.BUILD_DATE = '2026-11-21';
    return aboutHtml('euro-office').legal;
}

test('the About carries the 9.4 term 3 notices', () => {
    const html = legal('DocumentServer=0123456789abcdef web-apps=fedcba9876543210');
    assert.match(html, /<p>Euro-Office is based on the original ONLYOFFICE software developed by Ascensio System SIA\. Euro-Office is not affiliated with/);
    assert.doesNotMatch(html, /modified version of ONLYOFFICE|originally developed by/);
    assert.match(html, /between <span>2025-11-20<\/span> and <span>2026-11-21<\/span>/);
    // Only release builds carry the full dated record; other builds ship the note
    assert.match(html, /release builds carry the full dated record with commit references, other builds point to the git history/);
    assert.doesNotMatch(html, /ships with this program as MODIFICATIONS\.txt/);
    assert.doesNotMatch(html, /is included with this program/);
    assert.match(html, /\(AGPL-3\.0-only\) with the additional terms under its Section 7/);
    assert.match(html, /href="https:\/\/github\.com\/Euro-Office\/DocumentServer\/blob\/0123456789abcdef\/LICENSE"/);
});

test('without build commits the licence link points to our LICENSE', () => {
    const html = legal('');
    assert.match(html, /href="https:\/\/github\.com\/Euro-Office\/web-apps\/blob\/main\/LICENSE"/);
    assert.doesNotMatch(html, /gnu\.org/);
});
