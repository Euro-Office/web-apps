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

/**
 *  ViewTab.js
 *
 *  Created on 06.12.2021
 *
 */

define([
    'core',
    'pdfeditor/main/app/view/ViewTab'
], function () {
    'use strict';

    PDFE.Controllers.ViewTab = Backbone.Controller.extend(_.extend({
        models : [],
        collections : [
        ],
        views : [
            'ViewTab'
        ],
        sdkViewName : '#id_main',

        initialize: function () {
        },
        onLaunch: function () {
            this._state = {};
            Common.NotificationCenter.on('app:ready', this.onAppReady.bind(this));
            Common.NotificationCenter.on('contenttheme:dark', this.onContentThemeChangedToDark.bind(this));
            Common.NotificationCenter.on('uitheme:changed', this.onThemeChanged.bind(this));
            Common.NotificationCenter.on('document:ready', _.bind(this.onDocumentReady, this));
            Common.NotificationCenter.on('tabstyle:changed', this.onTabStyleChange.bind(this));
        },

        setApi: function (api) {
            if (api) {
                this.api = api;
                this.api.asc_registerCallback('asc_onZoomChange', _.bind(this.onZoomChange, this));
                this.api.asc_registerCallback('asc_onCoAuthoringDisconnect', _.bind(this.onCoAuthoringDisconnect, this));
                Common.NotificationCenter.on('api:disconnect', _.bind(this.onCoAuthoringDisconnect, this));
            }
            return this;
        },

        setConfig: function(config) {
            this.mode = config.mode;
            this.toolbar = config.toolbar;
            this.view = this.createView('ViewTab', {
                toolbar: this.toolbar.toolbar,
                mode: this.mode,
                compactToolbar: this.toolbar.toolbar.isCompactView
            });
            this.addListeners({
                'ViewTab': {
                    'zoom:topage': _.bind(this.onBtnZoomTo, this, 'topage'),
                    'zoom:towidth': _.bind(this.onBtnZoomTo, this, 'towidth'),
                    'darkmode:change': _.bind(this.onChangeDarkMode, this),
                    'macros:click':  _.bind(this.onClickMacros, this),
                    'viewtab:comparepdf': _.bind(this.onComparePdf, this),
                    'viewtab:searchpdfs': _.bind(this.onSearchPdfs, this)
                },
                'Toolbar': {
                    'view:compact': _.bind(function (toolbar, state) {
                        this.view.chToolbar.setValue(!state, true);
                    }, this)
                },
                'Statusbar': {
                    'view:hide': _.bind(function (statusbar, state) {
                        this.view.chStatusbar.setValue(!state, true);
                    }, this)
                },
                'LeftMenu': {
                    'view:hide': _.bind(function (leftmenu, state) {
                        this.view.chLeftMenu.setValue(!state, true);
                    }, this)
                }
            });
        },

        SetDisabled: function(state) {
            this.view && this.view.SetDisabled(state);
        },

        createToolbarPanel: function() {
            return this.view.getPanel();
        },

        getView: function(name) {
            return !name && this.view ?
                this.view : Backbone.Controller.prototype.getView.call(this, name);
        },

        onCoAuthoringDisconnect: function() {
            Common.Utils.lockControls(Common.enumLock.lostConnect, true, {array: this.view.lockedControls});
        },

        onAppReady: function (config) {
            var me = this;
            if (me.view) {
                (new Promise(function (accept, reject) {
                    accept();
                })).then(function(){
                    me.view.setEvents();

                    if (!Common.UI.Themes.available()) {
                        me.view.btnInterfaceTheme.$el.closest('.group').remove();
                        me.view.$el.find('.separator-theme').remove();
                    }
                    var emptyGroup = [];
                    if (config.canBrandingExt && config.customization && config.customization.statusBar === false || !Common.UI.LayoutManager.isElementVisible('statusBar')) {
                        emptyGroup.push(me.view.chStatusbar.$el.closest('.elset'));
                        me.view.chStatusbar.$el.remove();
                    }

                    if (config.canBrandingExt && config.customization && config.customization.leftMenu === false || !Common.UI.LayoutManager.isElementVisible('leftMenu')) {
                        emptyGroup.push(me.view.chLeftMenu.$el.closest('.elset'));
                        me.view.chLeftMenu.$el.remove();
                    } else if (emptyGroup.length>0) {
                        emptyGroup.push(me.view.chLeftMenu.$el.closest('.elset'));
                        emptyGroup.shift().append(me.view.chLeftMenu.$el[0]);
                    }

                    if (!config.canPDFEdit || config.canBrandingExt && config.customization && config.customization.rightMenu === false || !Common.UI.LayoutManager.isElementVisible('rightMenu')) {
                        emptyGroup.push(me.view.chRightMenu.$el.closest('.elset'));
                        me.view.chRightMenu.$el.remove();
                    } else if (emptyGroup.length>0) {
                        emptyGroup.push(me.view.chRightMenu.$el.closest('.elset'));
                        emptyGroup.shift().append(me.view.chRightMenu.$el[0]);
                    }
                    config.canPDFEdit && me.applyEditorMode(config);

                    if (emptyGroup.length>1) { // remove empty group
                        emptyGroup[emptyGroup.length-1].closest('.group').remove();
                    }

                    if (
                        !config.canPDFEdit ||
                        config.customization && config.customization.macros===false ||
                        (Common.Controllers.Desktop && Common.Controllers.Desktop.isWinXp())
                    ) {
                        me.view.$el.find('.macro').remove();
                    }

                    me.view.cmbsZoom.forEach(function (cmb) {
                        cmb.on('selected', _.bind(me.onSelectedZoomValue, me))
                            .on('changed:before',_.bind(me.onZoomChanged, me, true))
                            .on('changed:after', _.bind(me.onZoomChanged, me, false))
                            .on('combo:blur',    _.bind(me.onComboBlur, me, false));
                    });

                    if (me.view.btnNavigation) {
                        me.getApplication().getController('LeftMenu').leftMenu.btnNavigation.on('toggle', function (btn, state) {
                            if (state !== me.view.btnNavigation.pressed)
                                me.view.turnNavigation(state);
                        });
                    } else {
                        me.view.$el.find('.separator-navigation').hide().prev('.group').hide();
                    }

                    if (Common.UI.Themes.available()) {
                        function _add_tab_styles() {
                            let btn = me.view.btnInterfaceTheme;
                            if ( typeof(btn.menu) === 'object' )
                                btn.menu.addItem({caption: '--'}, true);
                            else
                                btn.setMenu(new Common.UI.Menu());
                            let mni = new Common.UI.MenuItem({
                                value: -1,
                                caption: me.view.textTabStyle,
                                menu: new Common.UI.Menu({
                                    menuAlign: 'tl-tr',
                                    items: [
                                        {value: 'fill', caption: me.view.textFill, checkable: true, toggleGroup: 'tabstyle'},
                                        {value: 'line', caption: me.view.textLine, checkable: true, toggleGroup: 'tabstyle'}
                                    ]
                                })
                            });
                            _.each(mni.menu.items, function(item){
                                item.setChecked(Common.Utils.InternalSettings.get("settings-tab-style")===item.value, true);
                            });
                            mni.menu.on('item:click', _.bind(function (menu, item) {
                                Common.UI.TabStyler.setStyle(item.value);
                            }, me));
                            btn.menu.addItem(mni, true);
                            me.view.menuTabStyle = mni.menu;
                        }
                        function _fill_themes() {
                            let btn = this.view.btnInterfaceTheme;
                            if ( typeof(btn.menu) == 'object' ) btn.menu.removeAll(true);
                            else btn.setMenu(new Common.UI.Menu());

                            var currentTheme = Common.UI.Themes.currentThemeId() || Common.UI.Themes.defaultThemeId(),
                                idx = 0;
                            for (var t in Common.UI.Themes.map()) {
                                btn.menu.insertItem(idx++, {
                                    value: t,
                                    caption: Common.UI.Themes.get(t).text,
                                    checked: t === currentTheme,
                                    checkable: true,
                                    toggleGroup: 'interface-theme'
                                });
                            }
                            // Common.UI.FeaturesManager.canChange('tabStyle', true) && _add_tab_styles();
                        }

                        Common.NotificationCenter.on('uitheme:countchanged', _fill_themes.bind(me));
                        _fill_themes.call(me);

                        if (me.view.btnInterfaceTheme.menu.getItemsLength(true)) {
                            // me.view.btnInterfaceTheme.setMenu(new Common.UI.Menu({items: menuItems}));
                            me.view.btnInterfaceTheme.menu.on('item:click', _.bind(function (menu, item) {
                                var value = item.value;
                                Common.UI.Themes.setTheme(value);
                                Common.Utils.lockControls(Common.enumLock.inLightTheme, !Common.UI.Themes.isDarkTheme(), {array: [me.view.btnDarkDocument]});
                            }, me));

                            setTimeout(function () {
                                me.onContentThemeChangedToDark(Common.UI.Themes.isContentThemeDark());
                                Common.Utils.lockControls(Common.enumLock.inLightTheme, !Common.UI.Themes.isDarkTheme(), {array: [me.view.btnDarkDocument]});
                            }, 0);
                        }
                    }

                    if (Common.Utils.InternalSettings.get('toolbar-active-tab')==='view')
                        Common.NotificationCenter.trigger('tab:set-active', 'view', true);
                });
            }
        },

        onDocumentReady: function() {
            Common.Utils.lockControls(Common.enumLock.disableOnStart, false, {array: this.view.lockedControls});
        },

        onZoomChange: function (percent, type) {
            this.view.btnsFitToPage.forEach(function (btn) {
                btn.toggle(type === 2, true);
            });
            this.view.btnsFitToWidth.forEach(function (btn) {
                btn.toggle(type === 1, true);
            });

            this.setZoomValue(percent);

            this._state.zoomValue = percent;
        },

        applyZoom: function (value) {
            var val = Math.max(10, Math.min(500, value));
            if (this._state.zoomValue === val)
                this.setZoomValue(this._state.zoomValue);
            this.api.zoom(val);
            Common.NotificationCenter.trigger('edit:complete', this.view);
        },

        onSelectedZoomValue: function (combo, record) {
            this.applyZoom(record.value);
        },

        onZoomChanged: function (before, combo, record, e) {
            var value = parseFloat(record.value);
            if (before) {
                var expr = new RegExp('^\\s*(\\d*(\\.|,)?\\d+)\\s*(%)?\\s*$');
                if (!expr.exec(record.value)) {
                    this.setZoomValue(this._state.zoomValue);
                    Common.NotificationCenter.trigger('edit:complete', this.view);
                }
            } else {
                if (this._state.zoomValue !== value && !isNaN(value)) {
                    this.applyZoom(value);
                } else if (record.value !== this._state.zoomValue + '%') {
                    this.setZoomValue(this._state.zoomValue);
                }
            }
        },

        setZoomValue: function(value) {
            this.view && this.view.cmbsZoom && this.view.cmbsZoom.forEach(function (cmb) {
                cmb.setValue(value, value + '%');
            });
        },

        // compare with another PDF, search in several PDFs
        showResultList: function(title, intro, rows, onClick) {
            var html = '<div class="box" style="padding: 10px 15px;">' +
                '<div style="margin-bottom:8px;">' + intro + '</div>' +
                '<div style="max-height:380px;overflow:auto;border:1px solid var(--border-regular-control);">';
            rows.forEach(function(row, index) {
                html += '<div class="pdf-result-row" data-index="' + index + '" style="padding:4px 8px;border-bottom:1px solid var(--border-divider);' + (onClick && row.page !== undefined ? 'cursor:pointer;' : '') + '">' +
                    '<span style="font-weight:bold;color:' + (row.color || 'inherit') + ';">' + Common.Utils.String.htmlEncode(row.label) + '</span> ' +
                    Common.Utils.String.htmlEncode(row.text) + '</div>';
            });
            html += '</div></div>';
            var win = new Common.UI.Window({title: title, width: 640, cls: 'modal-dlg', buttons: ['close'], tpl: html});
            // the dialog takes the focus (Close button), so Enter and Escape close it
            win.getFocusedComponents = function() { return win.getFooterButtons(); };
            win.getDefaultFocusableComponent = function() { return win.getFooterButtons()[0]; };
            win.on('render:after', function() {
                win.$window.find('.footer .dlg-btn').on('click', function() { win.close(); });
                onClick && win.$window.find('.pdf-result-row').on('click', function(e) {
                    onClick(rows[parseInt($(e.currentTarget).attr('data-index'), 10)]);
                });
            });
            win.show();
        },

        // red and green labels that are easy to read in light and dark themes
        getDiffColors: function() {
            var dark = Common.UI.Themes && Common.UI.Themes.isDarkTheme && Common.UI.Themes.isDarkTheme();
            return dark ? {removed: '#ff8a80', added: '#69f0ae'} : {removed: '#c62828', added: '#2e7d32'};
        },

        // true (and a message) if a comparison or search is still running
        isPdfTextReadingBusy: function() {
            if (this.api.asc_IsPdfTextReading && this.api.asc_IsPdfTextReading()) {
                Common.UI.warning({msg: this.view.txtBusy});
                return true;
            }
            return false;
        },

        onComparePdf: function() {
            var me = this, view = this.view;
            if (!this.api || !this.api.asc_PickPdfFiles || this.isPdfTextReadingBusy()) return;
            this.api.asc_PickPdfFiles(false, function(files) {
                if (!files.length) return;
                var started = me.api.asc_ComparePdfText(files[0].bytes, function(result) {
                    if (!result) {
                        Common.UI.warning({msg: view.txtCannotRead});
                        return;
                    }
                    if (!result.openHasText || !result.otherHasText) {
                        Common.UI.warning({msg: result.openHasText ? Common.Utils.String.format(view.txtNoTextOther, files[0].name) : view.txtNoTextOpen});
                        return;
                    }
                    var colors = me.getDiffColors();
                    var rows = [];
                    result.removed.forEach(function(s) {
                        rows.push({label: '− ' + Common.Utils.String.format(view.txtPageN, s.page + 1) + ':', text: s.text, color: colors.removed, page: s.page});
                    });
                    result.added.forEach(function(s) {
                        rows.push({label: '+ ' + Common.Utils.String.format(view.txtOtherPageN, s.page + 1) + ':', text: s.text, color: colors.added});
                    });
                    var intro = rows.length ? Common.Utils.String.format(view.txtCompareIntro, files[0].name, result.removed.length, result.added.length)
                                            : Common.Utils.String.format(view.txtCompareSame, files[0].name);
                    if (result.coarse)
                        intro += ' ' + view.txtCompareCoarse;
                    me.showResultList(view.capComparePdf, Common.Utils.String.htmlEncode(intro), rows, function(row) {
                        // row.page is the 0-based page of the open file
                        row.page !== undefined && me.api.goToPage(row.page);
                    });
                });
                started === false && Common.UI.warning({msg: view.txtBusy});
            });
        },

        onSearchPdfs: function() {
            var me = this, view = this.view;
            if (!this.api || !this.api.asc_PickPdfFiles || this.isPdfTextReadingBusy()) return;
            (new Common.Views.TextInputDialog({
                title: view.capSearchPdfs,
                label: view.txtSearchFor,
                value: '',
                inputConfig: {allowBlank: false},
                handler: function(result, text) {
                    text = (text || '').trim();
                    if (result != 'ok' || !text) return;
                    // the files are read one at a time during the search (isLazy), not all before it
                    me.api.asc_PickPdfFiles(true, function(files) {
                        if (!files.length) return;
                        var started = me.api.asc_SearchInPdfFiles(text, files, function(found, info) {
                            // page -1: the file can't be read, -2: it has no text (scanned)
                            var rows = found.map(function(r) {
                                return {label: r.name + (r.page < 0 ? '' : ', ' + Common.Utils.String.format(view.txtPageN, r.page + 1)) + ':',
                                        text: r.page === -1 ? view.txtCannotRead : (r.page === -2 ? view.txtNoText : r.text)};
                            });
                            var hits = found.filter(function(r) { return r.page >= 0; }).length;
                            var intro = Common.Utils.String.format(view.txtSearchIntro, text, hits, files.length);
                            if (info && info.capped)
                                intro += ' ' + Common.Utils.String.format(view.txtSearchCapped, info.maxResults, info.searchedFiles, files.length);
                            me.showResultList(view.capSearchPdfs, Common.Utils.String.htmlEncode(intro), rows);
                        });
                        started === false && Common.UI.warning({msg: view.txtBusy});
                    }, true);
                }
            })).show();
        },

        onBtnZoomTo: function(type, btn) {
            var func;
            if ( type === 'topage' ) {
                func = 'zoomFitToPage';
            } else {
                func = 'zoomFitToWidth';
            }
            if ( btn && !btn.pressed )
                this.api.zoomCustomMode();
            else
                this.api[func]();
            Common.NotificationCenter.trigger('edit:complete', this.view);
        },

        onChangeDarkMode: function (isdarkmode) {
            if (!this._darkModeTimer) {
                var me = this;
                me._darkModeTimer = setTimeout(function() {
                    me._darkModeTimer = undefined;
                }, 500);
                Common.UI.Themes.setContentTheme(isdarkmode?'dark':'light');
            } else
                this.onContentThemeChangedToDark(Common.UI.Themes.isContentThemeDark());
        },

        onContentThemeChangedToDark: function (isdark) {
            this.view && this.view.btnDarkDocument.toggle(isdark, true);
        },

        onThemeChanged: function () {
            if (this.view && Common.UI.Themes.available() && this.view.btnInterfaceTheme.menu && (typeof (this.view.btnInterfaceTheme.menu) === 'object')) {
                var current_theme = Common.UI.Themes.currentThemeId() || Common.UI.Themes.defaultThemeId(),
                    menu_item = _.findWhere(this.view.btnInterfaceTheme.menu.getItems(true), {value: current_theme});
                if ( menu_item ) {
                    this.view.btnInterfaceTheme.menu.clearAll(true);
                    menu_item.setChecked(true, true);
                }
                Common.Utils.lockControls(Common.enumLock.inLightTheme, !Common.UI.Themes.isDarkTheme(), {array: [this.view.btnDarkDocument]});
            }
        },

        onTabStyleChange: function () {
            if (this.view && this.view.menuTabStyle) {
                _.each(this.view.menuTabStyle.items, function(item){
                    item.setChecked(Common.Utils.InternalSettings.get("settings-tab-style")===item.value, true);
                });
            }
        },

        onClickMacros: function() {
            var macrosWindow = new Common.Views.MacrosDialog({
                api: this.api,
            });
            macrosWindow.show();
        },

        onComboBlur: function() {
            Common.NotificationCenter.trigger('edit:complete', this.view);
        },

        applyEditorMode: function(config) {
            if (this.view) {
                this.view.$el && this.view.$el.find('.macro')[(config || this.mode)['isPDFEdit'] ? 'show' : 'hide']();
            }
            if (this.view && this.view.chRightMenu) {
                var isVisible = (config || this.mode)['isPDFEdit'];
                isVisible && this.view.chRightMenu.$el.closest('.elset').addClass('transparent');
                this.view.chRightMenu.setVisible(isVisible);
                if (this.toolbar && this.toolbar.toolbar) {
                    this.toolbar.toolbar.moveAllFromMoreButton('view');
                    this.toolbar.toolbar.processPanelVisible(null, true, true);
                }
                this.view.chRightMenu.$el.closest('.elset').removeClass('transparent');
            }
        }

    }, PDFE.Controllers.ViewTab || {}));
});