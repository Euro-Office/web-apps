/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// A plugin can rename its toolbar button later. The new caption is HTML, the
// same as the one the button was created with, so it must arrive as text.
define([
    'common/main/lib/util/utils',
    'common/main/lib/component/Button',
    'common/main/lib/controller/LayoutManager'
], function () {
    var PAYLOAD = 'x<img src=1 onerror="window.__captionXss=1">';

    describe('Common.UI.LayoutManager.addCustomControls', function () {
        var updateCaption = function (text) {
            var captions = [];
            var btn = Object.create(Common.UI.Button.prototype);
            btn.options = {tabid: 'tab', guid: 'plugin', value: 'btn', caption: 'Old'};
            btn.cmpEl = $('<div>');
            btn.setCaption = function (caption) { captions.push(caption); };
            btn.updateHint = function () {};
            var toolbar = {customButtonsArr: {plugin: [btn]}, addCustomControls: function () {}};

            Common.UI.LayoutManager.addCustomControls(toolbar, [{
                guid: 'plugin',
                tabs: [{id: 'tab', items: [{id: 'btn', type: 'big-button', text: text}]}]
            }], null, true);
            return captions;
        };

        it('encodes a changed caption', function () {
            var captions = updateCaption(PAYLOAD);

            assert.lengthOf(captions, 1);
            var el = document.createElement('div');
            el.innerHTML = captions[0];
            assert.equal(el.querySelectorAll('img').length, 0, 'no element is built from the caption');
            assert.equal(el.textContent, PAYLOAD, 'the caption is still shown');
        });

        it('keeps an empty caption empty', function () {
            assert.deepEqual(updateCaption(''), [' ']);
        });
    });
});
