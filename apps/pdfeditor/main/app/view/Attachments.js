/*
 * SPDX-License-Identifier: AGPL-3.0-only
 * SPDX-FileCopyrightText: Euro-Office contributors
 */

define([
    'common/main/lib/util/utils',
    'common/main/lib/component/BaseView',
    'common/main/lib/component/Button',
    'common/main/lib/component/DataView'
], function () {
    'use strict';

    /**
     * Left panel with the files embedded in the document
     */
    PDFE.Views.Attachments = Common.UI.BaseView.extend(_.extend({
        el: '#left-panel-attachments',

        template: _.template([
            '<div id="attachments-box" class="layout-ct vbox">',
                '<div id="attachments-header">',
                    '<label role="heading"><%= scope.textAttachments %></label>',
                    '<div id="attachments-btn-close" class="float-right margin-left-4"></div>',
                '</div>',
                '<div id="attachments-buttons">',
                    '<div id="attachments-btn-open"></div>',
                    '<div id="attachments-btn-save"></div>',
                    '<div id="attachments-btn-add"></div>',
                    '<div id="attachments-btn-description"></div>',
                    '<div id="attachments-btn-delete"></div>',
                '</div>',
                '<div id="attachments-list"></div>',
            '</div>'
        ].join('')),

        render: function(el) {
            this.$el = $(el || this.el);
            this.$el.html(this.template({scope: this}));

            this.btnOpen = new Common.UI.Button({
                parentEl: $('#attachments-btn-open', this.$el),
                cls: 'btn-toolbar',
                iconCls: 'toolbar__icon btn-open',
                hint: this.textOpen,
                disabled: true
            });

            this.btnSave = new Common.UI.Button({
                parentEl: $('#attachments-btn-save', this.$el),
                cls: 'btn-toolbar',
                iconCls: 'toolbar__icon btn-download',
                hint: this.textSave,
                disabled: true
            });

            this.btnAdd = new Common.UI.Button({
                parentEl: $('#attachments-btn-add', this.$el),
                cls: 'btn-toolbar',
                iconCls: 'toolbar__icon btn-zoomup',
                hint: this.textAdd,
                disabled: true
            });

            this.btnDescription = new Common.UI.Button({
                parentEl: $('#attachments-btn-description', this.$el),
                cls: 'btn-toolbar',
                iconCls: 'toolbar__icon btn-edit',
                hint: this.textDescription,
                disabled: true
            });

            this.btnDelete = new Common.UI.Button({
                parentEl: $('#attachments-btn-delete', this.$el),
                cls: 'btn-toolbar',
                iconCls: 'toolbar__icon btn-cc-remove',
                hint: this.textDelete,
                disabled: true
            });

            this.btnClose = new Common.UI.Button({
                parentEl: $('#attachments-btn-close', this.$el),
                cls: 'btn-toolbar',
                iconCls: 'toolbar__icon btn-close',
                hint: this.textClosePanel
            });

            // <%- %> escapes the name, which comes from the document
            this.listFiles = new Common.UI.DataView({
                el: $('#attachments-list', this.$el),
                store: new Common.UI.DataViewStore(),
                enableKeyEvents: true,
                keyMoveDirection: 'vertical',
                emptyText: this.textEmpty,
                itemTemplate: _.template([
                    '<div id="<%= id %>" class="attachment-item">',
                        '<div class="attachment-name"><%- name %></div>',
                        '<% if (description) { %><div class="attachment-description"><%- description %></div><% } %>',
                        '<div class="attachment-size"><%- sizeText %></div>',
                    '</div>'
                ].join(''))
            });

            this.trigger('render:after', this);
            return this;
        },

        show: function () {
            Common.UI.BaseView.prototype.show.call(this, arguments);
            this.fireEvent('show', this);
        },

        hide: function () {
            Common.UI.BaseView.prototype.hide.call(this, arguments);
            this.fireEvent('hide', this);
        },

        textAttachments: 'Attachments',
        textClosePanel: 'Close attachments',
        textOpen: 'Open in a new tab',
        textSave: 'Save file',
        textAdd: 'Add files',
        textDescription: 'Edit description',
        textDelete: 'Delete file',
        textEmpty: 'This document has no attachments.'

    }, PDFE.Views.Attachments || {}));
});
