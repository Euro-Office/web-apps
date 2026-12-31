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
    'documenteditor/main/app/view/WordCountOptions'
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
            me.getCountOptionItems().forEach(function(item) {
                item.on('toggle', _.bind(me.onCountOptionToggle, me));
            });
            me.btnDocInfo.menu.on('hide:after', _.bind(this.onDocInfoHide, this));
            me.btnDocInfo.cmpEl && me.btnDocInfo.cmpEl.on('keydown', _.bind(this.onDocInfoKeyDown, this));
            me.updateCountOptionsAria();

            me.onChangeProtectDocument();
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

                var me = this;
                this.docInfoRows = this.docInfoRowList.map(function(row) {
                    return _.extend({}, row, {caption: me[row.caption]});
                });
                var countOptions = DE.Views.WordCountOptions;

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
                        items: this.docInfoRows.map(function(row) {
                            return { caption: row.caption, value: 0, visible: !row.optional };
                        }).concat([
                            { caption: '--', template: Common.UI.MenuItem.prototype.template },
                            this.chIncludeHdrFtr = new Common.UI.MenuItem({
                                caption: this.txtIncludeHdrFtr,
                                checkable: true,
                                checked: countOptions.isChecked('includeHdrFtr'),
                                value: 'includeHdrFtr',
                                stopPropagation: true
                            }),
                            this.chIncludeComments = new Common.UI.MenuItem({
                                caption: this.txtIncludeComments,
                                checkable: true,
                                checked: countOptions.isChecked('includeComments'),
                                value: 'includeComments',
                                stopPropagation: true
                            }),
                            this.chDashSeparatesWords = new Common.UI.MenuItem({
                                caption: this.txtDashSeparatesWords,
                                checkable: true,
                                checked: countOptions.isChecked('dashSeparatesWords'),
                                value: 'dashSeparatesWords',
                                stopPropagation: true
                            })
                        ])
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
                    this.api.asc_registerCallback('asc_onGetDocInfoStop', _.bind(this.onGetDocInfoEnd, this));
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
                this._focusDocInfoOnHide = false;
                this.updateCountOptionsAria();
                if (!this.api) return;
                var options = DE.Views.WordCountOptions.get();
                this._selInfo = this.api.asc_GetSelectionDocInfo ? this.api.asc_GetSelectionDocInfo(options) : null;
                this.api.startGetDocInfo(options);
            },

            getCountOptionItems: function() {
                return [this.chIncludeHdrFtr, this.chIncludeComments, this.chDashSeparatesWords];
            },

            // screen readers announce the options as check boxes in the menu
            updateCountOptionsAria: function() {
                this.getCountOptionItems().forEach(function(item) {
                    item && item.rendered && item.cmpEl.find('> a').attr({role: 'menuitemcheckbox', 'aria-checked': !!item.isChecked()});
                });
            },

            onDocInfoKeyDown: function(e) {
                if (!this.btnDocInfo.isMenuOpen()) return;
                if (e.keyCode === Common.UI.Keys.ESC) {
                    this._focusDocInfoOnHide = true;
                } else if (e.keyCode === Common.UI.Keys.RETURN || e.keyCode === Common.UI.Keys.SPACE) {
                    // Enter or Space switches the focused option and keeps the menu open, like a mouse click
                    var focused = document.activeElement,
                        item = _.find(this.getCountOptionItems(), function(item) {
                            return item && item.rendered && item.cmpEl.find('> a')[0] === focused;
                        });
                    if (item && !item.isDisabled()) {
                        item.toggle();
                        e.preventDefault();
                        e.stopPropagation();
                        return false;
                    }
                }
            },

            onDocInfoHide: function() {
                if (this._focusDocInfoOnHide) {
                    // Escape gives the focus back to the word count button, not to the document
                    this._focusDocInfoOnHide = false;
                    var btn = this.btnDocInfo;
                    setTimeout(function() { btn.focus(); }, 1);
                }
            },

            // item.value is the option name in DE.Views.WordCountOptions
            onCountOptionToggle: function(item, checked) {
                DE.Views.WordCountOptions.set(item.value, checked);
                this.updateCountOptionsAria();
                this.restartDocInfo();
            },

            restartDocInfo: function() {
                if (!this.api) return;
                this.api.stopGetDocInfo();
                this.onDocInfoShow();
            },

            onGetDocInfoStart: function() {
                this.infoObj = {PageCount: 0, WordsCount: 0, ParagraphCount: 0, SymbolsCount: 0, SymbolsWSCount:0};
            },

            onDocInfo: function(obj) {
                if (obj && this.btnDocInfo && this.btnDocInfo.menu) {
                    var me = this,
                        items = this.btnDocInfo.menu.items,
                        sel = this._selInfo,
                        shownRows = false;
                    this.docInfoRows.forEach(function(row, i) {
                        var getter = row.getter,
                            available = !!obj[getter];
                        // a row whose counter this sdkjs build lacks is hidden rather than left showing 0
                        if (row.optional && items[i].isVisible() !== available) {
                            items[i].setVisible(available);
                            shownRows = true;
                        }
                        if (!available) return;
                        var total = obj[getter](),
                            part = sel && sel[getter] ? sel[getter]() : -1;
                        if (total>-1)
                            items[i].options.value = part>-1 ? Common.Utils.String.format(me.txtSelectionOf, part, total) : total;
                    });
                    // the menu was placed above the button before these rows were shown, so place it again
                    shownRows && this.btnDocInfo.menu.isVisible() && this.btnDocInfo.menu.alignPosition();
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
                this.fillDocInfo();
            },

            fillDocInfo:  function() {
                if (!this.btnDocInfo || !this.btnDocInfo.menu || !this.btnDocInfo.menu.isVisible()) return;

                // only the statistic rows show values, the rest of the menu keeps its own markup
                this.btnDocInfo.menu.items.slice(0, this.docInfoRows.length).forEach(function(item){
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
            // the statistic rows come first in the word count menu, in this order; getter is the CDocInfoProp
            // method that gives the row its value, caption the name of the text. Older sdkjs builds have no
            // tracked-change counters, so the optional rows stay hidden until a count arrives
            docInfoRowList: [
                { getter: 'get_PageCount', caption: 'txtPages' },
                { getter: 'get_ParagraphCount', caption: 'txtParagraphs' },
                { getter: 'get_WordsCount', caption: 'txtWords' },
                { getter: 'get_SymbolsCount', caption: 'txtSymbols' },
                { getter: 'get_SymbolsWSCount', caption: 'txtSpaces' },
                { getter: 'get_AddedWordsCount', caption: 'txtAddedWords', optional: true },
                { getter: 'get_DeletedWordsCount', caption: 'txtDeletedWords', optional: true }
            ],

            txtPages: 'Pages',
            txtWords: 'Words',
            txtParagraphs: 'Paragraphs',
            txtSymbols: 'Symbols',
            txtSpaces: 'Symbols with spaces',
            txtSelectionOf: '{0} of {1}',
            txtIncludeHdrFtr: 'Include headers and footers',
            txtIncludeComments: 'Include comments',
            txtDashSeparatesWords: 'Dashes separate words',
            txtAddedWords: 'Inserted words (tracked changes)',
            txtDeletedWords: 'Deleted words (tracked changes)'
        }, DE.Views.Statusbar || {}));
    }
);
