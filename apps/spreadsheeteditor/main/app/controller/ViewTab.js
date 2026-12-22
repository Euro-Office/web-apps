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
 *  Created on 08.07.2020
 *
 */

define([
    'core',
    'spreadsheeteditor/main/app/view/ViewTab'
], function () {
    'use strict';

    // Theme tokens sdkjs uses to draw the row/column headers (also in a Sheet View), the corner box
    // and the outline area.
    // Source of truth: colorMap in sdkjs/common/skin.js, read by WorksheetViewSettings in
    // sdkjs/cell/view/WorkbookView.js. 'border-toolbar' is an interface token that sdkjs also
    // uses for the outline area separators.
    var lightCanvasChromeTokens = [
        'canvas-cell-title-background',
        'canvas-cell-title-background-hover',
        'canvas-cell-title-background-selected',
        'canvas-cell-title-border',
        'canvas-cell-title-border-hover',
        'canvas-cell-title-border-selected',
        'canvas-cell-title-text',
        'canvas-select-all-icon',
        'canvas-sheet-view-cell-background',
        'canvas-sheet-view-cell-background-hover',
        'canvas-sheet-view-cell-background-pressed',
        'canvas-sheet-view-cell-title-label',
        'canvas-sheet-view-select-all-icon',
        'canvas-high-contrast',
        'border-toolbar'
    ];

    // Whether the dark filter also covers drawing objects (charts, shapes, text boxes,
    // equations, images). It applies only when sdkjs draws pictures with @dark-filter-pictures
    // (asc_setPictureDisplayFilter, see applyDarkFilter); otherwise drawing objects keep
    // their original colors.
    var darkFilterDrawingObjects = true;

    SSE.Controllers.ViewTab = Backbone.Controller.extend(_.extend({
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
            Common.NotificationCenter.on('uitheme:changed', this.onThemeChanged.bind(this));
            Common.NotificationCenter.on('tabstyle:changed', this.onTabStyleChange.bind(this));
            Common.NotificationCenter.on('contenttheme:dark', _.bind(function () {
                this.applyDarkFilter();
                this.updateDarkDocumentButton();
            }, this));
            Common.NotificationCenter.on('document:ready', _.bind(function () {
                this._state.documentReady = true;
                this.showDarkDocumentInfo();
            }, this));
        },

        setApi: function (api) {
            if (api) {
                this.api = api;
                this.api.asc_registerCallback('asc_onZoomChanged',              this.onApiZoomChange.bind(this));
                this.api.asc_registerCallback('asc_onChangeActiveNamedSheetView',     _.bind(this.onChangeActiveNamedSheetView, this));
                this.api.asc_registerCallback('asc_onWorksheetLocked',      _.bind(this.onWorksheetLocked, this));
                this.api.asc_registerCallback('asc_onSheetsChanged',            this.onApiSheetChanged.bind(this));
                this.api.asc_registerCallback('asc_onUpdateSheetViewSettings',  this.onApiSheetChanged.bind(this));
                this.api.asc_registerCallback('asc_updateSheetViewType',    this.onApiUpdateSheetViewType.bind(this));
                this.api.asc_registerCallback('asc_onMacroRecordingStart', _.bind(this.updateMacroState, this, true, false));
                this.api.asc_registerCallback('asc_onMacroRecordingStop', _.bind(this.updateMacroState, this, false));
                this.api.asc_registerCallback('asc_onMacroRecordingPause', _.bind(this.updateMacroState, this, true, true));
                this.api.asc_registerCallback('asc_onMacroRecordingResume', _.bind(this.updateMacroState, this, true, false));
                this.api.asc_registerCallback('asc_onCoAuthoringDisconnect',_.bind(this.onCoAuthoringDisconnect, this));
                Common.NotificationCenter.on('api:disconnect', _.bind(this.onCoAuthoringDisconnect, this));
                this.applyDarkFilter();
            }
            return this;
        },

        setConfig: function(config) {
            this.toolbar = config.toolbar;
            var mode = config.mode;
            this.view = this.createView('ViewTab', {
                toolbar: this.toolbar.toolbar,
                mode: mode,
                compactToolbar: this.toolbar.toolbar.isCompactView
            });
            this.updateDarkDocumentButton();
            this.addListeners({
                'ViewTab': {
                    'zoom:selected': _.bind(this.onSelectedZoomValue, this),
                    'zoom:changedbefore': _.bind(this.onZoomChanged, this),
                    'zoom:changedafter': _.bind(this.onZoomChanged, this),
                    'viewtab:freeze': this.onFreeze,
                    'viewtab:freezeshadow': this.onFreezeShadow,
                    'viewtab:formula': this.onViewSettings,
                    'viewtab:headings': this.onViewSettings,
                    'viewtab:gridlines': this.onViewSettings,
                    'viewtab:zeros': this.onViewSettings,
                    'viewtab:zoom': this.onZoom,
                    'viewtab:showview': this.onShowView,
                    'viewtab:openview': this.onOpenView,
                    'viewtab:createview': this.onCreateView,
                    'viewtab:manager': this.onOpenManager,
                    'viewtab:viewmode': this.onPreviewMode,
                    'darkmode:change': _.bind(this.onChangeDarkMode, this),
                    'macros:click':  this.onClickMacros,
                    'macros:record':  _.bind(this.onClickMacrosRec, this),
                    'macros:pause':  _.bind(this.onClickMacrosPause, this)
                },
                'Statusbar': {
                    'sheet:changed': this.onApiSheetChanged.bind(this),
                    'view:compact': _.bind(function (statusbar, state) {
                        this.view.chStatusbar.setValue(state, true);
                    }, this)
                },
                'Toolbar': {
                    'view:compact': _.bind(function (toolbar, state) {
                        this.view.chToolbar.setValue(!state, true);
                    }, this)
                },
                'LeftMenu': {
                    'view:hide': _.bind(function (leftmenu, state) {
                        this.view.chLeftMenu.setValue(!state, true);
                    }, this)
                },
                'RightMenu': {
                    'view:hide': _.bind(function (leftmenu, state) {
                        this.view.chRightMenu.setValue(!state, true);
                    }, this)
                }
            });
            Common.NotificationCenter.on('layout:changed', _.bind(this.onLayoutChanged, this));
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
            this.view && Common.Utils.lockControls(Common.enumLock.lostConnect, true, {array: [this.view.btnDarkDocument]});
            this.SetDisabled(true);
        },

        onChangeActiveNamedSheetView: function() {
            if (!this.toolbar.editMode || !this.view) return;

            Common.Utils.lockControls(Common.enumLock.sheetView, this.api.asc_getActiveNamedSheetView && !this.api.asc_getActiveNamedSheetView(this.api.asc_getActiveWorksheetIndex()),
                                      {array: [this.view.btnCloseView]});
        },

        onFreeze: function(type) {
            if (this.api) {
                this.api.asc_freezePane(type);
            }
            Common.NotificationCenter.trigger('edit:complete', this.view);
        },

        onFreezeShadow: function (checked) {
            this.api.asc_setFrozenPaneBorderType(checked ? Asc.c_oAscFrozenPaneBorderType.shadow : Asc.c_oAscFrozenPaneBorderType.line);
            Common.localStorage.setBool('sse-freeze-shadow', checked);
            Common.NotificationCenter.trigger('edit:complete', this.view);
        },

        applyZoom: function (value) {
            var val = Math.max(10, Math.min(500, value));
            if (this._state.zoomValue === val)
                this.view.cmbZoom.setValue(this._state.zoomValue, this._state.zoomValue + '%');
            this.api.asc_setZoom(val/100);
            Common.NotificationCenter.trigger('edit:complete', this.view);
        },

        onSelectedZoomValue: function (combo, record) {
            this.applyZoom(record.value);
        },

        onZoomChanged: function (before, combo, record, e) {
            var value = parseFloat(record.value);
            if (this._state.zoomValue === undefined) {
                this._state.zoomValue = 100;
            }
            if (before) {
                var expr = new RegExp('^\\s*(\\d*(\\.|,)?\\d+)\\s*(%)?\\s*$');
                if (!expr.exec(record.value)) {
                    this.view.cmbZoom.setValue(this._state.zoomValue, this._state.zoomValue + '%');
                    Common.NotificationCenter.trigger('edit:complete', this.view);
                }
            } else {
                if (this._state.zoomValue !== value && !isNaN(value)) {
                    this.applyZoom(value);
                } else if (record.value !== this._state.zoomValue + '%') {
                    this.view.cmbZoom.setValue(this._state.zoomValue, this._state.zoomValue + '%');
                }
            }
        },

        onViewSettings: function(type, value){
            if (this.api) {
                switch (type) {
                    case 1: this.api.asc_setDisplayHeadings(value); break;
                    case 2: this.api.asc_setDisplayGridlines(value); break;
                    case 3: this.api.asc_setShowZeros(value); break;
                }
            }
            Common.NotificationCenter.trigger('edit:complete', this.view);
        },

        onShowView: function() {
            var views = this.api.asc_getNamedSheetViews(),
                menu = this.view.btnSheetView.menu._innerMenu,
                active = false;

            menu.removeItems(1, menu.items.length-1);
            _.each(views, function(item, index) {
                menu.addItem(new Common.UI.MenuItem({
                    caption : item.asc_getName(),
                    checkable: true,
                    allowDepress: false,
                    checked : item.asc_getIsActive(),
                    template    : _.template([
                        '<a id="<%= id %>" style="<%= style %>" tabindex="-1" type="menuitem">',
                        '<%= Common.Utils.String.htmlEncode(caption) %>',
                        '</a>'
                    ].join(''))
                }));
                if (item.asc_getIsActive())
                    active = true;
            });
            menu.items[0].setChecked(!active, true);
        },

        onOpenView: function(item) {
            this.api && this.api.asc_setActiveNamedSheetView((item.value == 'default') ? null : item.name);
        },

        onCreateView: function(item) {
            this.api && this.api.asc_addNamedSheetView(null, true);
        },

        onOpenManager: function(item) {
            var me = this;
            (new SSE.Views.ViewManagerDlg({
                api: this.api,
                handler: function(result, value) {
                    if (result == 'ok' && value) {
                        if (me.api) {
                            me.api.asc_setActiveNamedSheetView(value);
                        }
                    }
                    Common.NotificationCenter.trigger('edit:complete', me.view);
                },
                views: this.api.asc_getNamedSheetViews()
            })).on('close', function(win){
            }).show();
        },

        onWorksheetLocked: function(index,locked) {
            if (index == this.api.asc_getActiveWorksheetIndex()) {
                Common.Utils.lockControls(Common.enumLock.sheetLock, locked, {array: [this.view.chHeadings, this.view.chGridlines, this.view.btnFreezePanes, this.view.chZeros,
                                                                                            this.view.btnViewNormal, this.view.btnViewPageBreak]});
            }
        },

        onApiSheetChanged: function() {
            if (!this.toolbar.mode || !this.toolbar.mode.isEdit || this.toolbar.mode.isEditDiagram || this.toolbar.mode.isEditMailMerge || this.toolbar.mode.isEditOle) return;

            var params  = this.api.asc_getSheetViewSettings();
            this.view.chHeadings.setValue(!!params.asc_getShowRowColHeaders(), true);
            this.view.chGridlines.setValue(!!params.asc_getShowGridLines(), true);
            this.view.btnFreezePanes.menu && (typeof this.view.btnFreezePanes.menu === 'object') && this.view.btnFreezePanes.menu.items && this.view.btnFreezePanes.menu.items[0].setCaption(!!params.asc_getIsFreezePane() ? this.view.textUnFreeze : this.view.capBtnFreeze);
            this.view.chZeros.setValue(!!params.asc_getShowZeros(), true);

            var currentSheet = this.api.asc_getActiveWorksheetIndex();
            this.onWorksheetLocked(currentSheet, this.api.asc_isWorksheetLockedOrDeleted(currentSheet));
            this.onApiUpdateSheetViewType(currentSheet);
        },

        onLayoutChanged: function(area) {
            if (area=='celleditor' && arguments[1]) {
                this.view.chFormula.setValue(arguments[1]=='showed', true);
            }
        },

        onApiZoomChange: function(zf, type){
            var value = Math.floor((zf + .005) * 100);
            this.view.cmbZoom.setValue(value, value + '%');
            this._state.zoomValue = value;
        },

        onThemeChanged: function () {
            this.applyDarkFilter(true);
            this.updateDarkDocumentButton();

            if (this.view && Common.UI.Themes.available() && this.view.btnInterfaceTheme.menu && (typeof (this.view.btnInterfaceTheme.menu) === 'object')) {
                var current_theme = Common.UI.Themes.currentThemeId() || Common.UI.Themes.defaultThemeId(),
                    menu_item = _.findWhere(this.view.btnInterfaceTheme.menu.getItems(true), {value: current_theme});
                if ( !!menu_item ) {
                    this.view.btnInterfaceTheme.menu.clearAll(true);
                    menu_item.setChecked(true, true);
                }
            }
        },

        onChangeDarkMode: function (isdarkmode) {
            // Clicks closer than 500 ms apart are ignored and the button shows the current state again
            if (!this._darkModeTimer) {
                var me = this;
                me._darkModeTimer = setTimeout(function () {
                    me._darkModeTimer = undefined;
                }, 500);
                Common.UI.Themes.setContentTheme(isdarkmode ? 'dark' : 'light');
            } else
                this.updateDarkDocumentButton();
        },

        // The button is pressed when the shared setting is on, and locked in light interface themes
        updateDarkDocumentButton: function () {
            if (!this.view) return;
            this.view.btnDarkDocument.toggle(Common.UI.Themes.isContentThemeDark(), true);
            Common.Utils.lockControls(Common.enumLock.inLightTheme, !Common.UI.Themes.isDarkTheme(), {array: [this.view.btnDarkDocument]});
        },

        // The dark filter follows the shared "dark document" setting and applies in dark
        // interface themes only.
        applyDarkFilter: function (themeChanged) {
            if (!this.api) return;
            var on = Common.UI.Themes.isDarkTheme() && Common.UI.Themes.isContentThemeDark();
            // On a theme change, Themes.js apply_theme sends the theme's own skin after contenttheme:dark,
            // which overwrites the light canvas chrome; uitheme:changed comes next and sends it again,
            // even when the filter state is unchanged
            if (on === this._state.darkFilter && !themeChanged) return;
            this._state.darkFilter = on;
            document.body.classList.toggle('canvas-dark-filter', on);
            // sdkjs draws pictures with @dark-filter-pictures, so the objects filter shows them close to their real colors.
            // It returns false when the browser has no canvas filter (Safari): the objects then stay unfiltered,
            // so pictures never display as negatives
            var objects = on && darkFilterDrawingObjects,
                objectsFiltered = false;
            if (typeof this.api.asc_setPictureDisplayFilter === 'function')
                objectsFiltered = this.api.asc_setPictureDisplayFilter(objects ?
                    getComputedStyle(document.body).getPropertyValue('--dark-filter-pictures').trim() : '') === true && objects;
            document.body.classList.toggle('canvas-dark-filter-objects', objectsFiltered);
            // sdkjs keeps every key sent in one skin entry per theme type, so ColorFiltering sent
            // while the filter was on stays in the dark entry; a theme change sends it again
            if (on || this._state.lightCanvasChrome || themeChanged)            
                this.setLightCanvasChrome(on);
            this.showDarkDocumentInfo();
        },

        // Explains the dark filter the first time it is applied in this editor, whether by
        // the button or at load (the setting is shared with the document editor). It counts
        // as seen once the user closes it, so a box hidden behind another one comes back.
        showDarkDocumentInfo: function () {
            if (!this._state.darkFilter || !this._state.documentReady || !this.view || this._state.darkDocumentInfoOpen ||
                    Common.localStorage.getBool('sse-hide-dark-document-info'))
                return;

            var me = this;
            me._state.darkDocumentInfoOpen = true;
            Common.UI.info({
                width: 500,
                msg: me.view.textDarkDocumentInfo,
                callback: function () {
                    me._state.darkDocumentInfoOpen = false;
                    Common.localStorage.setBool('sse-hide-dark-document-info', true);
                }
            });
        },

        // Draws the canvas chrome (row/column headers, corner box, outline area) in the
        // light theme's colors, whatever the interface theme. Used by the dark filter,
        // which inverts the canvas and so turns that light chrome dark. Only the tokens of
        // lightCanvasChromeTokens are overridden, so scrollbars keep the current theme.
        // sdkjs also sends the skin to running plugins, which receive these light values too.
        setLightCanvasChrome: function (on) {
            this._state.lightCanvasChrome = on;

            var colors = Common.UI.Themes.getThemeColors();
            if (on) {
                // Theme classes are set on body, so :root holds the light theme's values
                var root_style = getComputedStyle(document.documentElement);
                lightCanvasChromeTokens.forEach(function (token) {
                    var value = root_style.getPropertyValue('--' + token).trim();
                    // A missing token keeps the current theme's color instead of sending an empty one
                    if (value)
                        colors[token] = value;
                });
            }
            // Filtered row numbers have no theme token: the values mirror ColorFiltering in the
            // light and dark skins of sdkjs/common/skin.js. sdkjs keeps the last value sent, so
            // it is sent in both states.
            colors['ColorFiltering'] = (on || colors.type !== 'dark') ? '#008636' : '#6BEC9F';
            this.api.asc_setSkin(colors);
        },

        onTabStyleChange: function () {
            if (this.view && this.view.menuTabStyle) {
                _.each(this.view.menuTabStyle.items, function(item){
                    item.setChecked(Common.Utils.InternalSettings.get("settings-tab-style")===item.value, true);
                });
            }
        },

        onPreviewMode: function(value) {
            this.api && this.api.asc_SetSheetViewType(value);
        },

        onClickMacros: function() {
            var macrosWindow = new Common.Views.MacrosDialog({
                api: this.api,
            });
            macrosWindow.show();
        },

        onClickMacrosRec: function() {
            var recorder = this.api.getMacroRecorder();
            recorder.isInProgress() ? recorder.stop() : recorder.start();
            Common.NotificationCenter.trigger('edit:complete', this.view);
        },

        onClickMacrosPause: function() {
            var recorder = this.api.getMacroRecorder();
            if (recorder.isInProgress()) {
                recorder.isPaused() ? recorder.resume() : recorder.pause();
            }
            Common.NotificationCenter.trigger('edit:complete', this.view);
        },

        updateMacroState: function(inProgress, paused) {
            if (this.view) {
                this.view.btnRecMacro.changeIcon({
                    next: inProgress ? 'btn-macros-stop' : 'btn-macros-record',
                    curr: inProgress ? 'btn-macros-record' : 'btn-macros-stop'
                });
                this.view.btnRecMacro.setCaption(inProgress ? this.view.textStopMacro : this.view.textRecMacro);
                this.view.btnRecMacro.updateHint(inProgress ? this.view.tipStopMacro : this.view.tipRecMacro);
                Common.Utils.lockControls(Common.enumLock.macrosStopped, !inProgress, {array: [this.view.btnPauseMacro]});
                if (!inProgress) {
                    this.view.btnPauseMacro.setCaption(this.view.textPauseMacro);
                    this.view.btnPauseMacro.updateHint(this.view.tipPauseMacro);
                } else {
                    this.view.btnPauseMacro.setCaption(paused ? this.view.textResumeMacro : this.view.textPauseMacro);
                    this.view.btnPauseMacro.updateHint(paused ? this.view.tipResumeMacro : this.view.tipPauseMacro);
                }
            }
        },

        onApiUpdateSheetViewType: function(index) {
            if (this.view && this.api && index === this.api.asc_getActiveWorksheetIndex()) {
                var value = this.api.asc_GetSheetViewType(index);
                this.view.btnViewPageBreak && this.view.btnViewPageBreak.toggle(value===Asc.c_oAscESheetViewType.pageBreakPreview, true);
                this.view.btnViewNormal && this.view.btnViewNormal.toggle(value===Asc.c_oAscESheetViewType.normal, true);
            }
        }


    }, SSE.Controllers.ViewTab || {}));
});
