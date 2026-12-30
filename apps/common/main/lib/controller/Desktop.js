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
 * Controller wraps up interaction with desktop app
 *
 * Created on 2/16/2018.
 */

define([
    'core'
], function () {
    'use strict';

    var webapp = window.DE || window.PE || window.SSE || window.PDFE || window.VE;
    var features = Object.assign({
                        version: '{{PRODUCT_VERSION}}',
                        eventloading: true,
                        titlebuttons: true,
                        uithemes: true,
                        btnhome: true,
                        quickprint: true,
                        framesize: {
                            width: window.innerWidth,
                            height: window.innerHeight
                        },
                    }, webapp.features);

    var native = window.desktop || window.AscDesktopEditor;
    !!native && native.execCommand('webapps:features', JSON.stringify(features));

    var Desktop = function () {
        var config = {version:'{{PRODUCT_VERSION}}'};
        var titlebuttons;
        var btnsave_icons = {
            'btn-save': 'save',
            'btn-save-coauth': 'coauth',
            'btn-synch': 'synch' };
        let recents = [];

        var nativevars,
            helpUrl;

        // A tab moved into its own window (singlewindow), or moved back (state false).
        // On Windows and Linux the editor window draws its own title bar, with the file name,
        // over the page's title row, so the page's own name and the parts that would show
        // through underneath (accent strip, user avatar: see .desktop-singlewindow in the styles)
        // are hidden. The macOS window keeps a native title bar above the page with its title
        // hidden, so nothing is covered there and the page keeps its name, as before
        // (the form filler hid it on every platform already).
        // The form filler has no home button (titlebuttons stays empty in view mode).
        const _applySingleWindow = function (state) {
            const covered = !!state && !Common.Utils.isMac,
                hidename = covered || (!!state && !!config.isFillFormApp);
            $("#title-doc-name")[hidename ? 'hide' : 'show']();
            $('body').toggleClass('desktop-singlewindow', covered);

            // $('#box-document-title .hedset')[state ? 'hide' : 'show']();
            !!titlebuttons && !!titlebuttons.home && titlebuttons.home.btn.setVisible(!!state);
        };

        if ( !!native ) {
            native.features = native.features || {};
            nativevars = window.RendererProcessVariable;

            window.on_native_message = function (cmd, param) {
                if (/^style:change/.test(cmd)) {
                    var obj = JSON.parse(param);

                    if ( obj.element == 'toolbar' ) {
                        if ( obj.action == 'off' && obj.style == 'native-color' ) {
                            $('.toolbar').removeClass('editor-native-color');
                        }
                    } else
                    if ( obj.element == 'body' ) {
                        if ( obj.action == 'merge' ) {
                            var style = document.createElement('style');
                            style.innerHTML = obj.style;
                            document.body.appendChild(style);
                        }
                    }
                } else
                if (/window:features/.test(cmd)) {
                    var obj = JSON.parse(param);
                    if (_.isNumber(obj.skiptoparea)) {
                        if ( $('.asc-window.modal').length && $('.asc-window.modal').position().top < obj.skiptoparea )
                            $('.asc-window.modal').css('top', obj.skiptoparea);

                        Common.Utils.InternalSettings.set('window-inactive-area-top', obj.skiptoparea);
                    }

                    if ( obj.singlewindow !== undefined ) {
                        _applySingleWindow(obj.singlewindow);

                        native.features.singlewindow = obj.singlewindow;
                        Common.NotificationCenter.trigger('desktop:window', {"compositetitle": native.features.singlewindow});
                    }
                } else
                if (/editor:config/.test(cmd)) {
                    if ( param == 'request' ) {
                        var opts = {
                            user: config.user,
                            title: { buttons: [] }
                        };

                        if ( !!titlebuttons ) {
                            if ( !$.isEmptyObject(titlebuttons) ) {
                                var header = webapp.getController('Viewport').getView('Common.Views.Header');
                                if (header) {
                                    if ( native.getViewportSettings ) {
                                        const viewport = native.getViewportSettings();
                                        if ( viewport.widgetType == 'window' && titlebuttons.home )
                                            titlebuttons.home.btn.setVisible(true);
                                    }

                                    for (var i in titlebuttons) {
                                        opts.title.buttons.push(_serializeHeaderButton(i, titlebuttons[i]));
                                    }
                                }
                            }

                            native.execCommand('editor:config', JSON.stringify(opts));
                        } else
                        if ( !config.callback_editorconfig ) {
                            config.callback_editorconfig = function() {
                                setTimeout(function(){window.on_native_message(cmd, param);},0);
                            }
                        }
                    }
                } else
                if (/button:click/.test(cmd)) {
                    var obj = JSON.parse(param);
                    if ( !!obj.action && !!titlebuttons[obj.action] ) {
                        titlebuttons[obj.action].btn.click();
                    }
                } else
                if (/theme:changed/.test(cmd)) {
                    Common.UI.Themes.setTheme(param, "native");
                } else
                if (/^uitheme:added/.test(cmd)) {
                    if ( !nativevars.localthemes )
                        nativevars.localthemes = [];

                    let json_objs;
                    try {
                        json_objs = JSON.parse(param);
                    } catch (e) {
                        console.warn('local theme is broken');
                    }

                    if ( json_objs ) {
                        if (json_objs instanceof Array) {
                            nativevars.localthemes = [].concat(nativevars.localthemes, json_objs);
                            Common.UI.Themes.addTheme({themes: json_objs});
                        } else {
                            nativevars.localthemes.push(json_objs);
                            Common.UI.Themes.addTheme(json_objs);
                        }
                    }
                } else
                if (/renderervars:changed/.test(cmd)) {
                    const opts = JSON.parse(param);

                    if ( opts.theme && opts.theme.system ) {
                        window.RendererProcessVariable.theme.system = opts.theme.system;

                        if ( Common.UI.Themes.currentThemeId() == 'theme-system' )
                            Common.UI.Themes.refreshTheme(true, 'native');
                    }
                } else
                if (/element:show/.test(cmd)) {
                    var _mr = /title:(?:(true|show)|(false|hide))/.exec(param);
                    if ( _mr ) {
                        if (!!_mr[1]) $('#app-title').show();
                        else if (!!_mr[2]) $('#app-title').hide();
                    }
                } else
                if (/althints:show/.test(cmd)) {
                    if ( /false|hide/.test(param) )
                        Common.NotificationCenter && Common.NotificationCenter.trigger('hints:clear');
                } else
                if (/file:print/.test(cmd)) {
                    webapp.getController('Main').onPrint();
                } else
                if (/printer:config/.test(cmd)) {
                    var currentPrinter = null;
                    var printers = [];
                    var paramParse;
                    try {
                        paramParse = JSON.parse(param);
                    } catch (e) {
                        console.warn('printers info is broken');
                    }
                    
                    if(paramParse){
                        paramParse.printers && (printers = paramParse.printers);
                        paramParse.current_printer && (currentPrinter = paramParse.current_printer);
                    }
                    const ctrl_print = webapp.getController('Print');
                    if ( ctrl_print )
                        ctrl_print.setPrintersInfo(currentPrinter, printers);
                } else
                if (/file:saveas/.test(cmd)) {
                    webapp.getController('Main').api.asc_DownloadAs();
                } else
                if (/file:save/.test(cmd)) {
                    webapp.getController('Main').api.asc_Save();
                }
            };

            window.on_native_message('editor:config', 'request');
            if ( !!window.native_message_cmd ) {
                for ( var c in window.native_message_cmd ) {
                    if (c == 'uitheme:changed') continue;
                    window.on_native_message(c, window.native_message_cmd[c]);
                }
            }

            native.execCommand('webapps:features', JSON.stringify(features));

            window.onupdaterecents = function (params) {
                recents = _parseRecents(params);
                Common.NotificationCenter.trigger('update:recents', recents);
            }

            // hide mask for modal window
            var style = document.createElement('style');
            style.appendChild(document.createTextNode('.modals-mask{opacity:0 !important;}'));
            document.getElementsByTagName('head')[0].appendChild(style);
        }

        var _serializeHeaderButton = function(action, config) {
            return {
                action: action,
                icon: config.icon || undefined,
                hint: config.btn.options.hint,
                disabled: config.btn.isDisabled(),
                visible: config.btn.isVisible(),
            };
        };

        var _onTitleButtonDisabled = function (action, e, status) {
            var _buttons = {};
            _buttons[action] = status;
            native.execCommand('title:button', JSON.stringify({disabled: _buttons}));
        };

        var _onSaveIconChanged = function (e, opts) {
            native.execCommand('title:button', JSON.stringify({'icon:changed': {'save': btnsave_icons[opts.next]}}));
        };

        var _onModalDialog = function (status) {
            if ( status == 'open' ) {
                native.execCommand('title:button', JSON.stringify({disabled: {'all':true}}));
            } else {
                var _buttons = {};
                for (var i in titlebuttons) {
                    _buttons[i] = titlebuttons[i].btn.isDisabled();
                }

                native.execCommand('title:button', JSON.stringify({'disabled': _buttons}));
            }
        };

        var _onHintsShow = function (visible, level) {
            let info = {
                visible: visible && !(level > 0),
            };

            if ( !!titlebuttons ) {
                info.hints = {};
                !!titlebuttons['print'] && (info.hints['print'] = titlebuttons['print'].btn.btnEl.attr('data-hint-title-lang'));
                !!titlebuttons['quickprint'] && (info.hints['quickprint'] = titlebuttons['quickprint'].btn.btnEl.attr('data-hint-title-lang'));
                !!titlebuttons['undo'] && (info.hints['undo'] = titlebuttons['undo'].btn.btnEl.attr('data-hint-title-lang'));
                !!titlebuttons['redo'] && (info.hints['redo'] = titlebuttons['redo'].btn.btnEl.attr('data-hint-title-lang'));
                !!titlebuttons['save'] && (info.hints['save'] = titlebuttons['save'].btn.btnEl.attr('data-hint-title-lang'));
                !!titlebuttons['startover'] && (info.hints['startover'] = titlebuttons['startover'].btn.btnEl.attr('data-hint-title-lang'));
            }

            native.execCommand('althints:show', JSON.stringify(info));
        }

        var _onKeyDown = function (e) {
            if ( Common.UI.HintManager && Common.UI.HintManager.isHintVisible() ) {
                native.execCommand('althints:keydown', JSON.stringify({code:e.keyCode}));
                console.log('hint keydown', e.keyCode);
            } else
            if ( e.keyCode == 78 /* N */ ) {
                if (config.canCreateNew && !e.shiftKey &&
                        ((Common.Utils.isWindows && e.ctrlKey && !e.metaKey) ||
                            (Common.Utils.isMac && e.metaKey && !e.ctrlKey)))
                {
                    this.process('create:new');
                }
            }
        }

        const _onApplySettings = function (menu) {
            if ( !!titlebuttons.quickprint ) {
                const var_name = window.SSE ? 'sse-settings-quick-print-button' :
                                    window.PE ? 'pe-settings-quick-print-button' :
                                    window.PDFE ? 'pdfe-settings-quick-print-button' :
                                    window.VE ? 've-settings-quick-print-button' : 'de-settings-quick-print-button';
                const is_btn_visible = Common.localStorage.getBool(var_name, false);

                if ( titlebuttons.quickprint.visible != is_btn_visible ) {
                    titlebuttons.quickprint.visible = is_btn_visible;
                    const obj = {
                        visible: {
                            quickprint: is_btn_visible,
                        }
                    };
                    native.execCommand('title:button', JSON.stringify(obj));
                }
            }
        }

        const _checkHelpAvailable = function () {
            const me = this;
            const build_url = function (arg1, arg2, arg3) {
                const re_ls = /\/$/;
                return (re_ls.test(arg1) ? arg1 : arg1 + '/') + arg2 + arg3;
            }

            fetch(build_url('resources/help/', Common.Locale.getDefaultLanguage(), '/Contents.json'))
                .then(function (response) {
                    if ( response.ok ) {
                        /* local help avail */
                        fetch(build_url('resources/help/', Common.Locale.getCurrentLanguage(), '/Contents.json'))
                            .then(function (response){
                                if ( response.ok )
                                    helpUrl = build_url('resources/help/', Common.Locale.getCurrentLanguage(), '');
                            })
                            .catch(function (e) {
                                helpUrl = build_url('resources/help/', Common.Locale.getDefaultLanguage(), '');
                            })
                    }
                }).catch(function (e) {
                    if ( me.helpUrl() ) {
                        fetch(build_url(me.helpUrl(), Common.Locale.getDefaultLanguage(), '/Contents.json'))
                            .then(function (response) {
                                // if ( response.ok )
                                    return response.json();
                            })
                            .then(function (text) {
                                /* remote help avail */
                                fetch(build_url(me.helpUrl(), Common.Locale.getCurrentLanguage(), '/Contents.json'))
                                    .then(function (response) {
                                        // if ( response.ok )
                                            return response.json();
                                    })
                                    .then(function (t) {
                                        helpUrl = build_url(me.helpUrl(), Common.Locale.getCurrentLanguage(), '');
                                    })
                                    .catch(function (e) {
                                        helpUrl = build_url(me.helpUrl(), Common.Locale.getDefaultLanguage(), '');
                                    });
                            })
                            .catch(function (e){
                            })
                    }
                });
        }

        const _onAppReady = function (opts) {
            _.extend(config, opts);
            !!native && native.execCommand('doc:onready', '');
            !!native && native.LocalFileRecents();

            $('.toolbar').addClass('editor-native-color');
        }

        const _onDocumentReady = function () {
            _autosaveFileStart();
            if ( config.isEdit ) {
                function get_locked_message (t, owner) {
                    switch (t) {
                        // case Asc.c_oAscLocalRestrictionType.Nosafe:
                        case Asc.c_oAscLocalRestrictionType.ReadOnly:
                            return Common.Locale.get("tipFileReadOnly",{name:"Common.Translation", default: "Document is read only. You can make changes and save its local copy later."});
                        default:
                            if ( owner ) {
                                // the tip shows its text as HTML, and the name comes from a lock file anyone may write
                                const name = Common.Utils.String.htmlEncode(owner);
                                return Common.Locale.get("tipFileLockedBy",{name:"Common.Translation", default: "Document is locked for editing by %1. You can make changes and save it as local copy later."})
                                            .replace('%1', function () { return name; });
                            }
                            return Common.Locale.get("tipFileLocked",{name:"Common.Translation", default: "Document is locked for editing. You can make changes and save its local copy later."});
                    }
                }

                const header = webapp.getController('Viewport').getView('Common.Views.Header');
                const api = webapp.getController('Main').api;
                const locktype = api.asc_getLocalRestrictions ? api.asc_getLocalRestrictions() : Asc.c_oAscLocalRestrictionType.None;
                const lockowner = api.asc_getLocalRestrictionsOwner ? api.asc_getLocalRestrictionsOwner() : '';
                const setReadOnly = function (readonly) {
                    features.readonly = readonly;
                    header.setDocumentReadOnly(readonly);
                    native.execCommand('webapps:features', JSON.stringify(features));
                };
                // the user can make changes, but has to save them as another file
                const editAsCopy = function () {
                    api.asc_setLocalRestrictions(Asc.c_oAscLocalRestrictionType.None);

                    (new Common.UI.SynchronizeTip({
                        extCls: 'no-arrow',
                        placement: 'bottom',
                        target: $('.toolbar'),
                        text: get_locked_message(locktype, lockowner),
                        showLink: false,
                    })).on('closeclick', function () {
                        this.close();
                    }).show();

                    api.asc_registerCallback('asc_onDocumentName', function () {
                        if ( features.readonly && api.asc_getLocalRestrictions() == Asc.c_oAscLocalRestrictionType.None )
                            setReadOnly(false);
                    });
                };

                const onUnlockFailed = function () {
                    const canReload = native.IsLocalFileExist(native.LocalFileGetSourcePath());
                    const buttons = [{
                        value: 'view',
                        caption: Common.Locale.get("warnFileLockedBtnView",{name:"Common.Translation", default: "Open for viewing"})
                    }];
                    // Enter presses the first button
                    canReload && buttons.unshift({
                        value: 'reload',
                        caption: Common.Locale.get("warnFileBtnReload",{name:"Common.Translation", default: "Reload"})
                    });
                    Common.UI.warning({
                        msg: canReload ? Common.Locale.get("warnFileUnlockFailed",{name:"Common.Translation", default: "The document couldn't be unlocked. Someone may have opened or changed it in the meantime."}) :
                                         Common.Locale.get("warnFileUnlockNotFound",{name:"Common.Translation", default: "The document couldn't be unlocked because its file can't be found. It may have been deleted, moved or renamed."}),
                        maxwidth: 600,
                        buttons: buttons,
                        primary: buttons[0].value,
                        callback: function (btn) {
                            if ( btn !== 'reload' ) {
                                editAsCopy();
                                return;
                            }
                            // nothing could be typed yet, and the app would drop the page's question silently
                            window.onbeforeunload = null;
                            native.LocalFileReload();
                        }
                    });
                };

                if ( Asc.c_oAscLocalRestrictionType.None !== locktype ) {
                    // set only if nothing but a lock file is in the way
                    const lockfile = api.asc_getLocalRestrictionsLockFile ? api.asc_getLocalRestrictionsLockFile() : null;

                    setReadOnly(true);
                    if ( !lockfile ) {
                        editAsCopy();
                        return;
                    }

                    // No editing until the user answers. Set again, because some editors drop it while loading.
                    api.asc_addRestriction(Asc.c_oAscRestrictionType.View);
                    Common.Utils.warningDocumentIsLocked({
                        owner: lockowner,
                        host: lockfile.host,
                        date: lockfile.date,
                        callback: function (unlock) {
                            if ( !unlock ) {
                                editAsCopy();
                                return;
                            }

                            api.asc_overrideLocalLock(function (isTaken) {
                                if ( isTaken ) {
                                    api.asc_setLocalRestrictions(Asc.c_oAscLocalRestrictionType.None);
                                    setReadOnly(false);
                                } else {
                                    onUnlockFailed();
                                }
                            });
                        }
                    });
                }
            }
        }

        const _onHidePreloader = function (mode) {
            features.viewmode = !window.PDFE ? !mode.isEdit : !!mode.isXpsViewer;
            features.viewmode && (features.btnhome = false);
            features.crypted = mode.isCrypted;
            native.execCommand('webapps:features', JSON.stringify(features));

            titlebuttons = {};
            if ( !features.viewmode ) {
                var header = webapp.getController('Viewport').getView('Common.Views.Header');

                {
                    let viewport;
                    if ( native.getViewportSettings ) {
                        viewport = native.getViewportSettings();
                    }

                    header.btnHome = (new Common.UI.Button({
                        cls: 'btn-header',
                        iconCls: 'toolbar__icon icon--inverse btn-home',
                        visible: viewport && viewport.widgetType == 'window',
                        hint: Common.Locale.get('hintBtnHome', {name:"Common.Controllers.Desktop", default: 'Show Main window'}),
                        dataHint:'0',
                        dataHintDirection: 'right',
                        dataHintOffset: '10, -18',
                        dataHintTitle: 'K'
                    })).render($('#box-document-title #slot-btn-dt-home'));
                    titlebuttons['home'] = {btn: header.btnHome};

                    header.btnHome.on('click', function (e) {
                        native.execCommand('title:button', JSON.stringify({click: "home"}));
                    });

                    $('#id-box-doc-name').on({
                        'dblclick': function (e) {
                            native.execCommand('title:dblclick', JSON.stringify({x: e.originalEvent.screenX, y: e.originalEvent.screenY}))
                        },
                        'mousedown': function (e) {
                            native.execCommand('title:mousedown', JSON.stringify({x: e.originalEvent.screenX, y: e.originalEvent.screenY}))
                        },
                        'mousemove': function (e) {
                            native.execCommand('title:mousemove', JSON.stringify({x: e.originalEvent.screenX, y: e.originalEvent.screenY}))
                        },
                        'mouseup': function (e) {
                            native.execCommand('title:mouseup', JSON.stringify({x: e.originalEvent.screenX, y: e.originalEvent.screenY}))
                        }
                    });
                }

                if (!!header.btnSave) {
                    titlebuttons['save'] = {btn: header.btnSave};

                    var iconname = /\s?([^\s]+)$/.exec(titlebuttons.save.btn.$icon.attr('class'));
                    !!iconname && iconname.length && (titlebuttons.save.icon = btnsave_icons[iconname]);
                }

                if (!!header.btnPrint)
                    titlebuttons['print'] = {btn: header.btnPrint};

                if (!!header.btnPrintQuick) {
                    titlebuttons['quickprint'] = {
                        btn: header.btnPrintQuick,
                        visible: header.btnPrintQuick.isVisible(),
                    };
                }

                if (!!header.btnUndo)
                    titlebuttons['undo'] = {btn: header.btnUndo};

                if (!!header.btnRedo)
                    titlebuttons['redo'] = {btn: header.btnRedo};

                if (!!header.btnStartOver) {
                    titlebuttons['startover'] = {btn: header.btnStartOver};
                }

                if (!!header.btnQuickAccess)
                    titlebuttons['quickaccess'] = {btn: header.btnQuickAccess};

                for (var i in titlebuttons) {
                    titlebuttons[i].btn.options.signals = ['disabled'];
                    titlebuttons[i].btn.on('disabled', _onTitleButtonDisabled.bind(this, i));
                }

                if (!!titlebuttons.save) {
                    titlebuttons.save.btn.options.signals.push('icon:changed');
                    titlebuttons.save.btn.on('icon:changed', _onSaveIconChanged.bind(this));
                }
            }

            if ( !!config.callback_editorconfig ) {
                config.callback_editorconfig();
                delete config.callback_editorconfig;
            }

            if ( native.features.singlewindow !== undefined ) {
                _applySingleWindow(native.features.singlewindow);
            }
        }

        const _parseRecents = function (rawarray) {
            let _files_arr = [];

            const _is_win = /Win/.test(navigator.platform);
            const _re_name = !_is_win ? /([^/]+\.[a-zA-Z0-9]{1,})$/ : /([^\\/]+\.[a-zA-Z0-9]{1,})$/;
            for ( let i in rawarray ) {
                const _f_ = rawarray[i];
                if ( utils.matchFileFormat( _f_.type ) ) {
                    if (_re_name.test(_f_.path)) {
                        _f_.path = $('<div>').html(_f_.path).text();
                        const name = _re_name.exec(_f_.path)[1],
                            dir = _f_.path.slice(0, _f_.path.length - name.length - 1);

                        _files_arr.push({
                            fileid: _f_.id,
                            type: _f_.type,
                            format: utils.parseFileFormat(_f_.type),
                            title: name,
                            url: _f_.path,
                            folder: dir,
                        });
                    }
                }
            }

            return _files_arr;
        }

        const _onOpenRecent = function (menu, url, record) {
            console.log('open recent');
        }

        const _onChangeQuickAccess = function (props) {
            native.execCommand("quickaccess:changed", JSON.stringify(props));
        }

        const _extend_menu_file = function (args) {
            console.log('extend menu file')

            // if ( native.features.opentemplate )
            {
                const filemenu = webapp.getController('LeftMenu').leftMenu.getMenu('file');
                const cancreatenew = webapp.getController('Main').appOptions.canCreateNew;
                if ( filemenu.miNew.visible && !!cancreatenew ) {
                    const miNewFromTemplate = new Common.UI.MenuItem({
                        el: $('<li id="fm-btn-create-fromtpl" class="fm-btn"></li>'),
                        action: 'create:fromtemplate',
                        caption: _tr('itemCreateFromTemplate', 'Create from template'),
                        canFocused: false,
                        dataHint: 1,
                        dataHintDirection: 'left-top',
                        dataHintOffset: [2, 14],
                    });

                    miNewFromTemplate.$el.insertAfter(filemenu.miNew.$el);
                    filemenu.items.push(miNewFromTemplate);
                }
            }
        }

        const _tr = function (id, defvalue) {
            return Common.Locale.get(id, {name:"Common.Controllers.Desktop", default: defvalue});
        }

        // Automatic saving of the file itself (not only the recovery copy): n minutes after the first unsaved change
        // the file is saved where it is, as with Ctrl+S. One setting for all editors. Only formats that are saved without
        // a question (no Save As dialog, no format warning); not for new files without a place, read-only files, or while
        // a dialog is open, the user is typing or a spreadsheet cell is being edited.
        const autosaveFile = {
            key: 'app-settings-autosave-file-minutes',
            formats: ['docx', 'docm', 'dotx', 'dotm', 'xlsx', 'xlsm', 'xltx', 'xltm', 'pptx', 'pptm', 'potx', 'potm', 'ppsx', 'ppsm', 'pdf'],
            intervals: [1, 2, 5, 10, 15, 30],
            modifiedSince: 0,
            lastTry: 0,
            lastInput: 0,
            timer: null
        };

        const _autosaveFileMinutes = function () {
            var value = parseInt(Common.localStorage.getItem(autosaveFile.key));
            return isNaN(value) || value < 0 ? 0 : value;
        };

        const _autosaveFileCanSave = function () {
            var main = webapp.getController('Main'),
                options = (main && main.appOptions) || {};
            if ( !native || !options.isOffline || !(options.isEdit || options.isRestrictedEdit) || features.readonly ) return false;
            if ( !native.LocalFileGetSaved || !native.LocalFileGetSaved() ) return false;
            var path = native.LocalFileGetSourcePath ? native.LocalFileGetSourcePath() : '',
                ext = /\.([^.\\\/]+)$/.exec(path || '');
            return !!ext && autosaveFile.formats.indexOf(ext[1].toLowerCase()) > -1;
        };

        const _autosaveFileIsModified = function (api) {
            return api.isDocumentModified ? api.isDocumentModified() : api.asc_isDocumentModified();
        };

        const _autosaveFileTick = function () {
            var minutes = _autosaveFileMinutes(),
                now = Date.now(),
                main = webapp.getController('Main'),
                api = main && main.api;
            if ( !minutes || !api || !autosaveFile.modifiedSince ) return;
            if ( now - autosaveFile.modifiedSince < minutes * 60000 || now - autosaveFile.lastTry < minutes * 60000 ) return;
            if ( now - autosaveFile.lastInput < 3000 || $('.asc-window.modal:visible').length ) return;
            if ( !_autosaveFileIsModified(api) ) {
                autosaveFile.modifiedSince = 0;
                return;
            }
            // The spreadsheet editor's asc_Save closes the cell editor first, which would commit a cell (or a formula)
            // the user is still writing, or show the formula error dialog. Wait until the cell is left.
            if ( !_autosaveFileCanSave() || (api.asc_getCellEditMode && api.asc_getCellEditMode()) ) return;
            autosaveFile.lastTry = now;
            api.asc_Save();
        };

        const _autosaveFileStart = function () {
            var main = webapp.getController('Main'),
                api = main && main.api;
            if ( !api || autosaveFile.timer || !main.appOptions || !main.appOptions.isOffline ) return;
            api.asc_registerCallback('asc_onDocumentModifiedChanged', function () {
                if ( !_autosaveFileIsModified(api) )
                    autosaveFile.modifiedSince = 0;
                else if ( !autosaveFile.modifiedSince )
                    autosaveFile.modifiedSince = Date.now();
            });
            var onInput = function () { autosaveFile.lastInput = Date.now(); };
            document.addEventListener('keydown', onInput, true);
            document.addEventListener('mousedown', onInput, true);
            _autosaveFileIsModified(api) && (autosaveFile.modifiedSince = Date.now());
            autosaveFile.timer = setInterval(_autosaveFileTick, 10000);
        };

        return {
            init: function (opts) {
                _.extend(config, opts);

                if ( config.isDesktopApp ) {
                    let is_win_xp = nativevars && nativevars.os === 'winxp';

                    Common.UI.Themes.setAvailable(!is_win_xp);
                    Common.NotificationCenter.on({
                        'app:ready': _onAppReady,
                        'document:ready': _onDocumentReady.bind(this),
                        'app:face': _onHidePreloader.bind(this),
                        'modal:show': _onModalDialog.bind(this, 'open'),
                        'modal:close': _onModalDialog.bind(this, 'close'),
                        'modal:hide': _onModalDialog.bind(this, 'hide'),
                        'uitheme:changed' : function (name, caller) {
                            if ( caller != 'native' ) {
                                if (window.uitheme.is_theme_system()) {
                                    native.execCommand("uitheme:changed", JSON.stringify({name: 'theme-system'}));
                                } else {
                                    var theme = Common.UI.Themes.get(name);
                                    if (theme)
                                        native.execCommand("uitheme:changed", JSON.stringify({
                                            name: name,
                                            type: theme.type
                                        }));
                                }
                            }
                        },
                        'hints:show': _onHintsShow.bind(this),
                        'quickaccess:changed': _onChangeQuickAccess.bind(this),
                    });

                    webapp.addListeners({
                        'FileMenu': {
                            'item:click': function (menu, action, isopts) {
                                if ( action == 'file:exit' ) {
                                    native.execCommand('editor:event', JSON.stringify({action: 'file:close'}));
                                    menu.hide();
                                } else
                                if ( action == 'file:open' ) {
                                    native.execCommand('editor:event', JSON.stringify({action: 'file:open'}));
                                    menu.hide();
                                } else
                                if ( action == 'create:fromtemplate' ) {
                                    native.execCommand('create:new', 'template:' + (!!window.SSE ? 'cell' : !!window.PE ? 'slide' : !!window.VE ? 'visio' : !!window.PDFE ? 'form' :
                                                            window.PDFE || config.isPDFForm ? 'form' : 'word'));
                                    menu.hide();
                                }
                            },
                            'settings:apply': _onApplySettings.bind(this),
                            'recent:open': _onOpenRecent.bind(this),
                            'render:after': _extend_menu_file,
                        },
                    }, {id: 'desktop'});

                    $(document).on('keydown', _onKeyDown.bind(this));

                    if ( features.uitype == 'fillform' ) {
                        config.isFillFormApp = true;
                        $('#header-logo, .brand-logo').hide();
                    }

                    _checkHelpAvailable.call(this);
                }
            },
            process: function (opts) {
                if ( config.isDesktopApp && !!native ) {
                    if ( opts == 'goback' ) {
                        native.execCommand('go:folder',
                            config.isOffline ? 'offline' : config.customization.goback.url);
                        return true;
                    } else
                    if ( opts == 'preloader:hide' ) {
                        native.execCommand('editor:onready', '');
                        return true;
                    } else
                    if ( opts == 'create:new' ) {
                        if (config.createUrl == 'desktop://create.new') {
                            native.execCommand("create:new", !!window.SSE ? 'cell' : !!window.PE ? 'slide' :!!window.VE ? 'visio' :
                                                    window.PDFE || config.isPDFForm ? 'form' : 'word');
                            return true;
                        }
                    }
                }

                return false;
            },
            requestClose: function () {
                if ( config.isDesktopApp && !!native ) {
                    native.execCommand('editor:event', JSON.stringify({action:'file:close', url: config.customization.goback.url}));
                }
            },
            removeRecent: function () {
                if ( config.isDesktopApp && !!native ) {
                    native.execCommand('recent:forget');
                }
            },
            isActive: function () {
                return !!native;
            },
            isOffline: function () {
                if ( config.isFillFormApp )
                    return webapp.getController('ApplicationController').appOptions.isOffline;
                return webapp.getController('Main').appOptions.isOffline;
            },
            // the settings row "Save the file automatically every ... minutes", shared by the advanced settings of all editors
            renderAutoSaveFile: function (panel, $markup) {
                if ( !config.isDesktopApp ) return;
                var $row = $markup.find('#fms-chb-autosave').closest('tr');
                if ( !$row.length ) return;
                var $new = $('<tr class="autosave-file"><td colspan="2"><div style="display: flex; align-items: center;">' +
                                '<span id="fms-chb-autosave-file"></span><div id="fms-cmb-autosave-file" style="width: 60px; margin: 0 6px;"></div>' +
                                '<label>' + Common.Utils.String.htmlEncode(_tr('txtAutoSaveFileMinutes', 'minutes')) + '</label></div></td></tr>');
                $new.insertAfter($row);
                panel.chAutoSaveFile = new Common.UI.CheckBox({
                    el: $new.find('#fms-chb-autosave-file'),
                    labelText: _tr('txtAutoSaveFile', 'Save the file automatically every'),
                    dataHint: '2',
                    dataHintDirection: 'left',
                    dataHintOffset: 'small'
                }).on('change', function (field) {
                    panel.cmbAutoSaveFile.setDisabled(field.getValue() !== 'checked');
                });
                $new.find('#fms-chb-autosave-file').attr('title', _tr('tipAutoSaveFile',
                    'Saves the file where it is, as with Ctrl+S. Only for Office files (docx, xlsx, pptx) and PDF; a new file has to be saved once first.'));
                panel.cmbAutoSaveFile = new Common.UI.ComboBox({
                    el: $new.find('#fms-cmb-autosave-file'),
                    style: 'width: 60px;',
                    editable: false,
                    menuStyle: 'min-width: 60px;',
                    data: autosaveFile.intervals.map(function (n) { return {value: n, displayValue: '' + n}; }),
                    dataHint: '2',
                    dataHintDirection: 'bottom',
                    dataHintOffset: 'big'
                });
            },
            updateAutoSaveFile: function (panel) {
                if ( !panel.chAutoSaveFile ) return;
                var minutes = _autosaveFileMinutes();
                var main = webapp.getController('Main'),
                    options = (main && main.appOptions) || {};
                panel.chAutoSaveFile.$el.closest('tr')[options.isOffline ? 'show' : 'hide']();
                panel.chAutoSaveFile.setValue(minutes > 0, true);
                panel.cmbAutoSaveFile.setValue(minutes > 0 ? minutes : 5);
                panel.cmbAutoSaveFile.setDisabled(!(minutes > 0));
            },
            applyAutoSaveFile: function (panel) {
                if ( !panel.chAutoSaveFile ) return;
                Common.localStorage.setItem(autosaveFile.key, panel.chAutoSaveFile.isChecked() ? panel.cmbAutoSaveFile.getValue() : 0);
                autosaveFile.lastTry = 0;
            },
            isFeatureAvailable: function (feature) {
                return !!native && !!native[feature];
            },
            isWinXp: function () {
                return nativevars && nativevars.os === 'winxp';
            },
            call: function (name) {
                if ( native[name] ) {
                    let args = [].slice.call(arguments, 1);
                    // return native[name](...args);
                    return native[name].apply(this, args);
                }
            },
            helpUrl: function () {
                if ( helpUrl )
                    return helpUrl;

                if ( !!nativevars && nativevars.helpUrl ) {
                    var webapp = window.SSE ? 'spreadsheeteditor' :
                                    window.PE ? 'presentationeditor' :
                                        window.PDFE ? 'pdfeditor' :
                                            window.VE ? 'visioeditor' : 'documenteditor';
                    return nativevars.helpUrl + '/' + webapp + '/main/resources/help';
                }

                return undefined;
            },
            isHelpAvailable: function () {
                return !!helpUrl;
            },
            getDefaultPrinterName: function () {
                return nativevars ? nativevars.defaultPrinterName : '';
            },
            systemThemeType: function () {
                return nativevars.theme && !!nativevars.theme.system ? nativevars.theme.system :
                            window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
            },
            systemThemeSupported: function () {
                return nativevars.theme && nativevars.theme.system !== 'disabled';
            },

            localThemes: function () {
                return nativevars ? nativevars.localthemes : undefined;
            },
            recentFiles: function () {
                return recents;
            },
            openRecent: function (model) {
                if ( this.isActive() ) {
                    const params = {
                        name: Common.Utils.String.htmlDecode(model.get('title')),
                        path: Common.Utils.String.htmlDecode(model.get('url')),
                    };
                    if ( model.get('fileid') != undefined && model.get('fileid') != null ) {
                        params.id = model.get('fileid');
                        params.type = model.type;
                    } else {
                        params.id = -1;
                    }

                    native.execCommand("open:recent", JSON.stringify(params));
                    return true;
                }

                return false;
            },
            uiRtlSupported: function () {
                return nativevars && nativevars.rtl != undefined;
            },
            systemLangs: function () {
                return nativevars && nativevars.keyboard ? nativevars.keyboard.langs : undefined;
            },
        };
    };

    !Common.Controllers && (Common.Controllers = {});
    Common.Controllers.Desktop = new Desktop();

    const FILE_DOCUMENT = 0x0040,
        FILE_PRESENTATION = 0x0080,
        FILE_SPREADSHEET = 0x0100,
        FILE_CROSSPLATFORM = 0x0200,
        FILE_DRAW = 0x4000;

    const utils = {};
    utils.defines = {}
    utils.defines.FileFormat = {
        FILE_UNKNOWN:       0x0000,

        FILE_DOCUMENT:      FILE_DOCUMENT,
        FILE_DOCUMENT_DOCX: FILE_DOCUMENT + 0x0001,
        FILE_DOCUMENT_DOC:  FILE_DOCUMENT + 0x0002,
        FILE_DOCUMENT_ODT:  FILE_DOCUMENT + 0x0003,
        FILE_DOCUMENT_RTF:  FILE_DOCUMENT + 0x0004,
        FILE_DOCUMENT_TXT:  FILE_DOCUMENT + 0x0005,
        FILE_DOCUMENT_HTML: FILE_DOCUMENT + 0x0006,
        FILE_DOCUMENT_MHT:  FILE_DOCUMENT + 0x0007,
        FILE_DOCUMENT_EPUB: FILE_DOCUMENT + 0x0008,
        FILE_DOCUMENT_FB2:  FILE_DOCUMENT + 0x0009,
        FILE_DOCUMENT_MOBI: FILE_DOCUMENT + 0x000a,
        FILE_DOCUMENT_DOCM: FILE_DOCUMENT + 0x000b,
        FILE_DOCUMENT_DOTX: FILE_DOCUMENT + 0x000c,
        FILE_DOCUMENT_DOTM: FILE_DOCUMENT + 0x000d,
        FILE_DOCUMENT_ODT_FLAT: FILE_DOCUMENT + 0x000e,
        FILE_DOCUMENT_OTT:  FILE_DOCUMENT + 0x000f,
        FILE_DOCUMENT_DOC_FLAT: FILE_DOCUMENT + 0x0010,
        FILE_DOCUMENT_OFORM: FILE_DOCUMENT + 0x0015,
        FILE_DOCUMENT_DOCXF: FILE_DOCUMENT + 0x0016,
        FILE_DOCUMENT_OFORM_PDF: FILE_DOCUMENT + 0x0017,
        FILE_DOCUMENT_PAGES:    FILE_DOCUMENT + 0x0018,
        FILE_DOCUMENT_HWP:      FILE_DOCUMENT + 0x0019,
        FILE_DOCUMENT_HWPX:     FILE_DOCUMENT + 0x0020,
        FILE_DOCUMENT_XML: FILE_DOCUMENT + 0x0030,

        FILE_PRESENTATION:      FILE_PRESENTATION,
        FILE_PRESENTATION_PPTX: FILE_PRESENTATION + 0x0001,
        FILE_PRESENTATION_PPT:  FILE_PRESENTATION + 0x0002,
        FILE_PRESENTATION_ODP:  FILE_PRESENTATION + 0x0003,
        FILE_PRESENTATION_PPSX: FILE_PRESENTATION + 0x0004,
        FILE_PRESENTATION_PPTM: FILE_PRESENTATION + 0x0005,
        FILE_PRESENTATION_PPSM: FILE_PRESENTATION + 0x0006,
        FILE_PRESENTATION_POTX: FILE_PRESENTATION + 0x0007,
        FILE_PRESENTATION_POTM: FILE_PRESENTATION + 0x0008,
        FILE_PRESENTATION_ODP_FLAT: FILE_PRESENTATION + 0x0009,
        FILE_PRESENTATION_OTP:  FILE_PRESENTATION + 0x000a,
        FILE_PRESENTATION_ODG:  FILE_PRESENTATION + 0x000c,
        FILE_PRESENTATION_KEY:  FILE_PRESENTATION + 0x000d,

        FILE_SPREADSHEET:       FILE_SPREADSHEET,
        FILE_SPREADSHEET_XLSX:  FILE_SPREADSHEET + 0x0001,
        FILE_SPREADSHEET_XLS:   FILE_SPREADSHEET + 0x0002,
        FILE_SPREADSHEET_ODS:   FILE_SPREADSHEET + 0x0003,
        FILE_SPREADSHEET_CSV:   FILE_SPREADSHEET + 0x0004,
        FILE_SPREADSHEET_XLSM:  FILE_SPREADSHEET + 0x0005,
        FILE_SPREADSHEET_XLTX:  FILE_SPREADSHEET + 0x0006,
        FILE_SPREADSHEET_XLTM:  FILE_SPREADSHEET + 0x0007,
        FILE_SPREADSHEET_XLSB:  FILE_SPREADSHEET + 0x0008,
        FILE_SPREADSHEET_ODS_FLAT: FILE_SPREADSHEET + 0x0009,
        FILE_SPREADSHEET_OTS:   FILE_SPREADSHEET + 0x000a,
        FILE_SPREADSHEET_NUMBERS: FILE_SPREADSHEET + 0x000d,

        FILE_CROSSPLATFORM:     FILE_CROSSPLATFORM,
        FILE_CROSSPLATFORM_PDF: FILE_CROSSPLATFORM + 0x0001,
        FILE_CROSSPLATFORM_SWF: FILE_CROSSPLATFORM + 0x0002,
        FILE_CROSSPLATFORM_DJVU: FILE_CROSSPLATFORM + 0x0003,
        FILE_CROSSPLATFORM_XPS: FILE_CROSSPLATFORM + 0x0004,
        FILE_CROSSPLATFORM_PDFA: FILE_CROSSPLATFORM + 0x0009,

        FILE_DRAW:              FILE_DRAW,
        FILE_DRAW_VSDX:         FILE_DRAW + 0x0001,
        FILE_DRAW_VSSX:         FILE_DRAW + 0x0002,
        FILE_DRAW_VSTX:         FILE_DRAW + 0x0003,
        FILE_DRAW_VSDM:         FILE_DRAW + 0x0004,
        FILE_DRAW_VSSM:         FILE_DRAW + 0x0005,
        FILE_DRAW_VSTM:         FILE_DRAW + 0x0006,
    };

    utils.parseFileFormat = function(format) {
        switch (format) {
            case utils.defines.FileFormat.FILE_DOCUMENT_DOC:        return 'doc';
            case utils.defines.FileFormat.FILE_DOCUMENT_DOCX:       return 'docx';
            case utils.defines.FileFormat.FILE_DOCUMENT_ODT:        return 'odt';
            case utils.defines.FileFormat.FILE_DOCUMENT_RTF:        return 'rtf';
            case utils.defines.FileFormat.FILE_DOCUMENT_TXT:        return 'txt';
            case utils.defines.FileFormat.FILE_DOCUMENT_HTML:       return 'html';
            case utils.defines.FileFormat.FILE_DOCUMENT_MHT:        return 'mht';
            case utils.defines.FileFormat.FILE_DOCUMENT_EPUB:       return 'epub';
            case utils.defines.FileFormat.FILE_DOCUMENT_FB2:        return 'fb2';
            case utils.defines.FileFormat.FILE_DOCUMENT_DOCM:       return 'docm';
            case utils.defines.FileFormat.FILE_DOCUMENT_DOTX:       return 'dotx';
            case utils.defines.FileFormat.FILE_DOCUMENT_OTT:        return 'ott';
            case utils.defines.FileFormat.FILE_DOCUMENT_OFORM:      return 'oform';
            case utils.defines.FileFormat.FILE_DOCUMENT_OFORM_PDF:  return 'pdf';
            case utils.defines.FileFormat.FILE_DOCUMENT_DOCXF:      return 'docxf';
            case utils.defines.FileFormat.FILE_DOCUMENT_ODT_FLAT:   return 'fodt';
            case utils.defines.FileFormat.FILE_DOCUMENT_DOTM:       return 'dotm';
            case utils.defines.FileFormat.FILE_DOCUMENT_XML:       return 'xml';
            case utils.defines.FileFormat.FILE_DOCUMENT_PAGES:      return 'pages';
            case utils.defines.FileFormat.FILE_DOCUMENT_HWP:        return 'hwpx';
            case utils.defines.FileFormat.FILE_DOCUMENT_HWPX:       return 'hwp';

            case utils.defines.FileFormat.FILE_SPREADSHEET_XLS:     return 'xls';
            case utils.defines.FileFormat.FILE_SPREADSHEET_XLTX:    return 'xltx';
            case utils.defines.FileFormat.FILE_SPREADSHEET_XLSX:    return 'xlsx';
            case utils.defines.FileFormat.FILE_SPREADSHEET_XLSB:    return 'xlsb';
            case utils.defines.FileFormat.FILE_SPREADSHEET_ODS:     return 'ods';
            case utils.defines.FileFormat.FILE_SPREADSHEET_CSV:     return 'csv';
            case utils.defines.FileFormat.FILE_SPREADSHEET_OTS:     return 'ots';
            case utils.defines.FileFormat.FILE_SPREADSHEET_XLTM:    return 'xltm';
            case utils.defines.FileFormat.FILE_SPREADSHEET_XLSM:    return 'xlsm';
            case utils.defines.FileFormat.FILE_SPREADSHEET_ODS_FLAT:return 'fods';
            case utils.defines.FileFormat.FILE_SPREADSHEET_NUMBERS: return 'numbers';

            case utils.defines.FileFormat.FILE_PRESENTATION_PPT:    return 'ppt';
            case utils.defines.FileFormat.FILE_PRESENTATION_POTX:   return 'potx';
            case utils.defines.FileFormat.FILE_PRESENTATION_PPTX:   return 'pptx';
            case utils.defines.FileFormat.FILE_PRESENTATION_ODP:    return 'odp';
            case utils.defines.FileFormat.FILE_PRESENTATION_PPSX:   return 'ppsx';
            case utils.defines.FileFormat.FILE_PRESENTATION_OTP:    return 'otp';
            case utils.defines.FileFormat.FILE_PRESENTATION_PPTM:   return 'pptm';
            case utils.defines.FileFormat.FILE_PRESENTATION_PPSM:   return 'ppsm';
            case utils.defines.FileFormat.FILE_PRESENTATION_POTM:   return 'potm';
            case utils.defines.FileFormat.FILE_PRESENTATION_ODP_FLAT: return 'fodp';
            case utils.defines.FileFormat.FILE_PRESENTATION_ODG:    return 'odg';
            case utils.defines.FileFormat.FILE_PRESENTATION_KEY:    return 'key';

            case utils.defines.FileFormat.FILE_CROSSPLATFORM_PDFA:
            case utils.defines.FileFormat.FILE_CROSSPLATFORM_PDF:   return 'pdf';
            case utils.defines.FileFormat.FILE_CROSSPLATFORM_DJVU:  return 'djvu';
            case utils.defines.FileFormat.FILE_CROSSPLATFORM_XPS:   return 'xps';

            case utils.defines.FileFormat.FILE_DRAW_VSTX:
            case utils.defines.FileFormat.FILE_DRAW_VSSX:
            case utils.defines.FileFormat.FILE_DRAW_VSDM:
            case utils.defines.FileFormat.FILE_DRAW_VSSM:
            case utils.defines.FileFormat.FILE_DRAW_VSTM:
            case utils.defines.FileFormat.FILE_DRAW_VSDX:           return 'vsdx';
        }

        return '';
    };

    utils.matchFileFormat = function (t) {
        if ( window.PE ) {
            return t > utils.defines.FileFormat.FILE_PRESENTATION &&
                !(t > utils.defines.FileFormat.FILE_SPREADSHEET );
        } else
        if ( window.DE ) {
            return (t > utils.defines.FileFormat.FILE_DOCUMENT &&
                    !(t > utils.defines.FileFormat.FILE_PRESENTATION)) ||
                    t == utils.defines.FileFormat.FILE_CROSSPLATFORM_PDF ||
                    t == utils.defines.FileFormat.FILE_CROSSPLATFORM_PDFA ||
                    t == utils.defines.FileFormat.FILE_CROSSPLATFORM_DJVU;
        } else
        if ( window.SSE ) {
            return (t > utils.defines.FileFormat.FILE_SPREADSHEET &&
                    !(t > utils.defines.FileFormat.FILE_CROSSPLATFORM)) ||
                t == utils.defines.FileFormat.FILE_CROSSPLATFORM_XPS;
        } else
        if ( window.PDFE ) {
            return t == utils.defines.FileFormat.FILE_CROSSPLATFORM_PDFA ||
                    t == utils.defines.FileFormat.FILE_CROSSPLATFORM_PDF ||
                    t == utils.defines.FileFormat.FILE_CROSSPLATFORM_DJVU ||
                    t ==  utils.defines.FileFormat.FILE_CROSSPLATFORM_XPS;
        } else
        if ( window.VE ) {
            return t == utils.defines.FileFormat.FILE_DRAW_VSDX ||
                    t == utils.defines.FileFormat.FILE_DRAW_VSDM ||
                    t == utils.defines.FileFormat.FILE_DRAW_VSTX ||
                    t == utils.defines.FileFormat.FILE_DRAW_VSTM ||
                    t == utils.defines.FileFormat.FILE_DRAW_VSSX ||
                    t ==  utils.defines.FileFormat.FILE_DRAW_VSSM;
        }

        return false;
    }
});
