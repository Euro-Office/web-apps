/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// A value field saved without a base field (baseField -1) must still open
// its settings dialog.
define('test/value-field-stub/window', [], function () {
    Common.Views = Common.Views || {};
    Common.Views.AdvancedSettingsWindow = Common.Views.AdvancedSettingsWindow || Backbone.View;
});

require.config({
    map: {
        'spreadsheeteditor/main/app/view/ValueFieldSettingsDialog': {
            'common/main/lib/view/AdvancedSettingsWindow': 'test/value-field-stub/window'
        }
    }
});

define(['common/main/lib/util/utils'], function () {
    describe('SSE.Views.ValueFieldSettingsDialog', function () {
        var asc;

        before(function (done) {
            window.SSE = window.SSE || {};
            SSE.Views = SSE.Views || {};
            require(['spreadsheeteditor/main/app/view/ValueFieldSettingsDialog'], function () { done(); }, done);
        });

        beforeEach(function () {
            asc = window.Asc;
            var FormatInfo = function () {};
            FormatInfo.prototype.asc_setType = FormatInfo.prototype.asc_setDecimalPlaces = FormatInfo.prototype.asc_setSeparator = function () {};
            window.Asc = {
                asc_CFormatCellsInfo: FormatInfo,
                c_oAscNumFormatType: {General: 0, Percent: 1},
                c_oAscShowDataAs: {Normal: 0, Difference: 1, Percent: 2, PercentDiff: 3, PercentOfTotal: 4, PercentOfRow: 5,
                    PercentOfCol: 6, PercentOfParentRow: 7, PercentOfParentCol: 8, Index: 9},
                c_oAscGroupType: {Text: 0}
            };
        });

        afterEach(function () {
            window.Asc = asc;
        });

        var combo = function () {
            return {data: null, setData: function (data) { this.data = data; }, setValue: function () {}, setDisabled: function () {}};
        };

        it('opens a value field without a base field', function () {
            var dlg = Object.create(SSE.Views.ValueFieldSettingsDialog.prototype);
            var name = function (n) { return {asc_getName: function () { return n; }}; };
            dlg.field = {
                asc_getIndex: function () { return 0; },
                asc_getName: function () { return 'Sum of Units'; },
                asc_getNumFormat: function () { return 'General'; },
                asc_getNumFormatInfo: function () { return null; },
                asc_getSubtotal: function () { return 0; },
                asc_getShowDataAs: function () { return Asc.c_oAscShowDataAs.Normal; },
                asc_getBaseField: function () { return -1; },
                asc_getBaseItem: function () { return 1048832; }
            };
            dlg.props = {
                asc_getCacheFields: function () { return [name('Units')]; },
                asc_getPivotFields: function () { return [name('Units')]; },
                asc_getFieldGroupType: function () { return null; }
            };
            dlg.api = {
                asc_getFormatCells: function () { return ['General']; },
                asc_getPivotShowValueAsInfo: function () { return null; }
            };
            dlg.lblSourceName = $('<div>');
            dlg.inputCustomName = {setValue: function () {}};
            dlg.cmbSummarize = combo();
            dlg.cmbShowAs = combo();
            dlg.cmbBaseField = combo();
            dlg.cmbBaseItem = combo();
            dlg.btnFormat = {setDisabled: function () {}};

            dlg._setDefaults(dlg.props);

            assert.deepEqual(dlg.cmbBaseItem.data, [], 'no base items without a base field');
            assert.equal(dlg.lblSourceName.text(), 'Units');
        });
    });
});
