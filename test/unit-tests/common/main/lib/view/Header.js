/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

define([], function () {
    describe('Common.Views.Header.canSavePdfQuick', function () {
        var canSavePdfQuick;

        before(function (done) {
            // Only the static helper is under test: keep the application bootstrap out.
            define('header-stub', [], function () {});
            require.config({map: {'common/main/lib/view/Header': {'core': 'header-stub'}}});
            require(['common/main/lib/view/Header'], function () {
                canSavePdfQuick = Common.Views.Header.canSavePdfQuick;
                done();
            }, done);
        });

        function desktopConfig(changes) {
            return _.extend({
                isDesktopApp: true,
                isOffline: true,
                canDownload: true,
                canPrint: true,
                twoLevelHeader: true
            }, changes);
        }

        ['de-', 'sse-', 'pe-'].forEach(function (prefix) {
            it('shows the button for a local file in the desktop app (' + prefix + ')', function () {
                assert.isTrue(canSavePdfQuick(desktopConfig(), prefix));
            });
        });

        ['pdfe-', 've-', '', undefined].forEach(function (prefix) {
            it('leaves it out in other editors (' + JSON.stringify(prefix) + ')', function () {
                assert.isFalse(canSavePdfQuick(desktopConfig(), prefix));
            });
        });

        it('leaves it out in the browser', function () {
            assert.isFalse(canSavePdfQuick(desktopConfig({isDesktopApp: false}), 'de-'));
        });

        it('leaves it out for a file opened from a server', function () {
            assert.isFalse(canSavePdfQuick(desktopConfig({isOffline: false}), 'de-'));
        });

        it('leaves it out without the download permission', function () {
            assert.isFalse(canSavePdfQuick(desktopConfig({canDownload: false}), 'de-'));
        });

        it('leaves it out without the print permission, whose lock it shares', function () {
            assert.isFalse(canSavePdfQuick(desktopConfig({canPrint: false}), 'de-'));
        });

        it('leaves it out with the one-level header', function () {
            assert.isFalse(canSavePdfQuick(desktopConfig({twoLevelHeader: false}), 'de-'));
        });

        it('leaves it out without a config', function () {
            assert.isFalse(canSavePdfQuick(undefined, 'de-'));
        });
    });

    // Goes through the header itself: build the title bar, start it with app:ready
    // and switch the button off the way the quick access settings do.
    describe('Common.Views.Header "Save as PDF" key tip', function () {
        var editors = ['DE', 'PE', 'SSE', 'PDFE', 'VE'];
        var saved, header;

        var config = {
            isDesktopApp: true,
            isOffline: true,
            canDownload: true,
            canPrint: true,
            twoLevelHeader: true,
            compactHeader: true,
            customization: {},
            user: {}
        };

        // The element HintManager writes the letter to.
        var hintEl = function () {
            return header.btnSavePdf.cmpEl.find('[data-hint]').addBack('[data-hint]');
        };

        before(function (done) {
            define('header-stub', [], function () {});
            require.config({map: {'common/main/lib/view/Header': {'core': 'header-stub'}}});
            require([
                'common/main/lib/util/utils',
                'common/main/lib/component/Button',
                'common/main/lib/component/Menu',
                'common/main/lib/view/Header'
            ], function () { done(); }, done);
        });

        beforeEach(function (done) {
            saved = {
                center: Common.NotificationCenter,
                storage: Common.localStorage,
                enumLock: Common.enumLock,
                tooltip: $.fn.tooltip,
                show: Backbone.View.prototype.show,
                hide: Backbone.View.prototype.hide,
                editors: _.pick(window, editors)
            };
            // Other suites leave their editor set; the header would ask it for controllers.
            editors.forEach(function (name) { window[name] = undefined; });
            // Other suites listen for app:ready too, so the header gets a channel of its own.
            Common.NotificationCenter = _.extend({}, Backbone.Events);
            Common.localStorage = {
                getKeysFilter: function () { return 'de-'; },
                getBool: function (name, defValue) { return defValue; },
                setBool: function () {}
            };
            Common.enumLock = {};
            $.fn.tooltip = function () { return this; };
            // Normally added to every view by 'core'.
            Backbone.View.prototype.show = function () { this.$el.show(); };
            Backbone.View.prototype.hide = function () { this.$el.hide(); };

            header = new Common.Views.Header({
                customization: {},
                storeUsers: _.extend({}, Backbone.Events),
                userName: 'Test'
            });
            header.getPanel('title', config);
            Common.NotificationCenter.trigger('app:ready', config);
            // The header handles app:ready asynchronously.
            setTimeout(done, 0);
        });

        afterEach(function () {
            Common.NotificationCenter = saved.center;
            Common.localStorage = saved.storage;
            Common.enumLock = saved.enumLock;
            $.fn.tooltip = saved.tooltip;
            ['show', 'hide'].forEach(function (name) {
                if (saved[name]) Backbone.View.prototype[name] = saved[name];
                else delete Backbone.View.prototype[name];
            });
            editors.forEach(function (name) { window[name] = saved.editors[name]; });
        });

        it('is dropped when the button is hidden', function () {
            assert.lengthOf(hintEl(), 1);
            hintEl().attr('data-hint-title-lang', 'AM');

            Common.NotificationCenter.trigger('quickaccess:changed', {savePdf: false});

            assert.equal(header.btnSavePdf.$el.css('display'), 'none');
            assert.isUndefined(hintEl().attr('data-hint-title-lang'));
        });

        it('is kept when another button is hidden', function () {
            hintEl().attr('data-hint-title-lang', 'AM');

            Common.NotificationCenter.trigger('quickaccess:changed', {print: false});

            assert.equal(hintEl().attr('data-hint-title-lang'), 'AM');
        });
    });
});
