/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// themeinit.js runs once when the page loads and reads localStorage and
// matchMedia, so each case runs a fresh copy of it with its own stubs.
define([], function () {
    describe('window.uitheme theme ids', function () {
        var source, saved, contrast;
        var keys = ['ui-theme-id', 'content-theme', 'ui-theme'];

        function run(stored) {
            keys.forEach(function (key) {
                stored && stored[key] ? localStorage.setItem(key, stored[key]) : localStorage.removeItem(key);
            });
            window.uitheme = {};
            new Function(source)();
            return window.uitheme;
        }

        before(function () {
            var xhr = new XMLHttpRequest();
            xhr.open('GET', '../../../apps/common/main/lib/util/themeinit.js', false);
            xhr.send();
            source = xhr.responseText;

            saved = {uitheme: window.uitheme, matchMedia: window.matchMedia, style: document.documentElement.getAttribute('style')};
            keys.forEach(function (key) { saved[key] = localStorage.getItem(key); });
            window.matchMedia = function (query) {
                return {matches: query.indexOf('prefers-contrast') > -1 ? contrast : false};
            };
        });

        beforeEach(function () {
            contrast = false;
        });

        after(function () {
            window.uitheme = saved.uitheme;
            window.matchMedia = saved.matchMedia;
            keys.forEach(function (key) {
                saved[key] === null ? localStorage.removeItem(key) : localStorage.setItem(key, saved[key]);
            });
            saved.style === null ? document.documentElement.removeAttribute('style') : document.documentElement.setAttribute('style', saved.style);
        });

        it('maps legacy ids to the remaining themes', function () {
            var uitheme = run();
            assert.equal(uitheme.normalize_id('theme-light'), 'theme-white');
            assert.equal(uitheme.normalize_id('theme-classic-light'), 'theme-white');
            assert.equal(uitheme.normalize_id('theme-gray'), 'theme-white');
            assert.equal(uitheme.normalize_id('theme-dark'), 'theme-night');
            assert.equal(uitheme.normalize_id('theme-contrast-dark'), 'theme-eo-contrast-dark');
        });

        it('keeps current and unknown ids unchanged', function () {
            var uitheme = run();
            ['theme-system', 'theme-white', 'theme-night', 'theme-eo-contrast-light', 'theme-eo-contrast-dark', 'theme-custom'].forEach(function (id) {
                assert.equal(uitheme.normalize_id(id), id);
            });
        });

        it('migrates a stored legacy id once', function () {
            var uitheme = run({'ui-theme-id': 'theme-dark'});
            assert.equal(uitheme.id, 'theme-night');
            assert.equal(localStorage.getItem('ui-theme-id'), 'theme-night');
        });

        it('leaves a stored current id alone', function () {
            var uitheme = run({'ui-theme-id': 'theme-eo-contrast-light'});
            assert.equal(uitheme.id, 'theme-eo-contrast-light');
            assert.equal(localStorage.getItem('ui-theme-id'), 'theme-eo-contrast-light');
        });

        it('picks the default themes for System without a contrast preference', function () {
            var uitheme = run();
            assert.equal(uitheme.system_theme_id(false), 'theme-white');
            assert.equal(uitheme.system_theme_id(true), 'theme-night');
        });

        it('picks the high contrast themes for System with a contrast preference', function () {
            var uitheme = run();
            contrast = true;
            assert.equal(uitheme.system_theme_id(false), 'theme-eo-contrast-light');
            assert.equal(uitheme.system_theme_id(true), 'theme-eo-contrast-dark');
        });

        it('keeps Dark document off until the user turns it on', function () {
            assert.isFalse(run().iscontentdark);
            assert.isFalse(run({'ui-theme-id': 'theme-night'}).iscontentdark);
            assert.isTrue(run({'content-theme': 'dark'}).iscontentdark);
        });
    });
});
