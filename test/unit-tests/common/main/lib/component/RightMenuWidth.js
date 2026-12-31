/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// updateWidth() runs on theme change in every editor's right menu. All other
// dependencies of the views are left out.
(function () {
    var parts = ['Paragraph', 'Image', 'Chart', 'Table', 'Shape', 'Slide', 'TextArt', 'MailMerge', 'Signature', 'Form', 'Pivot', 'Cell', 'Slicer'],
        map = {};
    define('test/right-menu-width-stub', [], function () {});
    ['documenteditor', 'presentationeditor', 'spreadsheeteditor', 'pdfeditor'].forEach(function (editor) {
        var stubs = map[editor + '/main/app/view/RightMenu'] = {};
        ['MetricSpinner', 'CheckBox', 'Scroller', 'ListView'].forEach(function (name) {
            stubs['common/main/lib/component/' + name] = 'test/right-menu-width-stub';
        });
        parts.forEach(function (name) {
            stubs[editor + '/main/app/view/' + name + 'Settings'] = 'test/right-menu-width-stub';
        });
    });
    require.config({paths: {text: '../vendor/requirejs-text/text'}, map: map});
})();

define(['common/main/lib/util/utils', 'common/main/lib/component/Button'], function () {
    describe('Right menu width on theme change', function () {
        [['documenteditor', 'DE', 'de'], ['presentationeditor', 'PE', 'pe'], ['spreadsheeteditor', 'SSE', 'sse'], ['pdfeditor', 'PDFE', 'pdfe']].forEach(function (editor) {
            var ns = editor[1], setting = editor[2] + '-hide-right-settings';

            describe(ns, function () {
                before(function (done) {
                    window[ns] = window[ns] || {};
                    window[ns].Views = window[ns].Views || {};
                    require([editor[0] + '/main/app/view/RightMenu'], function () { done(); }, done);
                });

                afterEach(function () {
                    Common.Utils.InternalSettings.set(setting, undefined);
                });

                function widthAfterThemeChange(pluginPressed) {
                    var view = Object.create(window[ns].Views.RightMenu.prototype);
                    view.el = $('<div style="width: 450px;"><div class="right-panel" style="padding: 0 10px;"></div></div>')[0];
                    view.$el = $(view.el);
                    view.buttons = [{options: {type: 'plugin'}, pressed: pluginPressed}];
                    Common.Utils.InternalSettings.set(setting, false);
                    view.updateWidth();
                    return view.el.style.width;
                }

                it('keeps the width of an open plugin panel', function () {
                    assert.equal(widthAfterThemeChange(true), '450px');
                });

                it('resets the width of a settings panel', function () {
                    assert.notEqual(widthAfterThemeChange(false), '450px');
                });
            });
        });
    });
});
