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
    describe('Common.UI.Mixtbar single-row toolbar overflow', function () {
        var fixture, bar;

        beforeEach(function () {
            $(document.body).addClass('eo-toolbar-one-row');
            fixture = $('<div>').appendTo(document.body);
            bar = new Common.UI.Mixtbar({
                template: _.template(
                    '<div><%= tabsmarkup %>' +
                        '<div class="box-controls" style="width: 200px; overflow: hidden;">' +
                            '<div class="box-panels">' +
                                '<section class="panel active" data-tab="home" style="display: inline-flex; white-space: nowrap;">' +
                                    '<div class="group flex" style="display: none; width: 300px; min-width: 50px;"></div>' +
                                    '<span class="btn-slot" style="width: 80px;"><button class="x-huge"></button></span>' +
                                    '<span class="btn-slot" style="width: 80px;"><button class="x-huge"></button></span>' +
                                    '<span class="btn-slot" style="width: 80px;"><button class="x-huge"></button></span>' +
                                    '<span class="btn-slot" style="width: 80px;"><button class="x-huge"></button></span>' +
                                    '<div class="more-box" style="display: none;"></div>' +
                                '</section>' +
                            '</div>' +
                        '</div>' +
                    '</div>'),
                tabs: [{caption: 'Home', action: 'home'}]
            });
            bar.setElement(bar.$layout.appendTo(fixture));
            bar.afterRender();
            bar.resizeToolbar = function () {};
        });

        afterEach(function () {
            clearInterval(bar._timer_id);
            $(document.body).removeClass('eo-toolbar-one-row');
            fixture.remove();
        });

        it('compacts the buttons instead of waiting for the hidden style gallery to shrink', function () {
            bar.processPanelVisible(null, false, true);
            assert.isAbove(bar.$('.btn-slot.compactwidth').length, 0);
        });
    });
});
