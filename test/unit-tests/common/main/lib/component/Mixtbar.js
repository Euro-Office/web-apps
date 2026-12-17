/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

define([
    'common/main/lib/util/utils',
    'common/main/lib/component/Mixtbar'
], function () {
    describe('Common.UI.Mixtbar tab hover highlight', function () {
        var fixture, getRect;
        var zoom = 1 / 1.1;

        beforeEach(function () {
            // At 110 % display scaling the UI runs with CSS zoom 1/1.1, and
            // Common.Utils.getBoundingClientRect turns the zoomed rects back
            getRect = Common.Utils.getBoundingClientRect;
            Common.Utils.getBoundingClientRect = function (el) {
                var r = el.getBoundingClientRect();
                return {left: r.left / zoom, top: r.top / zoom, width: r.width / zoom, height: r.height / zoom};
            };
            fixture = $('<div>').css({zoom: zoom, position: 'relative'}).appendTo(document.body);
            var bar = new Common.UI.Mixtbar({
                template: _.template('<div><%= tabsmarkup %></div>'),
                tabs: [{caption: 'File', action: 'file'}, {caption: 'Insert', action: 'ins'}, {caption: 'Layout', action: 'layout'}]
            });
            bar.setElement(bar.$layout.appendTo(fixture));
            bar.$('.tabs').css('position', 'relative');
            bar.$('.ribtab').css({display: 'inline-block', width: 80});
            bar.$('.ribtab > a').css('display', 'block');
            bar.afterRender();
            this.bar = bar;
        });

        afterEach(function () {
            Common.Utils.getBoundingClientRect = getRect;
            fixture.remove();
        });

        it('covers the hovered tab at fractional display scaling', function () {
            var $tab = this.bar.$('.ribtab').eq(2),
                $hl = this.bar.$('.eo-tab-highlight');
            $tab.trigger('mouseenter');

            var tab = $tab[0].getBoundingClientRect(),
                hl = $hl[0].getBoundingClientRect();
            assert.closeTo(hl.width, tab.width, 1);
            assert.closeTo(hl.left, tab.left, 1);
        });
    });
});
