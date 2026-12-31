/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// The controller only needs the view module to exist; the view itself is stubbed below.
window.PDFE = window.PDFE || {};
PDFE.Controllers = PDFE.Controllers || {};
PDFE.Views = PDFE.Views || {};
define('pdfeditor/main/app/view/ViewTab', [], function () {});

define([
    'pdfeditor/main/app/controller/ViewTab'
], function () {
    describe('PDFE.Controllers.ViewTab page by page', function () {
        var controller, listeners, calls, storage, completed, previousStorage, previousLockControls, previousEnumLock;

        function createController(api) {
            controller = Object.create(PDFE.Controllers.ViewTab.prototype);
            controller.createView = function () { return {lockedControls: []}; };
            controller.addListeners = function (map) { listeners = map; };
            controller.setConfig({mode: {}, toolbar: {toolbar: {}}});
            controller.api = api;
            return controller;
        }

        function pageByPageApi() {
            return {
                asc_SetPageByPage: function (value) { calls.push(['asc_SetPageByPage', value]); }
            };
        }

        function onEditComplete() { completed++; }

        beforeEach(function () {
            calls = [];
            storage = {};
            completed = 0;
            previousStorage = Common.localStorage;
            Common.localStorage = {
                setBool: function (key, value) { storage[key] = value; },
                getBool: function (key, def) { return key in storage ? storage[key] : def; }
            };
            // onDocumentReady unlocks the tab first; that part is not under test here.
            Common.Utils = Common.Utils || {};
            previousLockControls = Common.Utils.lockControls;
            Common.Utils.lockControls = function () {};
            previousEnumLock = Common.enumLock;
            Common.enumLock = Common.enumLock || {disableOnStart: 'disable-on-start'};
            Common.NotificationCenter.on('edit:complete', onEditComplete);
        });

        afterEach(function () {
            Common.localStorage = previousStorage;
            Common.Utils.lockControls = previousLockControls;
            Common.enumLock = previousEnumLock;
            Common.NotificationCenter.off('edit:complete', onEditComplete);
        });

        it('saves the setting and switches page by page on from the check box', function () {
            createController(pageByPageApi());

            listeners.ViewTab['viewtab:pagebypage'](true);

            assert.deepEqual(storage, {'pdfe-settings-pagebypage': true});
            assert.deepEqual(calls, [['asc_SetPageByPage', true]]);
            assert.equal(completed, 1, 'focus goes back to the document');
        });

        it('saves the setting and switches page by page off again', function () {
            createController(pageByPageApi());
            storage['pdfe-settings-pagebypage'] = true;

            controller.onPageByPage(false);

            assert.deepEqual(storage, {'pdfe-settings-pagebypage': false});
            assert.deepEqual(calls, [['asc_SetPageByPage', false]]);
        });

        it('restores a saved page by page setting when the document is ready', function () {
            createController(pageByPageApi());
            storage['pdfe-settings-pagebypage'] = true;

            controller.onDocumentReady();

            assert.deepEqual(calls, [['asc_SetPageByPage', true]]);
        });

        it('leaves the editor alone when the setting is off or was never saved', function () {
            createController(pageByPageApi());

            controller.onDocumentReady();
            storage['pdfe-settings-pagebypage'] = false;
            controller.onDocumentReady();

            assert.deepEqual(calls, []);
        });

        // sdkjs without asc_SetPageByPage: the check box still saves, nothing breaks
        it('still saves the setting when the editor has no page by page call', function () {
            createController({});
            storage['pdfe-settings-pagebypage'] = true;

            assert.doesNotThrow(function () { controller.onDocumentReady(); });
            assert.doesNotThrow(function () { controller.onPageByPage(false); });
            assert.deepEqual(storage, {'pdfe-settings-pagebypage': false});
        });
    });
});
