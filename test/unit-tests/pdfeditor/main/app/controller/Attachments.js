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
                {index: 0, name: 'a.pdf', size: 2048, isPdf: true, isEditable: true},
                {index: 1, name: 'b.xml', size: -1, isPdf: false, isEditable: false}
            ],
            controller, panel, menu, called, changes, previousWarning, previousDialog;

        function button() {
            return {
                setDisabled: function (value) { this.disabled = value; },
                setVisible: function (value) { this.visible = value; }
            };
        }

        beforeEach(function () {
            called = [];
            changes = true;
            panel = {
                btnOpen: button(),
                btnSave: button(),
                btnAdd: button(),
                btnDescription: button(),
                btnDelete: button(),
                selected: null,
                listFiles: {
                    store: {
                        reset: function (items) { panel.items = items; },
                        findWhere: function (what) { return _.findWhere(panel.items, what); }
                    },
                    selectRecord: function (record) { panel.reselected = record.name; },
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
                    asc_saveAttachment: function (index) { called.push('save ' + index); return index === 0; },
                    asc_canEditAttachments: function () { return true; },
                    asc_getAttachmentMaxSize: function () { return 50 * 1024 * 1024; },
                    asc_removeAttachment: function (index) { called.push('delete ' + index); return changes; },
                    asc_setAttachmentDescription: function (index, text) { called.push('describe ' + index + ' ' + text); return changes; },
                    asc_updateAttachment: function (index) { called.push('update ' + index); return changes; }
                }
            });
            previousWarning = Common.UI.warning;
            Common.UI.warning = function (config) { called.push(config.msg); called.answer = config.callback; };
            Common.Views = Common.Views || {};
            previousDialog = Common.Views.TextInputDialog;
        });

        afterEach(function () {
            Common.UI.warning = previousWarning;
            Common.Views.TextInputDialog = previousDialog;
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

        it('opens PDF files only', function () {
            controller.updateButtons();
            assert.deepEqual([panel.btnOpen.disabled, panel.btnSave.disabled], [true, true]);
            select(files[0]);
            assert.deepEqual([panel.btnOpen.disabled, panel.btnSave.disabled], [false, false]);
            select(files[1]);
            assert.deepEqual([panel.btnOpen.disabled, panel.btnSave.disabled], [true, false]);
        });

        function editButtons() {
            return [panel.btnAdd, panel.btnDescription, panel.btnDelete].map(function (item) {
                return item.visible && !item.disabled;
            });
        }

        it('changes files only while the PDF is edited', function () {
            controller.onAttachmentsUpdate(files);
            select(files[0]);
            assert.deepEqual(editButtons(), [false, false, false]);
            controller.mode.isPDFEdit = true;
            controller.updatePanel();
            assert.deepEqual(editButtons(), [true, true, true]);
            select(files[1]);
            assert.deepEqual(editButtons(), [true, false, false], 'a file of an annotation');
            controller.api.asc_canEditAttachments = function () { return false; };
            controller.updatePanel();
            assert.deepEqual(editButtons(), [false, false, false], 'an older engine');
        });

        it('is there without files to add the first one', function () {
            controller.mode.isPDFEdit = true;
            controller.updatePanel();
            assert.equal(menu.visible, undefined, 'not before the document is open');
            controller.onAttachmentsUpdate([]);
            assert.equal(menu.visible, true);
            controller.mode.isPDFEdit = false;
            controller.updatePanel();
            assert.equal(menu.visible, false);
        });

        it('can be drawn before the document is open', function () {
            controller.api = controller.mode = controller._files = undefined;
            controller.fillList();
            assert.deepEqual(editButtons(), [false, false, false]);
        });

        it('keeps the selection after a change', function () {
            select(files[1]);
            controller.onAttachmentsUpdate(files);
            assert.equal(panel.reselected, 'b.xml');
        });

        it('deletes and describes the selected file', function () {
            Common.Views.TextInputDialog = function (options) {
                this.show = function () { options.handler('cancel', 'x'); options.handler('ok', 'new text'); };
            };
            select(files[0]);
            controller.onDescription();
            controller.onDelete();
            assert.deepEqual(called, ['describe 0 new text', 'delete 0']);
            changes = false;
            controller.onDelete();
            assert.deepEqual(called.slice(2), ['delete 0', controller.errorChange]);
        });

        it('tells why files were not added', function () {
            var answers = [[true, null], [false, 'big <b>.pdf'], [false, null]];
            controller.api.asc_addAttachmentsFromFile = function (callback) { callback.apply(null, answers.shift()); };
            controller.onAdd();
            assert.deepEqual(called.slice(), []);
            controller.onAdd();
            assert.include(called[0], 'big &lt;b&gt;.pdf');
            assert.include(called[0], '50.0 MB');
            controller.onAdd();
            assert.equal(called[1], controller.errorAdd);
        });

        it('asks before a changed attachment is taken over', function () {
            controller.onFileChanged(0, 'a.pdf');
            assert.include(called[0], 'a.pdf');
            called.answer('no');
            assert.equal(called.length, 1);
            called.answer('yes');
            assert.equal(called[1], 'update 0');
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
