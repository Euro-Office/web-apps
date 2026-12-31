/*
 * SPDX-License-Identifier: AGPL-3.0-only
 * SPDX-FileCopyrightText: Euro-Office contributors
 */

define([
    'core',
    'pdfeditor/main/app/view/Attachments'
], function () {
    'use strict';

    PDFE.Controllers.Attachments = Backbone.Controller.extend(_.extend({
        models: [],
        collections: [],
        views: [
            'Attachments'
        ],

        initialize: function() {
            this.addListeners({
                'Attachments': {
                    'show': _.bind(function() {
                        this.panelAttachments.listFiles.scroller && this.panelAttachments.listFiles.scroller.update({alwaysVisibleY: true});
                        this.panelAttachments.listFiles.focus();
                    }, this)
                }
            });
        },

        onLaunch: function() {
            this.panelAttachments = this.createView('Attachments');
            this.panelAttachments.on('render:after', _.bind(this.onAfterRender, this));
            this._files = [];
        },

        setApi: function(api) {
            this.api = api;
            this.api.asc_registerCallback('asc_onAttachmentsUpdate', _.bind(this.onAttachmentsUpdate, this));
            return this;
        },

        setMode: function(mode) {
            this.mode = mode;
            return this;
        },

        onAfterRender: function(panel) {
            panel.btnClose.on('click', function() {
                Common.NotificationCenter.trigger('leftmenu:change', 'hide');
            });
            panel.btnOpen.on('click', _.bind(this.onOpen, this));
            panel.btnSave.on('click', _.bind(this.onSave, this));
            panel.listFiles.on('item:select', _.bind(this.updateButtons, this));
            panel.listFiles.on('item:deselect', _.bind(this.updateButtons, this));
            panel.listFiles.on('item:dblclick', _.bind(function(list, item, record) {
                this.canOpen(record) ? this.onOpen() : this.onSave();
            }, this));
            this.fillList();
        },

        onAttachmentsUpdate: function(files) {
            // Saving an embedded file is a download
            this._files = this.mode.canDownload ? files : [];
            // The desktop app has no browser tabs
            this.panelAttachments.btnOpen.setVisible(!this.mode.isDesktopApp);
            this.fillList();

            var leftMenu = this.getApplication().getController('LeftMenu').getView('LeftMenu'),
                hasFiles = this._files.length > 0;
            if (!hasFiles && leftMenu.btnAttachments.pressed)
                Common.NotificationCenter.trigger('leftmenu:change', 'hide');
            leftMenu.setAttachmentsVisible(hasFiles);
        },

        fillList: function() {
            if (!this.panelAttachments.listFiles) return;

            var me = this;
            this.panelAttachments.listFiles.store.reset(_.map(this._files, function(file) {
                return {
                    index: file.index,
                    name: file.name,
                    isPdf: file.isPdf,
                    sizeText: me.getSizeText(file.size)
                };
            }));
            this.updateButtons();
        },

        getSizeText: function(size) {
            if (size < 0) return '';
            if (size < 1024) return size + ' ' + this.textBytes;
            if (size < 1024 * 1024) return Math.round(size / 1024) + ' KB';
            return (size / 1024 / 1024).toFixed(1) + ' MB';
        },

        canOpen: function(record) {
            return !!record && record.get('isPdf') && !this.mode.isDesktopApp;
        },

        updateButtons: function() {
            var record = this.panelAttachments.listFiles.getSelectedRec();
            this.panelAttachments.btnOpen.setDisabled(!this.canOpen(record));
            this.panelAttachments.btnSave.setDisabled(!record);
        },

        onOpen: function() {
            var record = this.panelAttachments.listFiles.getSelectedRec();
            record && !this.api.asc_openAttachment(record.get('index')) && this.showError();
        },

        onSave: function() {
            var record = this.panelAttachments.listFiles.getSelectedRec();
            record && !this.api.asc_saveAttachment(record.get('index')) && this.showError();
        },

        showError: function() {
            Common.UI.warning({msg: this.errorRead});
        },

        textBytes: 'bytes',
        errorRead: 'The attached file cannot be read.'

    }, PDFE.Controllers.Attachments || {}));
});
