/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

require.config({paths: {text: '../vendor/requirejs-text/text'}});

define(['common/main/lib/util/utils', 'common/main/lib/component/Layout'], function () {
    describe('PDFE.Views.Viewport panel order', function () {
        var saved, el;

        before(function (done) {
            window.PDFE = window.PDFE || {};
            PDFE.Views = PDFE.Views || {};
            require(['pdfeditor/main/app/view/Viewport'], function () { done(); }, done);
        });

        beforeEach(function () {
            saved = {
                isRTL: Common.UI.isRTL, HBoxLayout: Common.UI.HBoxLayout, VBoxLayout: Common.UI.VBoxLayout, localStorage: Common.localStorage
            };
            Common.localStorage = {getBool: function () { return false; }};
            Common.UI.HBoxLayout = Common.UI.VBoxLayout = function (options) { this.items = options.items; };
            el = $('<div id="viewport"></div>').appendTo('body');
        });

        afterEach(function () {
            Common.UI.isRTL = saved.isRTL;
            Common.UI.HBoxLayout = saved.HBoxLayout;
            Common.UI.VBoxLayout = saved.VBoxLayout;
            Common.localStorage = saved.localStorage;
            el.remove();
        });

        function panels(isRTL) {
            Common.UI.isRTL = function () { return isRTL; };
            return new PDFE.Views.Viewport({el: el}).render().hlayout.items.map(function (item) {
                return item.stretch ? 'sdk' : [item.alias, item.resize.min, item.resize.max];
            });
        }

        it('has the left menu and history before the document', function () {
            assert.deepEqual(panels(false), [['left', 300, 600], ['history', 300, 600], 'sdk', ['right', -600, -260]]);
        });

        it('mirrors the panels and their resize limits in RTL', function () {
            assert.deepEqual(panels(true), [['right', 260, 600], 'sdk', ['history', -600, -300], ['left', -600, -300]]);
        });
    });
});
