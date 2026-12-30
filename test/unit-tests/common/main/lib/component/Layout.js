/*
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 *  Layout.js
 *
 *  Unit test: the resize bar of the right side panel. The editors create it
 *  hidden (a closed panel has nothing to resize) and show it only while a
 *  plugin panel is open.
 */

define([
    'backbone',
    'common/main/lib/component/Layout'
], function() {
    var chai   = require('chai'),
        expect = chai.expect;

    describe('Common.UI.HBoxLayout right resize bar', function() {
        var box, layout, savedGateway;

        beforeEach(function() {
            savedGateway = Common.Gateway;
            Common.Gateway = {on: function() {}};
            box = $('<div style="width:800px;height:100px;"><div class="layout-item"></div><div class="layout-item"></div></div>');
            $('body').append(box);
            var items = box.find('> .layout-item');
            layout = new Common.UI.HBoxLayout({
                box: box,
                items: [
                    {el: items[0], stretch: true},
                    {el: items[1], rely: true, alias: 'right', resize: {hidden: true, autohide: false, min: -600, max: -260}}
                ]
            });
        });

        afterEach(function() {
            box.remove();
            Common.Gateway = savedGateway;
        });

        it('is hidden when the layout is created', function() {
            var bar = box.find('.layout-resizer');
            expect(bar.length).to.equal(1);
            expect(bar.css('display')).to.equal('none');
        });

        it('shows for a plugin panel and hides again when the panel closes', function() {
            var bar = box.find('.layout-resizer');
            layout.hideItemResizer('right', false);
            expect(bar.css('display')).to.not.equal('none');
            layout.hideItemResizer('right', true);
            expect(bar.css('display')).to.equal('none');
            expect(layout.getItem('right').resize.hidden).to.equal(true);
        });
    });
});
