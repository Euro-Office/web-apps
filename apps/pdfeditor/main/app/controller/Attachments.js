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
            // The rights change between viewing and editing
            Common.NotificationCenter.on('pdf:mode-changed', _.bind(this.updatePanel, this));
        },

        setApi: function(api) {
            this.api = api;
            this.api.asc_registerCallback('asc_onAttachmentsUpdate', _.bind(this.onAttachmentsUpdate, this));
            this.api.asc_registerCallback('asc_onAttachmentOpenError', _.bind(this.showError, this, this.errorOpen));
            this.api.asc_registerCallback('asc_onAttachmentFileChanged', _.bind(this.onFileChanged, this));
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
            panel.btnAdd.on('click', _.bind(this.onAdd, this));
            panel.btnDescription.on('click', _.bind(this.onDescription, this));
            panel.btnDelete.on('click', _.bind(this.onDelete, this));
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
            this._isLoaded = true;
            this.updatePanel();
        },

        updatePanel: function() {
            if (!this._isLoaded) return;
            this.fillList();

            // Without files the panel is there only to add some
            var leftMenu = this.getApplication().getController('LeftMenu').getView('LeftMenu'),
                isVisible = this._files.length > 0 || this.canEdit();
            if (!isVisible && leftMenu.btnAttachments.pressed)
                Common.NotificationCenter.trigger('leftmenu:change', 'hide');
            leftMenu.setAttachmentsVisible(isVisible);
        },

        // The panel is drawn before the controller gets the api and the mode
        canEdit: function() {
            return !!(this.api && this.mode && this.mode.isPDFEdit && this.mode.canDownload && this.api.asc_canEditAttachments && this.api.asc_canEditAttachments());
        },

        fillList: function() {
            if (!this.panelAttachments.listFiles) return;

            var me = this,
                list = this.panelAttachments.listFiles,
                selected = list.getSelectedRec(),
                index = selected ? selected.get('index') : undefined;
            list.store.reset(_.map(this._files, function(file) {
                return {
                    index: file.index,
                    name: file.name,
                    description: file.description,
                    isPdf: file.isPdf,
                    isEditable: file.isEditable,
                    sizeText: me.getSizeText(file.size)
                };
            }));
            selected = index !== undefined && list.store.findWhere({index: index});
            selected && list.selectRecord(selected, true);
            this.updateButtons();
        },

        getSizeText: function(size) {
            if (size < 0) return '';
            if (size < 1024) return size + ' ' + this.textBytes;
            if (size < 1024 * 1024) return Math.round(size / 1024) + ' KB';
            return (size / 1024 / 1024).toFixed(1) + ' MB';
        },

        canOpen: function(record) {
            return !!record && record.get('isPdf');
        },

        updateButtons: function() {
            var panel = this.panelAttachments,
                record = panel.listFiles.getSelectedRec(),
                canEdit = this.canEdit(),
                canChange = canEdit && !!record && record.get('isEditable');
            panel.btnOpen.setDisabled(!this.canOpen(record));
            panel.btnSave.setDisabled(!record);
            _.each([panel.btnAdd, panel.btnDescription, panel.btnDelete], function(button) {
                button.setVisible(canEdit);
            });
            panel.btnAdd.setDisabled(!canEdit);
            panel.btnDescription.setDisabled(!canChange);
            panel.btnDelete.setDisabled(!canChange);
        },

        onOpen: function() {
            var record = this.panelAttachments.listFiles.getSelectedRec();
            record && !this.api.asc_openAttachment(record.get('index')) && this.showError(this.errorRead);
        },

        onSave: function() {
            var record = this.panelAttachments.listFiles.getSelectedRec();
            record && !this.api.asc_saveAttachment(record.get('index')) && this.showError(this.errorRead);
        },

        onAdd: function() {
            var me = this;
            this.api.asc_addAttachmentsFromFile(function(isAdded, tooLarge) {
                if (tooLarge)
                    me.showError(Common.Utils.String.format(me.errorSize, Common.Utils.String.htmlEncode(tooLarge), me.getSizeText(me.api.asc_getAttachmentMaxSize())));
                else if (!isAdded)
                    me.showError(me.errorAdd);
            });
        },

        onDescription: function() {
            var me = this,
                record = this.panelAttachments.listFiles.getSelectedRec();
            if (!record) return;
            var index = record.get('index');
            (new Common.Views.TextInputDialog({
                title: this.textDescription,
                label: Common.Utils.String.htmlEncode(record.get('name')),
                value: record.get('description'),
                inputConfig: {maxLength: 1000},
                handler: function(result, value) {
                    if (result === 'ok' && value !== record.get('description') && !me.api.asc_setAttachmentDescription(index, value))
                        me.showError(me.errorChange);
                }
            })).show();
        },

        onDelete: function() {
            var record = this.panelAttachments.listFiles.getSelectedRec();
            record && !this.api.asc_removeAttachment(record.get('index')) && this.showError(this.errorChange);
        },

        // An attached PDF was changed and saved in its own tab
        onFileChanged: function(index, name) {
            var me = this;
            Common.UI.warning({
                title: this.textChangedTitle,
                msg: Common.Utils.String.format(this.textChanged, Common.Utils.String.htmlEncode(name)),
                buttons: ['yes', 'no'],
                primary: 'yes',
                callback: function(button) {
                    if (button === 'yes' && !me.api.asc_updateAttachment(index))
                        me.showError(me.errorChange);
                }
            });
        },

        showError: function(message) {
            Common.UI.warning({msg: message});
        },

        textBytes: 'bytes',
        textDescription: 'Description',
        textChangedTitle: 'Attachment changed',
        textChanged: 'The attachment "{0}" was changed and saved in its own tab. Do you want to put the changed file into this PDF?',
        errorRead: 'The attached file cannot be read.',
        errorOpen: 'The attached file cannot be opened.',
        errorAdd: 'The files cannot be added.',
        errorChange: 'The attachment cannot be changed.',
        errorSize: 'The file "{0}" is too large. An attachment can have up to {1}.'

    }, PDFE.Controllers.Attachments || {}));
});
