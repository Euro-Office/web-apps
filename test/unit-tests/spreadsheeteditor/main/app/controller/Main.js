/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// onLongActionEnd only uses Common.Utils, so the rest of the controller's dependencies are left out.
(function () {
    var unused = {};
    ['irregularstack', 'common/main/lib/component/Window', 'common/main/lib/component/LoadMask',
        'common/main/lib/component/Tooltip', 'common/main/lib/controller/Fonts', 'common/main/lib/collection/TextArt',
        'common/main/lib/util/LanguageInfo', 'common/main/lib/util/LocalStorage',
        'spreadsheeteditor/main/app/collection/ShapeGroups', 'spreadsheeteditor/main/app/collection/TableTemplates',
        'spreadsheeteditor/main/app/collection/EquationGroups',
        'spreadsheeteditor/main/app/collection/ConditionalFormatIcons',
        'spreadsheeteditor/main/app/controller/FormulaDialog', 'common/main/lib/component/RadioBox',
        'common/main/lib/controller/FocusManager', 'common/main/lib/controller/HintManager',
        'common/main/lib/controller/LayoutManager', 'common/main/lib/controller/ExternalUsers',
        'common/main/lib/controller/LaunchController', 'common/main/lib/view/OpenDialog',
        'common/main/lib/view/UserNameDialog'
    ].forEach(function (id) { unused[id] = 'sse-main-unit-test-stub'; });
    define('sse-main-unit-test-stub', [], function () { return {}; });
    require.config({map: {'spreadsheeteditor/main/app/controller/Main': unused}});
    window.SSE = window.SSE || {};
    SSE.Controllers = SSE.Controllers || {};
    Common.localStorage = Common.localStorage || {setId: function () {}, setKeysFilter: function () {}, sync: function () {}};
})();

define([
    'common/main/lib/util/utils',
    'spreadsheeteditor/main/app/controller/Main'
], function () {
    describe('SSE.Controllers.Main keyboard focus after a long action', function () {
        var $filterWindow, previousAsc;

        beforeEach(function () {
            previousAsc = window.Asc;
            window.Asc = {
                c_oAscAsyncActionType: {BlockInteraction: 0, Information: 1},
                c_oAscAsyncAction: {LoadDocumentFonts: 5, Save: 1}
            };
            $filterWindow = $('<div class="asc-window filter-dlg modal-dlg autofilter">filter</div>').appendTo(document.body);
        });

        afterEach(function () {
            $filterWindow.remove();
            window.Asc = previousAsc;
        });

        // Applying another user's changes ends a LoadDocumentFonts action. Returns whether the sheet got the keyboard.
        function sheetGetsKeyboard() {
            var enabled = false;
            var controller = _.extend(Object.create(SSE.Controllers.Main.prototype), {
                stackLongActions: {pop: function () {}, get: function () { return null; }},
                loadMask: {isVisible: function () { return true; }, hide: function () {}},
                appOptions: {},
                _state: {},
                updateWindowTitle: function () {},
                getApplication: function () {
                    return {getController: function () { return {setStatusCaption: function () {}}; }};
                },
                api: {
                    asc_isDocumentModified: function () { return false; },
                    asc_enableKeyEvents: function (value) { enabled = value; }
                }
            });
            controller.onLongActionEnd(Asc.c_oAscAsyncActionType.BlockInteraction, Asc.c_oAscAsyncAction.LoadDocumentFonts);
            return enabled;
        }

        it('stays in the open filter window', function () {
            assert.isFalse(sheetGetsKeyboard());
        });

        it('returns to the sheet when the filter window is closed', function () {
            $filterWindow.remove();
            assert.isTrue(sheetGetsKeyboard());
        });
    });
});
