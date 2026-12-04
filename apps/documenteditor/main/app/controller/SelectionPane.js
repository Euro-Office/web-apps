/*
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
define([
    'core',
    'documenteditor/main/app/view/SelectionPane'
], function () {
    'use strict';

    DE.Controllers.SelectionPane = Backbone.Controller.extend(_.extend({
        models: [],
        collections: [],
        views: [
            'SelectionPane'
        ],

        initialize: function() {
            var me = this;
            this.addListeners({
                'SelectionPane': {
                    'show': function() {
                        // the document may have changed while the pane was closed, so always redraw
                        me.updateList(true);
                        // take the keyboard focus, like the other side panels, so the list works with the arrow keys
                        me.panel.focusList();
                    }
                }
            });
        },

        onLaunch: function() {
            this.panel = this.createView('SelectionPane');
            this.panel.on('render:after', _.bind(this.onAfterRender, this));
        },

        setApi: function(api) {
            this.api = api;
            this.api.asc_registerCallback('asc_onFocusObject', _.bind(this.onChange, this));
            this.api.asc_registerCallback('asc_onCurrentPage', _.bind(this.onChange, this));
            return this;
        },

        onAfterRender: function(panel) {
            var me = this;
            panel.objectsList.on('item:click', _.bind(this.onSelectObject, this));
            panel.objectsList.on('item:select', function(list, view, record, fromKeyDown) {
                // the arrow keys select the object too, so the list and the page show the same object
                fromKeyDown && me.onSelectObject(list, view, record);
            });
            panel.objectsList.on('item:keydown', function(list, record, e) {
                if (e.keyCode === Common.UI.Keys.ESC)
                    Common.NotificationCenter.trigger('edit:complete', panel);
            });
            panel.orderButtons.forEach(function(button) {
                button.on('click', _.bind(me.onChangeOrder, me, button.options.level));
            });
            this.registerOrderLocks(panel.orderButtons);
        },

        /**
         * Lets the toolbar lock the arrange buttons like the arrange buttons on the Layout tab
         * (lost connection, view mode, review preview, form filling, protected document).
         * @param {Common.UI.Button[]} buttons
         */
        registerOrderLocks: function(buttons) {
            var toolbarCtrl = this.getApplication && this.getApplication().getController('Toolbar'),
                toolbar = toolbarCtrl && toolbarCtrl.toolbar,
                arrange = toolbar && toolbar.btnImgForward;
            _.each(buttons, function(button) {
                // the pane is rendered after the document has loaded, so start from the locks already set
                button.keepState = arrange && arrange.keepState ? _.intersection(arrange.keepState, button.options.lock) : [];
                button.setDisabled(button.keepState.length > 0);
                toolbar && toolbar.lockControls && toolbar.lockControls.push(button);
            });
        },

        /**
         * The arrange buttons of the pane, so the Layout tab can lock them together with its own.
         * @returns {Common.UI.Button[]}
         */
        getOrderButtons: function() {
            return this.panel && this.panel.rendered ? this.panel.orderButtons : [];
        },

        isPanelVisible: function() {
            return this.panel && this.panel.rendered && this.panel.isVisible();
        },

        onChange: function() {
            if (!this.isPanelVisible())
                return;

            // selection and page events come in bursts, update once they settle
            var me = this;
            clearTimeout(this._updateTimer);
            this._updateTimer = setTimeout(function() {
                me.updateList();
            }, 100);
        },

        getTypeName: function(type) {
            var panel = this.panel;
            switch (type) {
                case 'image':    return panel.txtPicture;
                case 'textbox':  return panel.txtTextBox;
                case 'chart':    return panel.txtChart;
                case 'group':    return panel.txtGroup;
                case 'smartart': return panel.txtSmartArt;
                case 'ole':      return panel.txtOleObject;
                case 'shape':    return panel.txtShape;
            }
            return panel.txtObject;
        },

        /**
         * Turns the objects from asc_GetPageDrawingObjects into list records.
         * Objects without a name are numbered per type, from the front to the back.
         * @param {Object[]} items
         * @returns {Object[]}
         */
        getRecords: function(items) {
            var me = this,
                panel = this.panel,
                counts = {};

            return _.map(items, function(item) {
                var type = me.getTypeName(item['Type']);
                counts[type] = (counts[type] || 0) + 1;

                var info = [type, item['Layer'] === 'behind' ? panel.txtBehind : (item['Layer'] === 'inline' ? panel.txtInline : panel.txtInFront)];
                item['HdrFtr'] && info.push(panel.txtHeaderFooter);

                return {
                    objectId: item['Id'],
                    name: item['Name'] || (type + ' ' + counts[type]),
                    info: info.join(' · '),
                    layer: item['Layer'],
                    isSelected: !!item['Selected']
                };
            });
        },

        /**
         * Updates the list for the current page.
         * asc_onFocusObject also comes on every caret move, so the list is only redrawn
         * when the page, the objects or the selection have changed.
         * @param {boolean} [force] - redraw even if nothing has changed
         */
        updateList: function(force) {
            if (!this.api || !this.isPanelVisible())
                return;

            var panel = this.panel,
                page = this.api.getCurrentPage(),
                records = this.getRecords(this.api.asc_GetPageDrawingObjects(page)),
                selected = _.findWhere(records, {isSelected: true}),
                // inline objects move with the text and have no stacking order
                isInline = !!selected && selected.layer === 'inline';

            Common.Utils.lockControls(Common.enumLock.noObjectSelected, !selected, {array: panel.orderButtons});
            panel.setOrderHint(!selected ? (records.length > 0 ? panel.txtSelectToArrange : '') : (isInline ? panel.txtInlineNoOrder : ''));

            var listKey = JSON.stringify([page, records]);
            if (!force && listKey === this._listKey)
                return;
            this._listKey = listKey;

            var hadFocus = panel.listHasFocus();
            this._page = page;
            panel.lblPage.text(Common.Utils.String.format(panel.txtPage, page + 1));
            panel.objectsList.store.reset(records);

            selected = panel.objectsList.store.findWhere({isSelected: true});
            selected ? panel.objectsList.selectRecord(selected, true) : panel.objectsList.deselectAll(true);
            selected && panel.objectsList.scrollToRecord(selected);
            // reset redraws the rows, give the focus back so the keyboard keeps working
            hadFocus && panel.focusList();
        },

        onSelectObject: function(list, item, record) {
            if (this.api && record) {
                this.api.asc_SelectDrawingObjectById(record.get('objectId'), this._page);
            }
        },

        onChangeOrder: function(level) {
            if (!this.api)
                return;

            var props = new Asc.asc_CImgProperty();
            props.put_ChangeLevel(level);
            this.api.ImgApply(props);
            Common.NotificationCenter.trigger('edit:complete', this);
        }

    }, DE.Controllers.SelectionPane || {}));
});
