/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * This program is a free software product. You can redistribute it and/or
 * modify it under the terms of the GNU Affero General Public License (AGPL)
 * version 3 as published by the Free Software Foundation, together with the
 * additional terms provided in the LICENSE file.
 *
 * This program is distributed WITHOUT ANY WARRANTY; without even the implied
 * warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. For
 * details, see the GNU AGPL at: https://www.gnu.org/licenses/agpl-3.0.html
 *
 * You can contact Ascensio System SIA by email at info@onlyoffice.com
 * or by postal mail at 20A-6 Ernesta Birznieka-Upisha Street, Riga,
 * LV-1050, Latvia, European Union.
 *
 * The interactive user interfaces in modified versions of the Program
 * are required to display Appropriate Legal Notices in accordance with
 * Section 5 of the GNU AGPL version 3.
 *
 * No trademark rights are granted under this License.
 *
 * All non-code elements of the Product, including illustrations,
 * icon sets, and technical writing content, are licensed under the
 * Creative Commons Attribution-ShareAlike 4.0 International License:
 * https://creativecommons.org/licenses/by-sa/4.0/legalcode
 *
 * This license applies only to such non-code elements and does not
 * modify or replace the licensing terms applicable to the Program's
 * source code, which remains licensed under the GNU Affero General
 * Public License v3.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/*
 * SPDX-FileCopyrightText: Euro-Office contributors
 * Modified by Euro-Office contributors, see MODIFICATIONS.txt
 */

