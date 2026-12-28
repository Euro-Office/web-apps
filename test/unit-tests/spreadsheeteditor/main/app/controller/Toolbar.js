/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

define(['unit-tests/loadEditorModule'], function (loader) {
    describe('SSE.Controllers.Toolbar Insert > Checkbox', function () {
        var controller, calls;

        before(function () {
            return loader.loadController('SSE', 'Toolbar');
        });

        beforeEach(function () {
            calls = [];
            controller = Object.create(SSE.Controllers.Toolbar.prototype);
            controller.toolbar = {};
            controller.api = {
                asc_insertCheckbox: function () { calls.push('asc_insertCheckbox'); },
                asc_addCheckBoxOnSheet: function () { calls.push('asc_addCheckBoxOnSheet'); }
            };
        });

        it('inserts a cell checkbox on a plain button click', function () {
            controller.onInsertCheckBoxClick({}, $.Event('click'));
            assert.deepEqual(calls, ['asc_insertCheckbox']);
        });

        it('inserts a cell checkbox from the "Cell checkbox" menu item', function () {
            controller.onInsertCheckBoxClick({}, {value: 'cell'});
            assert.deepEqual(calls, ['asc_insertCheckbox']);
        });

        it('inserts a form control from the "Form control checkbox" menu item', function () {
            controller.onInsertCheckBoxClick({}, {value: 'form'});
            assert.deepEqual(calls, ['asc_addCheckBoxOnSheet']);
        });
    });

    describe('SSE.Controllers.Toolbar Shift+F3', function () {
        var fileMenuVisible, dialogs, shortcuts, savedUtil, savedInject;

        before(function () {
            savedUtil = Common.util;
            savedInject = Common.Utils.injectSvgIcons;
            Common.Utils.injectSvgIcons = function () {};
            Common.util = {Shortcuts: {delegateShortcuts: function (options) { shortcuts = options.shortcuts; }}};
            return loader.loadController('SSE', 'Toolbar').then(function (Toolbar) {
                var nothing = function () {},
                    controllers = {
                        LeftMenu: {leftMenu: {menuFile: {isVisible: function () { return fileMenuVisible; }}}},
                        FormulaDialog: {showDialog: function () { dialogs++; }}
                    };
                _.extend(Object.create(Toolbar.prototype), {
                    editMode: true,
                    appConfig: {isEditMailMerge: true},
                    api: {asc_registerCallback: nothing},
                    toolbar: {createDelayedElements: nothing, btnInsertFormula: {isDisabled: function () { return false; }}},
                    attachUIEvents: nothing,
                    onSetupCopyStyleButton: nothing,
                    getApplication: function () {
                        return {getController: function (name) { return controllers[name]; }};
                    }
                }).createDelayedElements();
            });
        });

        after(function () {
            Common.util = savedUtil;
            Common.Utils.injectSvgIcons = savedInject;
        });

        beforeEach(function () {
            dialogs = 0;
        });

        it('opens the function dialog', function () {
            fileMenuVisible = false;
            assert.isFalse(shortcuts['shift+f3']({}));
            assert.equal(dialogs, 1);
        });

        it('does nothing while the file menu is open', function () {
            fileMenuVisible = true;
            assert.isFalse(shortcuts['shift+f3']({}));
            assert.equal(dialogs, 0);
        });
    });
});
