/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

define([
    'unit-tests/loadEditorModule',
    'common/main/lib/util/utils',
    'common/main/lib/component/ComboBox'
], function (loader) {
    describe('Common.UI.ComboBoxFonts name field', function () {
        var saved, combo, selected, container;

        before(function () {
            saved = {language: Common.Locale.getCurrentLanguage, desktop: Common.Controllers.Desktop, storage: Common.localStorage};
            window.Asc = window.Asc || {};
            Common.Locale.getCurrentLanguage = function () { return 'en'; };
            Common.Controllers.Desktop = {isActive: function () { return false; }};
            Common.localStorage = {getKeysFilter: function () { return ''; }};
            return loader.load('common/main/lib/component/ComboBoxFonts', []);
        });

        after(function () {
            Common.Locale.getCurrentLanguage = saved.language;
            Common.Controllers.Desktop = saved.desktop;
            Common.localStorage = saved.storage;
        });

        beforeEach(function () {
            selected = [];
            container = $('<div>').appendTo(document.body);
            combo = new Common.UI.ComboBoxFonts({
                el: container,
                recent: 0,
                store: new Backbone.Collection([{id: 'f1', name: 'Arial'}, {id: 'f2', name: 'Courier New'}])
            });
            combo.on('selected', function (cmp, record) { selected.push([record.name, !!record.isNewFont]); });
            combo.setRawValue('Arial');
        });

        afterEach(function () {
            Common.NotificationCenter.off('fonts:load');
            combo.stopListening();
            container.remove();
        });

        var type = function (text) {
            combo._input.val(text);
            combo.selectCandidate();
            combo._input.trigger('change');
        };

        it('finds a known font with spaces around the name', function () {
            type(' courier new ');
            assert.deepEqual(selected, [['Courier New', false]]);
            assert.equal(combo.getRawValue(), 'Courier New');
        });

        it('keeps a known font whose stored name ends with a space', function () {
            combo.store.add({id: 'f3', name: 'Odd Font '});
            type('Odd Font ');
            assert.deepEqual(selected, [['Odd Font ', false]]);
        });

        it('trims the name of an unknown font', function () {
            type('  My Font ');
            assert.deepEqual(selected, [['My Font', true]]);
        });

        ['', '   '].forEach(function (text) {
            it('restores the font for ' + JSON.stringify(text), function () {
                combo._input.val(text);
                combo.selectCandidate(true);
                combo._input.trigger('change');
                assert.deepEqual(selected, []);
                assert.equal(combo.getRawValue(), 'Arial');
            });
        });
    });
});
