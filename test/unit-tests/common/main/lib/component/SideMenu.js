/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

define(['common/main/lib/component/SideMenu'], function () {
    describe('Common.UI.SideMenu setButtons', function () {
        function button(type) {
            return {cmpEl: {is: function () { return true; }}, options: {type: type}};
        }

        function setButtons(menu, buttons) {
            Common.UI.SideMenu.prototype.setButtons.call(menu, buttons);
        }

        it('keeps the plugin buttons when the built-in buttons are reset', function () {
            var plugin = button('plugin'), menu = {buttons: [button(), plugin]}, fresh = button();

            setButtons(menu, [fresh]);

            assert.deepEqual(menu.buttons, [fresh, plugin]);
        });

        it('keeps plugin buttons over repeated resets without duplicating them', function () {
            var plugin = button('plugin'), menu = {buttons: [plugin]};

            setButtons(menu, [button()]);
            setButtons(menu, [button()]);

            assert.equal(menu.buttons.filter(function (b) { return b === plugin; }).length, 1);
        });

        it('works before any button was set', function () {
            var menu = {}, fresh = button();

            setButtons(menu, [fresh]);

            assert.deepEqual(menu.buttons, [fresh]);
        });
    });
});
