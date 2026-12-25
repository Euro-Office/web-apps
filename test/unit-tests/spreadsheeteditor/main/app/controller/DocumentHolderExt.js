/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

define([], function () {
    function loadController(done) {
        // The extension patches the real controller's prototype; a bare one is enough here.
        window.SSE = window.SSE || {};
        SSE.Controllers = SSE.Controllers || {};
        SSE.Controllers.DocumentHolder = SSE.Controllers.DocumentHolder || function () {};
        window.Asc = window.Asc || {};
        Asc.c_oAscChartTypeSettings = Asc.c_oAscChartTypeSettings || {};
        require(['spreadsheeteditor/main/app/controller/DocumentHolderExt'], function () { done(); }, done);
    }

    describe('SSE.Controllers.DocumentHolder Remove Checkbox', function () {
        before(loadController);

        it('removes the checkbox from the selected cells', function () {
            var calls = [];
            var controller = Object.create(SSE.Controllers.DocumentHolder.prototype);
            controller.api = {asc_removeCheckbox: function () { calls.push('asc_removeCheckbox'); }};

            controller.onRemoveCheckbox();

            assert.deepEqual(calls, ['asc_removeCheckbox']);
        });
    });

    describe('SSE.Controllers.DocumentHolder open filter window', function () {
        before(loadController);

        // Returns whether the window is still open after one asc_onSelectionChanged
        function staysOpen(isCoEditingRefresh, isActual) {
            var closed = false, options = {};
            var controller = Object.create(SSE.Controllers.DocumentHolder.prototype);
            controller.mouse = {};
            controller.api = {asc_isAutoFilterOptionsActual: function (value) {
                assert.strictEqual(value, options);
                return isActual;
            }};
            controller.dlgFilter = {
                configTo: options,
                isVisible: function () { return true; },
                close: function () { closed = true; }
            };
            controller.onSelectionChanged({asc_getIsCoEditingRefresh: function () { return isCoEditingRefresh; }});
            return !closed;
        }

        it('stays open when a co-editor changes something else', function () {
            assert.isTrue(staysOpen(true, true));
        });

        it('closes when a co-editor changes its filter or values', function () {
            assert.isFalse(staysOpen(true, false));
        });

        it('closes when the user moves the selection', function () {
            assert.isFalse(staysOpen(false, true));
        });
    });
});
