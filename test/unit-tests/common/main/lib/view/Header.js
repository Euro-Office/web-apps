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
});