define([
    'text!documenteditor/main/app/template/StatusBar.template',
    'jquery',
    'underscore',
    'backbone',
    'tip',
    'common/main/lib/component/Menu',
    'common/main/lib/component/Window',
    'documenteditor/main/app/model/Pages',
    'common/main/lib/component/InputField',
 ],
    function(template, $, _, Backbone){
        'use strict';

        function _onCountPages(count){
            this.pages.set('count', count);
        }

        function _onCurrentPage(number){
            this.pages.set('current', number+1);
        }

        var _tplPages = _.template('Page <%= current %> of <%= count %>');

        function _updatePagesCaption(model,value,opts) {
            $('.statusbar #label-pages',this.$el).text(
                Common.Utils.String.format(this.pageIndexText, model.get('current'), model.get('count')) );
        }

        function _clickLanguage(menu, item) {
            this.langMenu.prevTip = item.value;
            this.btnLanguage.setCaption(item.caption);
            this.fireEvent('langchanged', [this, item.code, item.caption]);
        }

        function _onAppReady(config) {
            var me = this;
            me.btnZoomToPage.updateHint(me.tipFitPage);
            me.btnMultiplePages.updateHint(me.tipMultiplePages);
            me.btnZoomToWidth.updateHint(me.tipFitWidth);
            DE.getController('Common.Controllers.Shortcuts').updateShortcutHints({
                ZoomOut: {
                    btn: me.btnZoomDown,
                    label: me.tipZoomOut
                },
                ZoomIn: {
                    btn: me.btnZoomUp,
                    label: me.tipZoomIn
                }
            });

            if (config.canUseSelectHandTools) {
                me.btnSelectTool.updateHint(me.tipSelectTool);
                me.btnHandTool.updateHint(me.tipHandTool);
            }

            if (me.btnLanguage && me.btnLanguage.cmpEl) {
                me.btnLanguage.updateHint(me.tipSetLang);
                me.langMenu.on('item:click', _.bind(_clickLanguage, this));
            }

            me.cntZoom.updateHint(me.tipZoomFactor);
            me.cntZoom.cmpEl.on({
                'show.bs.dropdown': function () {
                    _.defer(function(){
                        me.cntZoom.cmpEl.find('ul').focus();
                    }, 100);
                },
                'hide.bs.dropdown': function () {
                    _.defer(function(){
                        me.api.asc_enableKeyEvents(true);
                    }, 100);
                }
            });

            me.txtGoToPage.on({
                    'keypress:after': function (input, e) {
                        if (e.keyCode === Common.UI.Keys.RETURN) {
                            var box = me.$el.find('#status-goto-box'),
                                edit = box.find('input[type=text]'), page = parseInt(edit.val());
                            if (!page || page-- > me.pages.get('count') || page < 0) {
                                edit.select();
                                return false;
                            }

                            box.focus();                        // for IE
                            box.parent().removeClass('open');

                            me.api.goToPage(page);
                            me.api.asc_enableKeyEvents(true);

                            return false;
                        }
                    },
                    'keyup:after': function (input, e) {
                        if (e.keyCode === Common.UI.Keys.ESC) {
                            var box = me.$el.find('#status-goto-box');
                            box.focus();                        // for IE
                            box.parent().removeClass('open');
                            me.api.asc_enableKeyEvents(true);
                            return false;
                        }
                    }
            });

            var goto = me.$el.find('#status-goto-box');
            goto.on('click', function() {
                return false;
            });
            goto.parent().on({
                'show.bs.dropdown': function () {
                    me.txtGoToPage.setValue(me.api.getCurrentPage() + 1);
                    me.txtGoToPage.checkValidate();
                    var edit = me.txtGoToPage.$el.find('input');
                    _.defer(function(){
                        edit.focus().select();
                    }, 100);
                },
                'hide.bs.dropdown': function () {
                    var box = me.$el.find('#status-goto-box');
                    if (me.api && box) {
                        box.focus();                        // for IE
                        box.parent().removeClass('open');

                        me.api.asc_enableKeyEvents(true);
                    }
                }
            });

            me.zoomMenu.on('item:click', function(menu, item) {
                me.fireEvent('zoom:value', [item.value]);
            });

            me.btnMultiplePages.on('click', function (btn) {
                Common.UI.TooltipManager.closeTip('multipageViewStatusbar');
                me.fireEvent('pages:multiple', [btn.pressed])
            })

            me.btnDocInfo.menu.on('show:after', _.bind(this.onDocInfoShow, this));

            me.onChangeProtectDocument();
            me.scheduleLiveCount(true);
        }

        DE.Views.Statusbar = Backbone.View.extend(_.extend({
            el: '#statusbar',
            template: _.template(template),

            events: {
            },

            api: undefined,
            pages: undefined,

            initialize: function (options) {
                _.extend(this, options);
                this.pages = new DE.Models.Pages({current:1, count:1});
                this.pages.on('change', _.bind(_updatePagesCaption,this));
                this._state = {
                    docProtection: {
                        isReadOnly: false,
                        isReviewOnly: false,
                        isFormsOnly: false,
                        isCommentsOnly: false
                    }
                };
                this._isDisabled = false;

                var me = this;
                this.$layout = $(this.template({
                    textGotoPage: this.goToPageText,
                    textPageNumber: Common.Utils.String.format(this.pageIndexText, 1, 1)
                }));

                this.btnSelectTool = new Common.UI.Button({
                    hintAnchor: 'top',
                    toggleGroup: 'select-tools',
                    enableToggle: true,
                    allowDepress: false
                });

                this.btnHandTool = new Common.UI.Button({
                    hintAnchor: 'top',
                    toggleGroup: 'select-tools',
                    enableToggle: true,
                    allowDepress: false
                });

                this.btnMultiplePages = new Common.UI.Button({
                    hintAnchor: 'top',
                    toggleGroup: 'multiple-pages',
                    pressed: Common.localStorage.getBool("de-zoom-multipage", false),
                    enableToggle: true
                });

                this.btnZoomToPage = new Common.UI.Button({
                    hintAnchor: 'top',
                    toggleGroup: 'status-zoom',
                    enableToggle: true
                });

                this.btnZoomToWidth = new Common.UI.Button({
                    hintAnchor: 'top',
                    toggleGroup: 'status-zoom',
                    enableToggle: true
                });

                this.cntZoom = new Common.UI.Button({
                    hintAnchor: 'top'
                });

                this.btnZoomDown = new Common.UI.Button({
                    hintAnchor: 'top'
                });

                this.btnZoomUp = new Common.UI.Button({
                    hintAnchor: 'top-right'
                });

                this.btnLanguage = new Common.UI.Button({
                    cls         : 'btn-toolbar',
                    scaling     : false,
                    caption     : 'English – United States',
                    hintAnchor  : 'top-left',
                    disabled: true,
                    dataHint    : '0',
                    dataHintDirection: 'top',
                    menu: true
                });

                this.langMenu = new Common.UI.MenuSimple({
                    cls: 'lang-menu shifted-right',
                    style: 'margin-top:-5px;',
                    restoreHeight: 285,
                    itemTemplate: _.template([
                        '<a id="<%= id %>" tabindex="-1" type="menuitem" langval="<%= value %>" class="<% if (checked) { %> checked <% } %>">',
                            '<div>',
                                '<svg class="icon uni-scale<% if (spellcheck) { %> spellcheck-lang<% } else { %> icon-hidden<% } %>"><% if (spellcheck) { %><use href="#btn-ic-docspell"></use><% } %></svg>',
                                '<%= caption %>',
                            '</div>',
                            '<label style="opacity: 0.6"><%= captionEn %></label>',
                        '</a>'
                    ].join('')),
                    menuAlign: 'bl-tl',
                    search: true,
                    searchFields: ['caption', 'captionEn'],
                    focusToCheckedItem: true
                });
                this.zoomMenu = new Common.UI.Menu({
                    style: 'margin-top:-5px;',
                    menuAlign: 'bl-tl',
                    items: [
                        { caption: "50%", value: 50 },
                        { caption: "75%", value: 75 },
                        { caption: "100%", value: 100 },
                        { caption: "125%", value: 125 },
                        { caption: "150%", value: 150 },
                        { caption: "175%", value: 175 },
                        { caption: "200%", value: 200 },
                        { caption: "300%", value: 300 },
                        { caption: "400%", value: 400 },
                        { caption: "500%", value: 500 }
                    ]
                });

                this.txtGoToPage = new Common.UI.InputField({
                    allowBlank  : true,
                    validateOnChange: true,
                    style       : 'width: 60px;',
                    maskExp: /[0-9]/,
                    validation  : function(value) {
                        if (/(^[0-9]+$)/.test(value)) {
                            value = parseInt(value);
                            if (undefined !== value && value > 0 && value <= me.pages.get('count'))
                                return true;
                        }

                        return me.txtPageNumInvalid;
                    }
                });

                var template = _.template(
                    // '<a id="<%= id %>" tabindex="-1" type="menuitem">' +
                    '<div style="display: flex;padding: 5px 20px;line-height: 16px;">' +
                        '<div style="flex-grow: 1;"><%= caption %></div>' +
                        '<div class="margin-left-20 text-align-right" style="word-break: normal; min-width: 35px;"><%= options.value%></div>' +
                    '</div>'
                    // '</a>'
                );

                this.btnDocInfo = new Common.UI.Button({
                    cls         : 'btn-toolbar no-caret',
                    caption     : this.txtWordCount,
                    iconCls: 'toolbar__icon btn-word-count',
                    hintAnchor  : 'top-left',
                    dataHint    : '0',
                    dataHintDirection: 'top',
                    menu: new Common.UI.Menu({
                        style: 'margin-top:-5px;',
                        menuAlign: 'bl-tl',
                        itemTemplate: template,
                        items: [
                            { caption: this.txtPages, value: 0 },
                            { caption: this.txtParagraphs, value: 0 },
                            { caption: this.txtWords, value: 0 },
                            { caption: this.txtSymbols, value: 0 },
                            { caption: this.txtSpaces, value: 0 }
                        ]
                    })
                });

                var promise = new Promise(function (accept, reject) {
                    accept();
                });

                Common.NotificationCenter.on('app:ready', function(mode) {
                    promise.then( _onAppReady.bind(this, mode) );
                }.bind(this));
            },

            render: function(config) {
                var me = this;

                function _btn_render(button, slot) {
                    button.setElement(slot, false);
                    button.render();
                }

                this.fireEvent('render:before', [this.$layout]);

                _btn_render(me.btnMultiplePages, $('#status-btn-multiple-pages', me.$layout));
                _btn_render(me.btnZoomToPage, $('#btn-zoom-topage', me.$layout));
                _btn_render(me.btnZoomToWidth, $('#btn-zoom-towidth', me.$layout));
                _btn_render(me.cntZoom, $('.cnt-zoom',me.$layout));
                _btn_render(me.btnZoomDown, $('#btn-zoom-down', me.$layout));
                _btn_render(me.btnZoomUp, $('#btn-zoom-up', me.$layout));
                _btn_render(me.txtGoToPage, $('#status-goto-page', me.$layout));

                if ( !config || config.isEdit ) {
                    me.btnLanguage.render($('#btn-cnt-lang', me.$layout));
                    me.btnLanguage.setMenu(me.langMenu);
                    me.langMenu.prevTip = 'en';
                }
                me.btnDocInfo.render($('#slot-status-btn-info', me.$layout));

                if (config.canUseSelectHandTools) {
                    _btn_render(me.btnSelectTool, $('#status-btn-select-tool', me.$layout));
                    _btn_render(me.btnHandTool, $('#status-btn-hand-tool', me.$layout));
                }

                me.zoomMenu.render($('.cnt-zoom',me.$layout));
                me.zoomMenu.cmpEl.attr({tabindex: -1});

                this.$el.html(me.$layout);
                this.fireEvent('render:after', [this]);

                return this;
            },

            setApi: function(api) {
                this.api = api;

                if (this.api) {
                    this.api.asc_registerCallback('asc_onCountPages',   _.bind(_onCountPages, this));
                    this.api.asc_registerCallback('asc_onCurrentPage',  _.bind(_onCurrentPage, this));
                    this.api.asc_registerCallback('asc_onCurrentVisiblePage', _.bind(_onCurrentPage, this));
                    this.api.asc_registerCallback('asc_onGetDocInfoStart', _.bind(this.onGetDocInfoStart, this));
                    this.api.asc_registerCallback('asc_onGetDocInfoStop', _.bind(this.onGetDocInfoStop, this));
                    // the word count on the button follows the changes of the document, like in Word
                    var scheduleLiveCount = _.bind(function() { this.scheduleLiveCount(false); }, this);
                    this.api.asc_registerCallback('asc_onCanUndo', scheduleLiveCount);
                    this.api.asc_registerCallback('asc_onCanRedo', scheduleLiveCount);
                    this.api.asc_registerCallback('asc_onCollaborativeChanges', _.bind(function() { this.scheduleLiveCount(true); }, this));
                    // the words of the selection next to the total, as in Word
                    this.api.asc_registerCallback('asc_onFocusObject', _.bind(this.onSelectionChanged, this));
                    this.api.asc_registerCallback('asc_onSelectionEnd', _.bind(this.onSelectionChanged, this));
                    this.api.asc_registerCallback('asc_onDocInfo', _.bind(this.onDocInfo, this));
                    this.api.asc_registerCallback('asc_onGetDocInfoEnd', _.bind(this.onGetDocInfoEnd, this));
                    this.api.asc_registerCallback('asc_onCoAuthoringDisconnect',_.bind(this.onApiCoAuthoringDisconnect, this));
                    Common.NotificationCenter.on('api:disconnect',      _.bind(this.onApiCoAuthoringDisconnect, this));
                    Common.NotificationCenter.on('protect:doclock', _.bind(this.onChangeProtectDocument, this));
                }
                return this;

            },

            setMode: function(mode) {
                this.mode = mode;
            },

            setVisible: function(visible) {
                visible
                    ? this.show()
                    : this.hide();
            },

            isVisible: function() {
                return this.$el && this.$el.is(':visible');
            },

            reloadLanguages: function(array) {
                var arr = [],
                    saved = this.langMenu.saved;
                _.each(array, function(item) {
                    arr.push({
                        caption     : item['displayValue'],
                        captionEn   : item['displayValueEn'],
                        value       : item['value'],
                        code        : item['code'],
                        checkable   : true,
                        spellcheck  : item['spellcheck']
                    });
                });
                this.langMenu.setRecent({
                    count: Common.Utils.InternalSettings.get("app-settings-recent-langs-count") || 5,
                    offset: Common.Utils.InternalSettings.get("app-settings-recent-langs-offset") || 0,
                    key: 'app-settings-recent-langs',
                    valueField: 'value'
                });
                this.langMenu.resetItems(arr);
                if (this.langMenu.items.length>0) {
                    var index = _.findIndex(this.langMenu.items, {caption: saved});
                    (index>-1) && this.langMenu.setChecked(index, true);
                    var isProtected = this._state.docProtection.isReadOnly || this._state.docProtection.isFormsOnly || this._state.docProtection.isCommentsOnly;
                    this.btnLanguage.setDisabled(this._isDisabled || !!this.mode.isDisconnected || isProtected);
                }
            },

            setLanguage: function(info) {
                if (this.langMenu.prevTip != info.value && info.code !== undefined) {
                    this.btnLanguage.setCaption(info.displayValue);
                    this.langMenu.prevTip = info.value;

                    var index = _.findIndex(this.langMenu.items, {caption: info.displayValue});
                    if (index>-1) {
                        this.langMenu.setChecked(index, true);
                    } else {
                        this.langMenu.saved = info.displayValue;
                        this.langMenu.clearAll();
                    }
                }
            },

            getStatusLabel: function() {
                return $('.statusbar #label-action');
            },

            showStatusMessage: function(message) {
                this.getStatusLabel().text(message);
            },

            clearStatusMessage: function() {
                this.getStatusLabel().text('');
            },

            SetDisabled: function(disable) {
                this._isDisabled = disable;
                var isProtected = this._state.docProtection.isReadOnly || this._state.docProtection.isFormsOnly || this._state.docProtection.isCommentsOnly;
                this.btnLanguage.setDisabled(disable || this.langMenu.items.length<1 || isProtected);
                this.btnTurnReview && this.btnTurnReview.setDisabled(disable || isProtected);
            },

            onChangeProtectDocument: function(props) {
                if (!props) {
                    var docprotect = DE.getController('DocProtection');
                    props = docprotect ? docprotect.getDocProps() : null;
                }
                if (props) {
                    this._state.docProtection = props;
                    this.SetDisabled(this._isDisabled);
                }
            },

            onDocInfoShow: function() {
                if (!this.api) return;
                this._selInfo = this.api.asc_GetSelectionDocInfo ? this.api.asc_GetSelectionDocInfo() : null;
                this.startCount();
            },

            // a count still running is stopped first: the engine does not support two counts at a time
            startCount: function() {
                if (!this.api) return;
                clearTimeout(this._liveCountTimer);
                this._liveCountTimer = undefined;
                if (this._countRunning)
                    this.api.stopGetDocInfo();
                this._countStamp = this.getChangeStamp();
                this.api.startGetDocInfo();
            },

            // identifies the state of the document: the current undo point, its position in the history and its size
            // (typing adds to the last point instead of making a new one)
            getChangeStamp: function() {
                var doc = this.api && this.api.WordControl && this.api.WordControl.m_oLogicDocument,
                    history = doc && doc.History;
                if (!history || !history.Points) return null;
                var point = history.Points[history.Index];
                return {index: history.Index, point: point, items: point && point.Items ? point.Items.length : 0};
            },

            isSameStamp: function(a, b) {
                return !!a && !!b && a.index === b.index && a.point === b.point && a.items === b.items;
            },

            // counts again a moment after a change; force: also when the undo history did not change.
            // A count already planned is kept (the interface events keep coming while you type)
            scheduleLiveCount: function(force) {
                if (!this.api || !this.btnDocInfo) return;
                if (force) this._liveCountForced = true;
                if (!this._liveCountForced && this.isSameStamp(this._countStamp, this.getChangeStamp())) return;
                if (this._liveCountTimer) return;
                var me = this;
                this._liveCountTimer = setTimeout(function() {
                    me._liveCountTimer = undefined;
                    if (me._countRunning) {
                        // try again when the running count has finished
                        me._liveCountPending = true;
                        return;
                    }
                    me._liveCountForced = false;
                    me.startCount();
                }, 1500);
            },

            setWordsCaption: function(words) {
                if (!this.btnDocInfo || !(words >= 0)) return;
                // the total of the last finished count, shown again when the selection changes
                this._totalWords = words;
                this.updateWordsCaption();
            },

            // "1,234 words", with text selected "45 of 1,234 words" (as in Word)
            updateWordsCaption: function() {
                var words = this._totalWords;
                if (!this.btnDocInfo || !(words >= 0)) return;
                var lang = (Common.Locale && Common.Locale.getCurrentLanguage) ? Common.Locale.getCurrentLanguage() : undefined;
                var num = function(n) {
                    try { return n.toLocaleString(lang); } catch (e) { return String(n); }
                };
                var sel = this._selectionWords;
                this.btnDocInfo.setCaption(sel >= 0
                    ? Common.Utils.String.format(this.txtSelWordsCaption, num(sel), num(words))
                    : Common.Utils.String.format(words === 1 ? this.txtOneWordCaption : this.txtWordsCaption, num(words)));
            },

            // the selection count follows the selection a moment after it stops changing (a large selection takes time)
            onSelectionChanged: function() {
                if (!this.api || !this.api.asc_GetSelectionDocInfo) return;
                var me = this;
                clearTimeout(this._selectionTimer);
                this._selectionTimer = setTimeout(function() {
                    var info = me.api.asc_GetSelectionDocInfo(),
                        sel = (info && (info.get_WordsCount() > 0 || info.get_SymbolsWSCount() > 0))
                            ? Math.max(0, info.get_WordsCount()) : undefined;
                    if (sel === me._selectionWords) return;
                    me._selectionWords = sel;
                    me.updateWordsCaption();
                }, 300);
            },

            onGetDocInfoStart: function() {
                this.infoObj = {PageCount: 0, WordsCount: 0, ParagraphCount: 0, SymbolsCount: 0, SymbolsWSCount:0};
                this._countRunning = true;
                this._countStopped = false;
                this._countWords = undefined;
            },

            // a stopped count ends with empty values: they must not reach the button
            onGetDocInfoStop: function() {
                this._countStopped = true;
                this.onGetDocInfoEnd();
            },

            onDocInfo: function(obj) {
                if (obj && obj.get_WordsCount && obj.get_WordsCount()>-1)
                    this._countWords = obj.get_WordsCount();
                if (obj && this.btnDocInfo && this.btnDocInfo.menu) {
                    var me = this,
                        items = this.btnDocInfo.menu.items,
                        sel = this._selInfo;
                    ['get_PageCount', 'get_ParagraphCount', 'get_WordsCount', 'get_SymbolsCount', 'get_SymbolsWSCount'].forEach(function(getter, i) {
                        var total = obj[getter](),
                            part = sel ? sel[getter]() : -1;
                        if (total>-1)
                            items[i].options.value = part>-1 ? Common.Utils.String.format(me.txtSelectionOf, part, total) : total;
                    });
                    if (!this.timerDocInfo) { // start timer for filling info
                        this.timerDocInfo = setInterval(function(){
                            me.fillDocInfo();
                        }, 300);
                        this.fillDocInfo();
                    }
                }
            },

            onGetDocInfoEnd: function() {
                clearInterval(this.timerDocInfo);
                this.timerDocInfo = undefined;
                if (!this._countRunning) return; // the end of a stopped count: already handled
                this._countRunning = false;
                if (this._countStopped) {
                    this._countStopped = false;
                } else {
                    this.fillDocInfo();
                    this.setWordsCaption(this._countWords);
                }
                if (this._liveCountPending) {
                    this._liveCountPending = false;
                    this.scheduleLiveCount(true);
                }
            },

            fillDocInfo:  function() {
                if (!this.btnDocInfo || !this.btnDocInfo.menu || !this.btnDocInfo.menu.isVisible()) return;

                this.btnDocInfo.menu.items.forEach(function(item){
                    $(item.el).html(item.template({id: item.id, caption : item.caption, options : item.options}));
                });
            },

            onApiCoAuthoringDisconnect: function() {
                this.setMode({isDisconnected:true});
                this.SetDisabled(true);
            },

            pageIndexText       : 'Page {0} of {1}',
            goToPageText        : 'Go to Page',
            tipFitPage          : 'Fit to Page',
            tipFitWidth         : 'Fit to Width',
            tipZoomIn           : 'Zoom In',
            tipZoomOut          : 'Zoom Out',
            tipZoomFactor       : 'Magnification',
            tipSetLang          : 'Set Text Language',
            txtPageNumInvalid   : 'Page number invalid',
            textTrackChanges    : 'Track Changes',
            textChangesPanel    : 'Changes panel',
            tipSelectTool       : 'Select tool',
            tipHandTool         : 'Hand tool',
            txtWordCount: 'Word count',
            txtWordsCaption: '{0} words',
            txtOneWordCaption: '{0} word',
            txtSelWordsCaption: '{0} of {1} words',
            txtPages: 'Pages',
            txtWords: 'Words',
            txtParagraphs: 'Paragraphs',
            txtSymbols: 'Symbols',
            txtSpaces: 'Symbols with spaces',
            txtSelectionOf: '{0} of {1}'
        }, DE.Views.Statusbar || {}));
    }
);
