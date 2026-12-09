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

if (window.Common === undefined) {
    window.Common = {};
}

    /**
     * Reports user input in this frame through send(). The host page cannot see input inside a
     * cross-origin frame, so without this an idle logout on the host (e.g. Nextcloud's auto_logout)
     * fires while the user is working in the editor. Sends on the first input, then at most once
     * per interval while input continues.
     *
     * @param {function()} send
     * @param {function(): number} now clock in milliseconds
     * @param {number} interval minimum milliseconds between two sends
     */
    Common.UserActivity = function(send, now, interval) {
        // Same inputs as Nextcloud core's idle tracking; pointerdown also covers touch and pen
        var events = ['pointerdown', 'keydown', 'beforeinput', 'wheel', 'mousemove'],
            lastSent = null,
            lastX = null,
            lastY = null;

        var mark = function() {
            var t = now();
            if (lastSent !== null && t - lastSent < interval) return;
            lastSent = t;
            send();
        };

        var onInput = function(e) {
            // Script-generated events are not the user
            if (e.isTrusted === false) return;
            // Browsers fire mousemove under a still pointer when content moves beneath it,
            // e.g. while a co-author edits; that is not the user either
            if (e.type === 'mousemove') {
                if (e.screenX === lastX && e.screenY === lastY) return;
                lastX = e.screenX;
                lastY = e.screenY;
            }
            mark();
        };

        return {
            mark: mark,

            // Call once per window: the editor's own, and any window it opens such as the presenter view
            listen: function(target) {
                for (var i = 0; i < events.length; i++) {
                    target.addEventListener(events[i], onInput, {capture: true, passive: true});
                }
            }
        };
    };

    Common.Gateway = new(function() {
        var me = this,
            $me = $(me),
            userActivity = null;

        var commandMap = {
            'init': function(data) {
                if (data && data.config && data.config.canReportUserActivity) {
                    _startUserActivity();
                }
                $me.trigger('init', data);
            },

            'openDocument': function(data) {
                $me.trigger('opendocument', data);
            },

            'openDocumentFromBinary': function(data) {
                $me.trigger('opendocumentfrombinary', data);
            },

            'openDocumentSource': function(data) {
                $me.trigger('opendocumentsource', data);
            },

            'sessionMessage': function(data) {
                $me.trigger('sessionmessage', [data]);
            },

            'addSessionMedia': function(data) {
                $me.trigger('addsessionmedia', [data]);
            },

            'showMessage': function(data) {
                $me.trigger('showmessage', data);
            },

            'applyEditRights': function(data) {
                $me.trigger('applyeditrights', data);
            },

            'processRightsChange': function(data) {
                $me.trigger('processrightschange', data);
            },

            'refreshHistory': function(data) {
                $me.trigger('refreshhistory', data);
            },

            'setHistoryData': function(data) {
                $me.trigger('sethistorydata', data);
            },

            'setEmailAddresses': function(data) {
                $me.trigger('setemailaddresses', data);
            },

            'setActionLink': function (data) {
                $me.trigger('setactionlink', data.url);
            },

            'processMailMerge': function(data) {
                $me.trigger('processmailmerge', data);
            },

            'downloadAs': function(data) {
                $me.trigger('downloadas', data);
            },

            'processMouse': function(data) {
                $me.trigger('processmouse', data);
            },

            'internalCommand': function(data) {
                $me.trigger('internalcommand', data);
            },

            'resetFocus': function(data) {
                $me.trigger('resetfocus', data);
            },

            'setUsers': function(data) {
                $me.trigger('setusers', data);
            },

            'showSharingSettings': function(data) {
                $me.trigger('showsharingsettings', data);
            },

            'setSharingSettings': function(data) {
                $me.trigger('setsharingsettings', data);
            },

            'insertImage': function(data) {
                $me.trigger('insertimage', data);
            },

            'insertLink': function(data) {
                $me.trigger('insertlink', data);
            },

            'insertPlainText': function(data) {
                $me.trigger('insertplaintext', data);
            },

            'setAssistantAvailable': function(data) {
                $me.trigger('setassistantavailable', data);
            },

            'setSmartPickerAvailable': function(data) {
                $me.trigger('setsmartpickeravailable', data);
            },

            'setSmartPickerProviders': function(data) {
                $me.trigger('setsmartpickerproviders', data);
            },

            'insertAssistantResult': function(data) {
                $me.trigger('insertassistantresult', data);
            },

            'setSmartPickerCancel': function() {
                $me.trigger('setsmartpickercancel');
            },

            'setMailMergeRecipients': function(data) {
                $me.trigger('setmailmergerecipients', data);
            },

            'setRevisedFile': function(data) {
                $me.trigger('setrevisedfile', data);
            },

            'setFavorite': function(data) {
                $me.trigger('setfavorite', data);
            },

            'requestClose': function(data) {
                $me.trigger('requestclose', data);
            },

            'blurFocus': function(data) {
                $me.trigger('blurfocus', data);
            },

            'grabFocus': function(data) {
                $me.trigger('grabfocus', data);
            },

            'setReferenceData': function(data) {
                $me.trigger('setreferencedata', data);
            },

            'refreshFile': function(data) {
                $me.trigger('refreshfile', data);
            },

            'setRequestedDocument': function(data) {
                $me.trigger('setrequesteddocument', data);
            },

            'setRequestedSpreadsheet': function(data) {
                $me.trigger('setrequestedspreadsheet', data);
            },

            'setReferenceSource': function(data) {
                $me.trigger('setreferencesource', data);
            },

            'startFilling': function(data) {
                $me.trigger('startfilling', data);
            },

            'requestRoles': function(data) {
                $me.trigger('requestroles', data);
            }
        };

        // commands posted as objects: they carry transferables, Blobs or binary co-editing changes
        var RAW_COMMANDS = {
            'openDocumentFromBinary': true,
            'openDocumentSource': true,
            'sessionMessage': true,
            'addSessionMedia': true
        };

        var _postMessage = function(msg, buffer, raw) {
            // TODO: specify explicit origin
            if (window.parent && window.JSON) {
                msg.frameEditorId = window.frameEditorId;
                if (buffer)
                    window.parent.postMessage(msg, "*", [buffer]);
                else if (raw)
                    window.parent.postMessage(msg, "*");
                else
                    window.parent.postMessage(window.JSON.stringify(msg), "*");
            }
        };

        var _onMessage = function(msg) {
            // TODO: check message origin
            if (msg.origin !== window.parentOrigin && msg.origin !== window.location.origin && !(msg.origin==="null" && (window.parentOrigin==="file://" || window.location.origin==="file://"))) return;

            var data = msg.data;
            if (data && typeof data === 'object' && RAW_COMMANDS[data.command]) {
                handler = commandMap[data.command];
                if (handler) {
                    handler.call(this, data.data);
                }
                return;
            }

            if (Object.prototype.toString.apply(data) !== '[object String]' || !window.JSON) {
                return;
            }

            var cmd, handler;

            try {
                cmd = window.JSON.parse(data)
            } catch(e) {
                cmd = '';
            }

            if (cmd) {
                handler = commandMap[cmd.command];
                if (handler) {
                    handler.call(this, cmd.data);
                }
            }
        };

        var _startUserActivity = function() {
            if (userActivity) return;
            userActivity = Common.UserActivity(function() {
                _postMessage({ event: 'onUserActivity' });
            }, Date.now, 10000);
            userActivity.listen(window);
        };

        var fn = function(e) { _onMessage(e); };

        if (window.attachEvent) {
            window.attachEvent('onmessage', fn);
        } else {
            window.addEventListener('message', fn, false);
        }

        return {

            appReady: function() {
                _postMessage({ event: 'onAppReady' });
            },

            requestEditRights: function() {
                _postMessage({ event: 'onRequestEditRights' });
            },

            requestHistory: function() {
                _postMessage({ event: 'onRequestHistory' });
            },

            requestHistoryData: function(revision) {
                _postMessage({
                    event: 'onRequestHistoryData',
                    data: revision
                });
            },

            requestRestore: function(version, url, fileType) {
                _postMessage({
                    event: 'onRequestRestore',
                    data: {
                        version: version,
                        url: url,
                        fileType: fileType
                    }
                });
            },

            requestEmailAddresses: function() {
                _postMessage({ event: 'onRequestEmailAddresses' });
            },

            requestStartMailMerge: function() {
                _postMessage({event: 'onRequestStartMailMerge'});
            },

            requestHistoryClose: function(revision) {
                _postMessage({event: 'onRequestHistoryClose'});
            },

            reportError: function(code, description) {
                _postMessage({
                    event: 'onError',
                    data: {
                        errorCode: code,
                        errorDescription: description
                    }
                });
            },

            reportWarning: function(code, description) {
                _postMessage({
                    event: 'onWarning',
                    data: {
                        warningCode: code,
                        warningDescription: description
                    }
                });
            },

            sendInfo: function(info) {
                _postMessage({
                    event: 'onInfo',
                    data: info
                });
            },

            setDocumentModified: function(modified) {
                _postMessage({
                    event: 'onDocumentStateChange',
                    data: modified
                });
            },

            internalMessage: function(type, data) {
                _postMessage({
                    event: 'onInternalMessage',
                    data: {
                        type: type,
                        data: data
                    }
                });
            },

            updateVersion: function() {
                _postMessage({ event: 'onOutdatedVersion' });
            },

            downloadAs: function(url, fileType) {
                _postMessage({
                    event: 'onDownloadAs',
                    data: {
                        url: url,
                        fileType: fileType
                    }
                });
            },

            downloadAsBlob: function(blob, fileType) {
                // local session: the file only exists in this frame, hand the Blob itself over
                _postMessage({
                    event: 'onDownloadAs',
                    data: {
                        blob: blob,
                        fileType: fileType
                    }
                }, null, true);
            },

            localSessionSave: function(blob, fileType) {
                _postMessage({
                    event: 'onLocalSessionSave',
                    data: {
                        blob: blob,
                        fileType: fileType
                    }
                }, null, true);
            },

            localSessionMedia: function(name, blob) {
                _postMessage({
                    event: 'onLocalSessionMedia',
                    data: {
                        name: name,
                        blob: blob
                    }
                }, null, true);
            },

            sessionMessage: function(message) {
                // posted as an object, binary changes survive the structured clone
                _postMessage({
                    event: 'onSessionMessage',
                    data: message
                }, null, true);
            },

            localSessionProgress: function(phase, percent) {
                _postMessage({
                    event: 'onLocalSessionProgress',
                    data: {
                        phase: phase,
                        percent: percent
                    }
                });
            },

            requestSaveAs: function(url, title, fileType) {
                _postMessage({
                    event: 'onRequestSaveAs',
                    data: {
                        url: url,
                        title: title,
                        fileType: fileType
                    }
                });
            },

            collaborativeChanges: function() {
                _postMessage({event: 'onCollaborativeChanges'});
            },

            requestRename: function(title) {
                _postMessage({event: 'onRequestRename', data: title});
            },

            metaChange: function(meta) {
                _postMessage({event: 'onMetaChange', data: meta});
            },

            documentReady: function() {
                _postMessage({ event: 'onDocumentReady' });
            },

            requestClose: function() {
                _postMessage({event: 'onRequestClose'});
            },

            requestMakeActionLink: function (config) {
                _postMessage({event:'onMakeActionLink', data: config});
            },

            requestUsers:  function (command, id, from, count, search) { // from, count, search are used for mentions
                _postMessage({event:'onRequestUsers', data: {c: command, id: id, from: from, count: count, search: search}});
            },

            requestSendNotify:  function (emails) {
                _postMessage({event:'onRequestSendNotify', data: emails});
            },

            requestInsertImage:  function (command) {
                _postMessage({event:'onRequestInsertImage', data: {c: command}});
            },

            requestMailMergeRecipients:  function () {
                _postMessage({event:'onRequestMailMergeRecipients'});
            },

            requestCompareFile:  function () {
                _postMessage({event:'onRequestCompareFile'});
            },

            requestSharingSettings:  function () {
                _postMessage({event:'onRequestSharingSettings'});
            },

            requestCreateNew:  function () {
                _postMessage({event:'onRequestCreateNew'});
            },

            requestReferenceData:  function (data) {
                _postMessage({event:'onRequestReferenceData', data: data});
            },

            requestOpen:  function (data) {
                _postMessage({event:'onRequestOpen', data: data});
            },

            requestSelectDocument:  function (command) {
                _postMessage({event:'onRequestSelectDocument', data: {c: command}});
            },

            requestSelectSpreadsheet:  function (command) {
                _postMessage({event:'onRequestSelectSpreadsheet', data: {c: command}});
            },

            requestReferenceSource:  function () {
                _postMessage({event:'onRequestReferenceSource'});
            },

            requestStartFilling:  function (roles) {
                _postMessage({
                    event:'onRequestStartFilling',
                    data: roles
                });
            },

            switchEditorType:  function (value, restart) {
                _postMessage({event:'onSwitchEditorType', data: {type: value, restart: restart}});
            },

            startFilling:  function () {
                _postMessage({event:'onStartFilling'});
            },

            requestFillingStatus:  function (role) {
                _postMessage({
                    event:'onRequestFillingStatus',
                    data: role
                });
            },

            pluginsReady: function() {
                _postMessage({ event: 'onPluginsReady' });
            },

            requestRefreshFile: function() {
                _postMessage({ event: 'onRequestRefreshFile' });
            },

            userActionRequired: function() {
                _postMessage({ event: 'onUserActionRequired' });
            },

            saveDocument: function(data) {
                data && _postMessage({
                    event: 'onSaveDocument',
                    data: data.buffer
                }, data.buffer);
            },

            submitForm: function() {
                _postMessage({event: 'onSubmit'});
            },

            // providerId targets one Nextcloud picker provider directly, so the
            // editor can present the provider list itself instead of showing
            // the Nextcloud provider-selection modal.
            requestSmartPicker: function(selectedText, source, providerId) {
                _postMessage({event: 'onRequestSmartPicker', data: {
                    selectedText: selectedText || '',
                    source: source || 'smartpicker',
                    providerId: providerId || ''
                }});
            },

            // onUserActivity handler for editors nested in this frame (chart, OLE, merge), so their
            // input reaches the host through this frame's throttle; undefined when the host did not ask
            getUserActivityHandler: function() {
                return userActivity ? userActivity.mark : undefined;
            },

            // Counts input in a same-origin window this editor opened (the presenter view) as activity
            trackUserActivityIn: function(win) {
                userActivity && userActivity.listen(win);
            },

            on: function(event, handler){
                var localHandler = function(event, data){
                    handler.call(me, data)
                };

                $me.on(event, localHandler);
            }
        }

    })();
