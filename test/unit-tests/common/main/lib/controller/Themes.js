/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

define([
    'common/main/lib/util/themeinit',
    'common/main/lib/controller/Themes'
], function () {
    describe('Common.UI.Themes.setTheme', function () {
        var themes = Common.UI.Themes, previous, storage, skins, events;

        beforeEach(function () {
            previous = {
                storage: Common.localStorage,
                notifications: Common.NotificationCenter,
                api: themes.api,
                id: window.uitheme.id,
                bodyClass: document.body.className
            };
            storage = {};
            skins = [];
            events = [];
            Common.localStorage = {
                getItem: function (key) { return storage[key] || null; },
                setItem: function (key, value) { storage[key] = value; }
            };
            // Keep uitheme:changed away from listeners other tests registered
            Common.NotificationCenter = {trigger: function (name) { events.push(name); }};
            themes.api = {asc_setSkin: function (colors) { skins.push(colors); }};
            window.uitheme.id = 'theme-white';
            // validate_vars only hands colors to the SDK when the theme CSS is loaded
            document.body.style.setProperty('--toolbar-header-document', '#446995');
        });

        afterEach(function () {
            document.body.style.removeProperty('--toolbar-header-document');
            document.body.className = previous.bodyClass;
            window.uitheme.id = previous.id;
            themes.api = previous.api;
            Common.NotificationCenter = previous.notifications;
            Common.localStorage = previous.storage;
        });

        it('applies the theme and stores it', function () {
            themes.setTheme('theme-dark');

            assert.lengthOf(skins, 1);
            assert.equal(skins[0].name, 'theme-dark');
            assert.isTrue(document.body.classList.contains('theme-dark'));
            assert.equal(storage['ui-theme-id'], 'theme-dark');
            assert.equal(JSON.parse(storage['ui-theme']).id, 'theme-dark');
            assert.deepEqual(events, ['uitheme:changed']);
        });
    });
});
