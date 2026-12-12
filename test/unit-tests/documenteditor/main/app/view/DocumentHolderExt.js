/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

define([
    'common/main/lib/component/MenuItem'
], function () {
    describe('DE.Views.DocumentHolder reason for a greyed-out item', function () {
        var view, item, previousTooltip;

        before(function (done) {
            // The extension patches the real view's prototype; a bare one is enough here.
            window.DE = window.DE || {};
            DE.Views = DE.Views || {};
            DE.Views.DocumentHolder = DE.Views.DocumentHolder || function () {};
            require(['documenteditor/main/app/view/DocumentHolderExt'], function () { done(); }, done);
        });

        beforeEach(function () {
            // the hover tooltip is Bootstrap's; only the accessible description is under test
            previousTooltip = $.fn.tooltip;
            $.fn.tooltip = function () { return this; };

            view = Object.create(DE.Views.DocumentHolder.prototype);
            item = new Common.UI.MenuItem({caption: 'Split table'});
            item.on('render:after', _.bind(view.updateDisabledReasonAria, view));
        });

        afterEach(function () {
            $.fn.tooltip = previousTooltip;
        });

        function link() {
            return item.cmpEl.find('> a');
        }

        function description() {
            var id = link().attr('aria-describedby');
            return id ? item.cmpEl.find('#' + id).text() : undefined;
        }

        it('gives a greyed-out item its reason as accessible description', function () {
            item.render();
            item.setDisabled(true);

            view.setDisabledReason(item, 'Only for tables in the main text');

            assert.strictEqual(description(), 'Only for tables in the main text');
            assert.strictEqual(link().attr('aria-disabled'), 'true');
            assert.strictEqual(item.options.hint, 'Only for tables in the main text', 'tooltip keeps the same text');
        });

        it('keeps the description out of sight', function () {
            item.render();
            item.setDisabled(true);

            view.setDisabledReason(item, 'Only for tables in the main text');

            assert.strictEqual(item.cmpEl.find('#' + link().attr('aria-describedby')).css('display'), 'none');
        });

        it('takes the description away once the item is available again', function () {
            item.render();
            item.setDisabled(true);
            view.setDisabledReason(item, 'Only for tables in the main text');

            item.setDisabled(false);
            view.setDisabledReason(item, '');

            assert.isUndefined(link().attr('aria-describedby'));
            assert.isUndefined(link().attr('aria-disabled'));
        });

        it('updates the text when the reason changes', function () {
            item.render();
            item.setDisabled(true);
            view.setDisabledReason(item, 'Only for tables in the main text');

            view.setDisabledReason(item, 'The table already fits between the margins');

            assert.strictEqual(description(), 'The table already fits between the margins');
            assert.lengthOf(item.cmpEl.find('[id$="-reason"]'), 1, 'one description element');
        });

        it('applies a reason set before the menu was rendered', function () {
            item.setDisabled(true);
            view.setDisabledReason(item, 'Only for tables in the main text');

            item.render();

            assert.strictEqual(description(), 'Only for tables in the main text');
            assert.strictEqual(link().attr('aria-disabled'), 'true');
        });
    });
});
