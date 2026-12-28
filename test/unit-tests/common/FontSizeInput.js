/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

define(['unit-tests/loadEditorModule'], function (loader) {
    loader.editors.forEach(function (editor) {
        describe('Font size field in ' + editor, function () {
            var Toolbar, savedWarning;

            before(function () {
                savedWarning = Common.UI.warning;
                Common.UI.warning = function () {};
                return loader.loadController(editor, 'Toolbar').then(function (controller) { Toolbar = controller; });
            });

            after(function (done) {
                // the warning is shown from a timeout
                setTimeout(function () { Common.UI.warning = savedWarning; done(); }, 10);
            });

            var accepts = function (value) {
                var e = $.Event('change'),
                    toolbar = _.extend(Object.create(Toolbar.prototype), {_state: {}, _getApiTextSize: function () { return 11; }});
                toolbar.onFontSizeChanged(true, {store: new Backbone.Collection(), setRawValue: function () {}}, {value: value}, e);
                return !e.isDefaultPrevented();
            };

            it('accepts a size with spaces around it', function () {
                assert.isTrue(accepts('12'));
                assert.isTrue(accepts(' 12 '));
                assert.isTrue(accepts(' 10.5'));
            });

            it('rejects text and only spaces', function () {
                assert.isFalse(accepts('abc'));
                assert.isFalse(accepts('1 2'));
                assert.isFalse(accepts('  '));
            });
        });
    });
});
