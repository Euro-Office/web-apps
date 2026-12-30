/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// HintManager hands out the Alt key tips when Alt is pressed and released.
// The tests press Alt on a few buttons of their own and read the letters back.
define([
    'common/main/lib/util/utils',
    'common/main/lib/component/Button'
], function () {
    describe('Common.UI.HintManager key tip order', function () {
        var saved, $box;

        var ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');

        var pressAlt = function () {
            $(document).trigger($.Event('keydown', {keyCode: Common.UI.Keys.ALT, altKey: true}));
            $(document).trigger($.Event('keyup', {keyCode: Common.UI.Keys.ALT}));
        };

        var tip = function (name) {
            return $box.find('[data-name="' + name + '"]').attr('data-hint-title-lang');
        };

        var index = function (letter) {
            return ALPHABET.indexOf((letter || '').toLowerCase());
        };

        var addButton = function (name, last) {
            var $btn = $('<button data-hint="0" style="width:20px;height:20px;"></button>').attr('data-name', name);
            last && $btn.attr('data-hint-order', 'last');
            $box.append($btn);
            return $btn;
        };

        before(function (done) {
            saved = {
                storage: Common.localStorage,
                loadConfig: Common.Utils.loadConfig,
                center: Common.NotificationCenter
            };
            // Other suites listen for app:ready too, so HintManager gets a channel of its own.
            Common.NotificationCenter = _.extend({}, Backbone.Events);
            Common.localStorage = {getKeysFilter: function () { return 'test-'; }};
            Common.Utils.InternalSettings.set('test-settings-show-alt-hints', true);
            // The letters are normally fetched from alphabetletters.json.
            Common.Utils.loadConfig = function (url, callback) { callback({en: ALPHABET}); };

            require(['common/main/lib/controller/HintManager'], function () {
                Common.UI.HintManager.init({asc_enableKeyEvents: function () {}});
                Common.NotificationCenter.trigger('app:ready', {lang: 'en'});
                done();
            }, done);
        });

        after(function () {
            Common.localStorage = saved.storage;
            Common.Utils.loadConfig = saved.loadConfig;
            Common.NotificationCenter = saved.center;
            Common.Utils.InternalSettings.set('test-settings-show-alt-hints', undefined);
        });

        var editors = ['DE', 'PE', 'SSE', 'PDFE', 'VE'], savedEditors;

        beforeEach(function () {
            // HintManager has extra rules for some editors; other suites may leave theirs set.
            savedEditors = {};
            editors.forEach(function (name) {
                savedEditors[name] = window[name];
                window[name] = undefined;
            });
            $box =$('<div style="position:absolute;top:100px;left:100px;"></div>').appendTo(document.body);
        });

        afterEach(function () {
            Common.UI.HintManager.clearHints();
            $box.remove();
            editors.forEach(function (name) {
                window[name] = savedEditors[name];
            });
        });

        it('gives an item marked data-hint-order="last" its letter after the others', function () {
            // first in the page, but marked to come last
            addButton('pdf', true);
            addButton('save');
            addButton('print');

            pressAlt();

            assert.isAbove(index(tip('pdf')), index(tip('save')));
            assert.isAbove(index(tip('pdf')), index(tip('print')));
        });

        it('keeps the letters of the other items when the marked item is added', function () {
            addButton('save');
            addButton('print');
            pressAlt();
            var before = [tip('save'), tip('print')];
            Common.UI.HintManager.clearHints();

            $box.find('[data-hint-title-lang]').removeAttr('data-hint-title-lang');
            addButton('pdf', true).insertBefore($box.children().first());
            pressAlt();

            assert.deepEqual([tip('save'), tip('print')], before);
        });

        it('gives a shown again item a free letter once its old one is dropped', function () {
            var $pdf = addButton('pdf', true);
            addButton('save');
            pressAlt();
            Common.UI.HintManager.clearHints();

            // Hidden from the quick access menu: the header drops its letter.
            $pdf.hide().removeAttr('data-hint-title-lang');
            // Meanwhile another button appears and gets the next free letter.
            addButton('spell');
            pressAlt();
            Common.UI.HintManager.clearHints();

            $pdf.show();
            pressAlt();

            assert.ok(tip('pdf'));
            assert.notEqual(tip('pdf'), tip('spell'));
            assert.notEqual(tip('pdf'), tip('save'));
        });
    });
});
