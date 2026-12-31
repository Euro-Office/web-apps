/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 *  HintManager.js
 *
 *  Unit test
 *
 *  Opening the toolbar "More" dropdown prefills the hints of the dropdown
 *  (hints:prefill) and then restores the hint state it had before. Showing the
 *  hints afterwards must still work with the restored state.
 */

define([
    'common/main/lib/util/utils',
    'common/main/lib/component/Button',
    'common/main/lib/component/Mixtbar',
    'common/main/lib/controller/HintManager'
], function () {
    describe('HintManager', function () {
        var ALT = 18,
            savedLocaleGet, savedKeys, savedLoadConfig, savedStorage, savedSettingsGet, savedReady, savedSSE;

        var press = function (keyCode) {
            $(document).trigger($.Event('keydown', {keyCode: keyCode}));
            $(document).trigger($.Event('keyup', {keyCode: keyCode}));
        };

        before(function () {
            // other suites leave a stubbed editor global behind, the hints ask it about the status bar
            savedSSE = window.SSE;
            window.SSE = undefined;
            savedLocaleGet = Common.Locale.get;
            Common.Locale.get = function () { return ''; }; // measuring a caption needs the themes
            savedKeys = Common.UI.Keys;
            savedLoadConfig = Common.Utils.loadConfig;
            savedStorage = Common.localStorage;
            savedSettingsGet = Common.Utils.InternalSettings.get;

            Common.UI.Keys = _.extend({ALT: ALT, ESC: 27, RETURN: 13, BACKSPACE: 8, DELETE: 46}, Common.UI.Keys);
            Common.localStorage = {getKeysFilter: function () { return ''; }};
            Common.Utils.loadConfig = function (url, callback) {
                callback({en: 'abcdefghijklmnopqrstuvwxyz'.split('')});
            };
            Common.Utils.InternalSettings.get = function (key) { return /show-alt-hints/.test(key) ? true : savedSettingsGet.call(this, key); };

            // other controllers listen to app:ready too, only HintManager must see it here
            savedReady = Common.NotificationCenter._events && Common.NotificationCenter._events['app:ready'];
            Common.NotificationCenter.off('app:ready');
            Common.UI.HintManager.init({asc_enableKeyEvents: function () {}});
            Common.NotificationCenter.trigger('app:ready', {lang: 'en'});
        });

        after(function () {
            Common.NotificationCenter.off('app:ready');
            if (savedReady) Common.NotificationCenter._events['app:ready'] = savedReady;
            Common.UI.HintManager.clearHints();
            window.SSE = savedSSE;
            Common.Locale.get = savedLocaleGet;
            Common.UI.Keys = savedKeys;
            Common.Utils.loadConfig = savedLoadConfig;
            Common.localStorage = savedStorage;
            Common.Utils.InternalSettings.get = savedSettingsGet;
        });

        afterEach(function () {
            Common.UI.HintManager.clearHints();
            $('#hint-fixture').remove();
        });

        it('shows the hints of the toolbar after the "More" dropdown prefilled its own', function () {
            $('<div id="hint-fixture"><div id="toolbar">' +
                '<button data-hint="0" data-hint-title="A" style="width:20px;height:20px">a</button>' +
                '<button data-hint="0" data-hint-title="B" style="width:20px;height:20px">b</button>' +
                '<div class="more-container"><button data-hint="1" style="width:20px;height:20px">c</button></div>' +
              '</div></div>').appendTo(document.body);

            Common.NotificationCenter.trigger('hints:prefill', {section: $('#toolbar'), level: 1});

            expect(function () { press(ALT); }).to.not.throw();
            expect($('.hint-div').length).to.equal(2);
        });

        describe('with the "More" dropdown of the toolbar', function () {
            var ESC = 27, listeners, clicks;

            var hints = function () {
                return $('.hint-div').toArray().map(function (el) { return el.textContent; });
            };
            var dropdown = function () { return $('#hint-fixture .more-container'); };

            beforeEach(function () {
                $('<div id="hint-fixture" style="position:fixed;top:0;left:0"><div id="toolbar" style="height:300px"><div class="toolbar">' +
                    '<button data-hint="0" data-hint-title="A" style="width:20px;height:20px">a</button>' +
                    '<div class="tabs"><ul></ul></div>' +
                    '<div class="box-panels"><div class="panel">' +
                    '<button data-hint="1" data-hint-title="P" style="width:20px;height:20px">p</button>' +
                    '</div></div></div></div></div>').appendTo(document.body);

                // remember the listeners of this toolbar, they have to go again after the test
                listeners = [];
                var on = Common.NotificationCenter.on;
                Common.NotificationCenter.on = function (events) {
                    listeners.push(_.isString(events) ? _.object([[events, arguments[1]]]) : events);
                    return on.apply(this, arguments);
                };
                var toolbar;
                try {
                    toolbar = new Common.UI.Mixtbar({el: $('#toolbar'), template: function () { return '<div>'; }, tabs: []});
                } finally {
                    Common.NotificationCenter.on = on;
                }
                toolbar.afterRender();
                toolbar.setMoreButton('home', toolbar.$('.panel'));
                dropdown().hide();
                clicks = 0;
                $('<button data-hint="1" data-hint-title="C" style="width:20px;height:20px">c</button>')
                    .on('click', function () { clicks++; })
                    .appendTo(toolbar.$moreBar);
                this.toolbar = toolbar;
                $('#hint-fixture .slot-btn-more button').trigger('click');
            });

            afterEach(function () {
                this.toolbar.clearMoreButton('home');
                listeners.forEach(function (events) { Common.NotificationCenter.off(events); });
            });

            it('shows the hints of the dropdown when it was opened by mouse', function () {
                assert.isTrue(dropdown().is(':visible'));
                press(ALT);
                assert.deepEqual(hints(), ['C']);
            });

            it('activates a control of the dropdown and hides the hints', function () {
                press(ALT);
                press('C'.charCodeAt(0));
                assert.equal(clicks, 1);
                assert.deepEqual(hints(), []);
            });

            it('closes the dropdown on Esc and shows the hints of the toolbar tab', function (done) {
                press(ALT);
                press(ESC);
                setTimeout(function () {
                    try {
                        assert.isFalse(dropdown().is(':visible'));
                        assert.sameMembers(hints(), ['P', 'MO']);
                        done();
                    } catch (e) { done(e); }
                }, 50);
            });
        });
    });
});
