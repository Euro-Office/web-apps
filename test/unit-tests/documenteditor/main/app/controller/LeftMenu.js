/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// The controller only needs these modules to exist; the views are stubbed below.
window.DE = window.DE || {};
DE.Controllers = DE.Controllers || {};
DE.Views = DE.Views || {};
define('common/main/lib/util/Shortcuts', [], function () {});
define('documenteditor/main/app/view/LeftMenu', [], function () {});
define('documenteditor/main/app/view/FileMenu', [], function () {});
define('documenteditor/main/app/view/ViewTab', [], function () {});

define([
    'documenteditor/main/app/controller/LeftMenu'
], function () {
    describe('DE.Controllers.LeftMenu spelling button', function () {
        var controller, menuClicks;

        function button() {
            return {
                pressed: false,
                disabled: false,
                setDisabled: function (value) { this.disabled = value; },
                toggle: function (state) { this.pressed = !!state; }
            };
        }

        beforeEach(function () {
            menuClicks = [];
            controller = Object.create(DE.Controllers.LeftMenu.prototype);
            controller._state = {disableEditing: false, docProtection: {isReadOnly: false, isReviewOnly: false, isFormsOnly: false, isCommentsOnly: false}};
            controller.mode = {isEdit: true, canEdit: true};
            controller.leftMenu = {
                _state: {disabled: false},
                btnComments: button(),
                btnChat: button(),
                btnNavigation: button(),
                btnSpellcheck: button(),
                close: function () { this.btnSpellcheck.pressed = false; },
                onBtnMenuClick: function (btn) { menuClicks.push(btn); },
                setDisabledPluginButtons: function () {},
                getMenu: function () { return {setMode: function () {}}; }
            };
        });

        it('is disabled with the options that Main.onEditingDisable passes', function () {
            controller.SetDisabled(true, {leftMenu: {disable: true, previewMode: true}});
            assert.isTrue(controller.leftMenu.btnSpellcheck.disabled);

            controller.SetDisabled(false, {leftMenu: {disable: true, previewMode: true}});
            assert.isFalse(controller.leftMenu.btnSpellcheck.disabled);
        });

        it('is disabled and closes the panel in a preview mode that keeps the left menu', function () {
            controller.leftMenu.btnSpellcheck.pressed = true;

            controller.setPreviewMode(true);

            assert.isTrue(controller.leftMenu.btnSpellcheck.disabled);
            assert.isFalse(controller.leftMenu.btnSpellcheck.pressed, 'panel closed');
            assert.deepEqual(menuClicks, [controller.leftMenu.btnSpellcheck]);
            assert.isTrue(controller.leftMenu._state.spellcheckDisabled, 'remembered for disableMenu');

            controller.setPreviewMode(false);
            assert.isFalse(controller.leftMenu.btnSpellcheck.disabled);
        });

        it('is disabled in a read-only protected document', function () {
            controller.onChangeProtectDocument({isReadOnly: true, isReviewOnly: false, isFormsOnly: false, isCommentsOnly: false});
            assert.isTrue(controller.leftMenu.btnSpellcheck.disabled);
        });

        it('stays disabled after a disconnect', function () {
            controller.onApiServerDisconnect(false);
            assert.isTrue(controller.leftMenu.btnSpellcheck.disabled);

            controller.setPreviewMode(true);
            controller.setPreviewMode(false);
            assert.isTrue(controller.leftMenu.btnSpellcheck.disabled);
        });
    });
});
