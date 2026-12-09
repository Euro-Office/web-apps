/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// The function arguments window puts argument, function and formula results
// into label HTML, so values computed from cell contents must arrive as text.
define('test/formula-wizard-stub/window', [], function () {
    Common.Views = Common.Views || {};
    Common.Views.AdvancedSettingsWindow = Common.Views.AdvancedSettingsWindow || Backbone.View;
});

require.config({
    map: {
        'spreadsheeteditor/main/app/view/FormulaWizard': {
            'common/main/lib/view/AdvancedSettingsWindow': 'test/formula-wizard-stub/window'
        }
    }
});

define(['common/main/lib/util/utils'], function () {
    var PAYLOAD = 'x<img src=1 onerror="window.__wizardXss=1">';

    describe('SSE.Views.FormulaWizard results', function () {
        before(function (done) {
            window.SSE = window.SSE || {};
            SSE.Views = SSE.Views || {};
            require(['spreadsheeteditor/main/app/view/FormulaWizard'], function () { done(); }, done);
        });

        var label = function () {
            return $('<div><div></div></div>').children();
        };

        var assertText = function (lbl) {
            assert.equal(lbl.find('img').length, 0, 'no element is built from the value');
            assert.include(lbl.text(), PAYLOAD, 'the value is still shown');
        };

        it('shows function and formula results as text when opened on a formula', function () {
            var wizard = Object.create(SSE.Views.FormulaWizard.prototype);
            wizard.args = [];
            wizard.textValue = 'Formula result';
            wizard.lblFunctionResult = label();
            wizard.lblFormulaResult = label();
            wizard.lblArgDesc = label();
            wizard.panelArgs = label();
            wizard.getFooterButtons = function () { return []; };
            wizard.recalcArgTableSize = function () {};
            wizard.props = {
                asc_getArgumentMin: function () { return 0; },
                asc_getArgumentMax: function () { return 0; },
                asc_getFunctionResult: function () { return PAYLOAD; },
                asc_getFormulaResult: function () { return PAYLOAD; },
                asc_getArgumentsResult: function () {},
                asc_getArgumentsType: function () {},
                asc_getArgumentsValue: function () {}
            };
            var focusManager = Common.UI.FocusManager;
            Common.UI.FocusManager = {add: function () {}};
            try {
                wizard._setDefaults();
            } finally {
                Common.UI.FocusManager = focusManager;
            }

            assertText(wizard.lblFunctionResult);
            assertText(wizard.lblFormulaResult);
        });

        it('shows argument, function and formula results as text while typing', function () {
            var wizard = Object.create(SSE.Views.FormulaWizard.prototype);
            var arg = {argType: 0, argTypeName: 'any', lblValue: label(), argInput: {getValue: function () { return 'A1'; }}};
            wizard.args = [arg];
            wizard.textValue = 'Formula result';
            wizard.lblFunctionResult = label();
            wizard.lblFormulaResult = label();
            wizard.api = {
                asc_insertArgumentsInFormula: function () {
                    return {
                        asc_getArgumentsResult: function () { return [PAYLOAD]; },
                        asc_getFunctionResult: function () { return PAYLOAD; },
                        asc_getFormulaResult: function () { return PAYLOAD; }
                    };
                }
            };

            wizard.onInputChanging({options: {index: 0}});

            assertText(arg.lblValue);
            assertText(wizard.lblFunctionResult);
            assertText(wizard.lblFormulaResult);
        });
    });
});
