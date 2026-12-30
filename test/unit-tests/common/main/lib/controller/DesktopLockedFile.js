/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Desktop.js reads the editor (window.DE/PE/SSE/...) and the desktop host (window.AscDesktopEditor)
// when it loads, so it is loaded inside before() with stubs in place, and everything is put back after().
define(['common/main/lib/util/utils'], function () {
    describe('Common.Controllers.Desktop opening a locked file', function () {
        var globals = ['DE', 'PE', 'SSE', 'PDFE', 'VE', 'AscDesktopEditor', 'on_native_message', 'Asc'],
            saved, api, header, dialogs, tips, answerOverride, fileExists, reloads;

        before(function (done) {
            saved = {
                window: {},
                desktop: Common.Controllers.Desktop,
                center: Common.NotificationCenter,
                warning: Common.UI.warning,
                tip: Common.UI.SynchronizeTip,
                themes: Common.UI.Themes,
                locale: _.pick(Common.Locale, 'get', 'getDefaultLanguage', 'getCurrentLanguage')
            };
            globals.forEach(function (name) { saved.window[name] = window[name]; });

            Common.NotificationCenter = _.extend({}, Backbone.Events);
            Common.Locale.get = function (id, opts) { return opts.default; };
            Common.Locale.getDefaultLanguage = Common.Locale.getCurrentLanguage = function () { return 'en'; };
            Common.UI.Themes = {setAvailable: function () {}};
            Common.UI.warning = function (options) { dialogs.push(options); };
            Common.UI.SynchronizeTip = function (options) {
                tips.push(options.text);
                this.on = function () { return this; };
                this.show = function () {};
            };

            window.Asc = {c_oAscRestrictionType: {View: 128}, c_oAscLocalRestrictionType: {None: 0, ReadOnly: 1, Locked: 2, Nosafe: 4}};
            window.PE = window.SSE = window.PDFE = window.VE = undefined;
            window.DE = {
                features: {},
                addListeners: function () {},
                getController: function (name) {
                    return name === 'Main' ? {api: api, appOptions: {}} : {getView: function () { return header; }};
                }
            };
            window.AscDesktopEditor = {
                execCommand: function () {},
                LocalFileGetSourcePath: function () { return '/docs/a.docx'; },
                IsLocalFileExist: function (path) { return fileExists && path === '/docs/a.docx'; },
                LocalFileReload: function () { reloads++; }
            };

            require.undef('common/main/lib/controller/Desktop');
            require(['common/main/lib/controller/Desktop'], function () {
                Common.Controllers.Desktop.init({isDesktopApp: true, isEdit: true});
                done();
            }, done);
        });

        after(function () {
            globals.forEach(function (name) { window[name] = saved.window[name]; });
            Common.Controllers.Desktop = saved.desktop;
            Common.NotificationCenter = saved.center;
            Common.UI.warning = saved.warning;
            Common.UI.SynchronizeTip = saved.tip;
            Common.UI.Themes = saved.themes;
            ['get', 'getDefaultLanguage', 'getCurrentLanguage'].forEach(function (name) { Common.Locale[name] = saved.locale[name]; });
            require.undef('common/main/lib/controller/Desktop');
        });

        function open(restriction, owner, lockFile) {
            dialogs = [];
            tips = [];
            answerOverride = undefined;
            fileExists = true;
            reloads = 0;
            header = {readOnly: false, setDocumentReadOnly: function (value) { this.readOnly = value; }};
            api = {
                restriction: restriction,
                asc_getLocalRestrictions: function () { return this.restriction; },
                asc_setLocalRestrictions: function (value) { this.restriction = value; this.viewOnly = value !== 0; },
                asc_addRestriction: function (value) { this.viewOnly = value === Asc.c_oAscRestrictionType.View; },
                asc_getLocalRestrictionsOwner: function () { return owner; },
                asc_getLocalRestrictionsLockFile: function () { return lockFile; },
                asc_overrideLocalLock: function (callback) { answerOverride = callback; },
                asc_registerCallback: function () {}
            };
            Common.NotificationCenter.trigger('document:ready');
        }

        it('asks nothing if the document itself is locked', function () {
            open(2, 'Anna', null);
            assert.lengthOf(dialogs, 0);
            assert.lengthOf(tips, 1);
            assert.equal(api.restriction, 0, 'changes can be made and saved as a copy');
            assert.isTrue(header.readOnly);
        });

        it('asks nothing for a read-only file', function () {
            open(1, '', null);
            assert.lengthOf(dialogs, 0);
            assert.lengthOf(tips, 1);
        });

        it('asks if only a lock file is in the way, and blocks editing until the answer', function () {
            open(2, 'Anna', {host: 'pc-1', date: '28.12.2026 14:05'});
            assert.lengthOf(dialogs, 1);
            assert.include(dialogs[0].msg, 'Anna');
            assert.include(dialogs[0].msg, 'pc-1');
            assert.include(dialogs[0].msg, '28.12.2026 14:05');
            assert.equal(dialogs[0].primary, 'view');
            assert.equal(dialogs[0].buttons[0].value, 'view', 'Enter presses the first button');
            assert.lengthOf(tips, 0);
            assert.isTrue(api.viewOnly);
        });

        it('leaves out what the lock file does not say', function () {
            open(2, '', {host: '', date: ''});
            assert.include(dialogs[0].msg, 'Someone');
            assert.notInclude(dialogs[0].msg, 'Computer');
            assert.notInclude(dialogs[0].msg, 'since');
            assert.notInclude(dialogs[0].msg, '%1');
        });

        it('shows the content of the lock file as text, not as HTML', function () {
            open(2, '<img src=x>', {host: '<b>$&</b>', date: '<i>'});
            assert.notMatch(dialogs[0].msg, /<(img|b|i)[ >]/);
            assert.include(dialogs[0].msg, '$&amp;');
        });

        ['view', 'close'].forEach(function (answer) {
            it('keeps the lock on "' + answer + '"', function () {
                open(2, 'Anna', {host: 'pc-1', date: ''});
                dialogs[0].callback(answer);
                assert.isUndefined(answerOverride);
                assert.lengthOf(tips, 1);
                assert.equal(api.restriction, 0);
                assert.isTrue(header.readOnly);
            });
        });

        it('edits the document once the lock is taken over', function () {
            open(2, 'Anna', {host: 'pc-1', date: ''});
            dialogs[0].callback('edit');
            assert.isFunction(answerOverride);
            assert.isTrue(api.viewOnly, 'not before the app answers');

            answerOverride(true);
            assert.isFalse(api.viewOnly);
            assert.isFalse(header.readOnly);
            assert.lengthOf(tips, 0);
        });

        describe('if the lock could not be taken over', function () {
            function fail() {
                open(2, 'Anna', {host: 'pc-1', date: ''});
                dialogs[0].callback('edit');
                answerOverride(false);
                assert.lengthOf(dialogs, 2);
                assert.isTrue(api.viewOnly, 'until the user answers');
                assert.lengthOf(tips, 0);
                return dialogs[1];
            }

            it('reloads the document', function () {
                var saved = window.onbeforeunload, dialog = fail();
                assert.deepEqual(_.pluck(dialog.buttons, 'value'), ['reload', 'view']);
                assert.equal(dialog.primary, 'reload');

                window.onbeforeunload = function () {};
                dialog.callback('reload');
                assert.isNull(window.onbeforeunload);
                window.onbeforeunload = saved;
                assert.equal(reloads, 1);
                assert.isTrue(api.viewOnly);
                assert.lengthOf(tips, 0);
            });

            ['view', 'close'].forEach(function (answer) {
                it('stays read-only on "' + answer + '"', function () {
                    fail().callback(answer);
                    assert.equal(reloads, 0);
                    assert.lengthOf(tips, 1);
                    assert.isTrue(header.readOnly);
                });
            });

            it('offers no reload if the file is gone', function () {
                open(2, 'Anna', {host: 'pc-1', date: ''});
                fileExists = false;
                dialogs[0].callback('edit');
                answerOverride(false);
                assert.deepEqual(_.pluck(dialogs[1].buttons, 'value'), ['view']);
                assert.include(dialogs[1].msg, "can't be found");
            });
        });
    });
});
