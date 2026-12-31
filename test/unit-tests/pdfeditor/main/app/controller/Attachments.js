/*!
 * SPDX-License-Identifier: AGPL-3.0-only
 * SPDX-FileCopyrightText: Euro-Office contributors
 */

// The view is replaced, the test is about the rules of the controller
(function () {
    define('pdfe-unit-test-attachments-stub', [], function () { return {}; });
    require.config({map: {'pdfeditor/main/app/controller/Attachments': {
        'pdfeditor/main/app/view/Attachments': 'pdfe-unit-test-attachments-stub'
    }}});
    window.PDFE = window.PDFE || {Controllers: {}};
})();

define([
    'pdfeditor/main/app/controller/Attachments'
], function () {
    describe('PDFE.Controllers.Attachments', function () {
        var files = [
                {index: 0, name: 'a.pdf', size: 2048, isPdf: true},
                {index: 1, name: 'b.xml', size: -1, isPdf: false}
            ],
            controller, panel, menu, called, previousWarning;

        function button() {
            return {
                setDisabled: function (value) { this.disabled = value; },
                setVisible: function (value) { this.visible = value; }
            };
        }

        beforeEach(function () {
            called = [];
            panel = {
                btnOpen: button(),
                btnSave: button(),
                selected: null,
                listFiles: {
                    store: {reset: function (items) { panel.items = items; }},
                    getSelectedRec: function () { return panel.selected; }
                }
            };
            menu = {btnAttachments: {pressed: false}, setAttachmentsVisible: function (value) { menu.visible = value; }};
            controller = _.extend(Object.create(PDFE.Controllers.Attachments.prototype), {
                panelAttachments: panel,
                mode: {canDownload: true},
                getApplication: function () {
                    return {getController: function () { return {getView: function () { return menu; }}; }};
                },
                api: {
                    asc_openAttachment: function (index) { called.push('open ' + index); return true; },
                    asc_saveAttachment: function (index) { called.push('save ' + index); return index === 0; }
                }
            });
            previousWarning = Common.UI.warning;
            Common.UI.warning = function (config) { called.push(config.msg); };
        });

        afterEach(function () {
            Common.UI.warning = previousWarning;
        });

        function select(file) {
            panel.selected = {get: function (name) { return file[name]; }};
            controller.updateButtons();
        }

        it('shows the button only when there are files', function () {
            controller.onAttachmentsUpdate(files);
            assert.equal(menu.visible, true);
            assert.deepEqual(_.pluck(panel.items, 'name'), ['a.pdf', 'b.xml']);
            controller.onAttachmentsUpdate([]);
            assert.equal(menu.visible, false);
        });

        it('shows no files without the right to download', function () {
            controller.mode.canDownload = false;
            controller.onAttachmentsUpdate(files);
            assert.equal(menu.visible, false);
            assert.deepEqual(panel.items, []);
        });

        it('opens PDF files only, and not in the desktop app', function () {
            controller.updateButtons();
            assert.deepEqual([panel.btnOpen.disabled, panel.btnSave.disabled], [true, true]);
            select(files[0]);
            assert.deepEqual([panel.btnOpen.disabled, panel.btnSave.disabled], [false, false]);
            select(files[1]);
            assert.deepEqual([panel.btnOpen.disabled, panel.btnSave.disabled], [true, false]);

            controller.mode.isDesktopApp = true;
            controller.onAttachmentsUpdate(files);
            select(files[0]);
            assert.equal(panel.btnOpen.visible, false);
            assert.equal(panel.btnOpen.disabled, true);
        });

        it('tells when a file cannot be read', function () {
            select(files[0]);
            controller.onOpen();
            controller.onSave();
            assert.deepEqual(called, ['open 0', 'save 0']);
            select(files[1]);
            controller.onSave();
            assert.deepEqual(called.slice(2), ['save 1', controller.errorRead]);
        });

        it('writes the size', function () {
            assert.deepEqual([-1, 0, 1023, 1024, 1536 * 1024].map(controller.getSizeText, controller),
                ['', '0 bytes', '1023 bytes', '1 KB', '1.5 MB']);
        });
    });
});
