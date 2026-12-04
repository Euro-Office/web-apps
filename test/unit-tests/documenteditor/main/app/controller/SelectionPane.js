/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// The controller only needs the view module to exist; the view itself is stubbed below.
window.DE = window.DE || {};
DE.Controllers = DE.Controllers || {};
DE.Views = DE.Views || {};
define('documenteditor/main/app/view/SelectionPane', [], function () {});

define([
    'common/main/lib/util/utils',
    'documenteditor/main/app/controller/SelectionPane'
], function () {
    describe('DE.Controllers.SelectionPane', function () {
        var controller, panel, items, page, resets, scrolls, previousEnumLock;

        // the lock ids come from the toolbar view, which is not loaded here
        var NO_OBJECT = 'no-object';

        function orderButton() {
            return {
                disabled: false,
                options: {lock: [NO_OBJECT]},
                setDisabled: function (value) { this.disabled = value; },
                isDisabled: function () { return this.disabled; }
            };
        }

        function item(id, type, layer, selected, name) {
            return {Id: id, Name: name || '', Type: type, Layer: layer || 'front', HdrFtr: false, Selected: !!selected};
        }

        beforeEach(function () {
            resets = 0;
            scrolls = 0;
            page = 0;
            items = [];
            previousEnumLock = Common.enumLock;
            Common.enumLock = {noObjectSelected: NO_OBJECT};

            var store = new Backbone.Collection();
            panel = {
                rendered: true,
                isVisible: function () { return true; },
                txtPicture: 'Picture', txtTextBox: 'Text box', txtChart: 'Chart', txtGroup: 'Group',
                txtSmartArt: 'SmartArt', txtShape: 'Shape', txtOleObject: 'Embedded object', txtObject: 'Object',
                txtBehind: 'Behind text', txtInline: 'In line with text', txtInFront: 'In front of text',
                txtHeaderFooter: 'Header or footer', txtPage: 'Page {0}',
                txtSelectToArrange: 'select', txtInlineNoOrder: 'inline',
                orderButtons: [orderButton(), orderButton()],
                lblPage: {text: function () {}},
                hint: null,
                setOrderHint: function (reason) { this.hint = reason; },
                listHasFocus: function () { return false; },
                focusList: function () {},
                objectsList: {
                    store: store,
                    selectRecord: function () {},
                    deselectAll: function () {},
                    scrollToRecord: function () { scrolls++; }
                }
            };
            store.on('reset', function () { resets++; });

            controller = Object.create(DE.Controllers.SelectionPane.prototype);
            controller.panel = panel;
            controller.api = {
                getCurrentPage: function () { return page; },
                asc_GetPageDrawingObjects: function () { return items; }
            };
        });

        afterEach(function () {
            Common.enumLock = previousEnumLock;
        });

        describe('getTypeName', function () {
            it('names OLE objects as embedded objects', function () {
                assert.equal(controller.getTypeName('ole'), 'Embedded object');
            });

            it('names the known types and falls back to Object', function () {
                assert.equal(controller.getTypeName('image'), 'Picture');
                assert.equal(controller.getTypeName('textbox'), 'Text box');
                assert.equal(controller.getTypeName('chart'), 'Chart');
                assert.equal(controller.getTypeName('group'), 'Group');
                assert.equal(controller.getTypeName('smartart'), 'SmartArt');
                assert.equal(controller.getTypeName('shape'), 'Shape');
                assert.equal(controller.getTypeName('something-new'), 'Object');
            });
        });

        it('numbers unnamed objects per type and keeps document names', function () {
            var records = controller.getRecords([
                item('1', 'ole'), item('2', 'image', 'behind'), item('3', 'ole', 'inline'), item('4', 'image', 'front', false, 'Logo')
            ]);

            assert.deepEqual(_.pluck(records, 'name'), ['Embedded object 1', 'Picture 1', 'Embedded object 2', 'Logo']);
            assert.equal(records[0].info, 'Embedded object · In front of text');
            assert.equal(records[1].info, 'Picture · Behind text');
            assert.equal(records[2].info, 'Embedded object · In line with text');
        });

        describe('registerOrderLocks', function () {
            it('takes over the locks of the Layout tab arrange buttons and joins the toolbar locks', function () {
                var buttons = [orderButton(), orderButton()],
                    toolbar = {lockControls: [], btnImgForward: {keepState: [NO_OBJECT, 'cant-group']}};
                controller.getApplication = function () {
                    return {getController: function () { return {toolbar: toolbar}; }};
                };

                controller.registerOrderLocks(buttons);

                assert.deepEqual(buttons[0].keepState, [NO_OBJECT], 'only locks the button knows');
                assert.isTrue(buttons[0].isDisabled());
                assert.sameMembers(toolbar.lockControls, buttons);

                Common.Utils.lockControls(NO_OBJECT, false, {}, toolbar.lockControls);
                assert.isFalse(buttons[1].isDisabled(), 'unlocked together with the toolbar');
            });
        });

        describe('updateList', function () {
            it('does not redraw the list when only the caret has moved', function () {
                items = [item('1', 'image', 'front', true), item('2', 'shape')];

                controller.updateList();
                controller.updateList();
                controller.updateList();

                assert.equal(resets, 1, 'list drawn once');
                assert.equal(scrolls, 1, 'scrolled once');
            });

            it('redraws the list when the selection, the objects or the page change', function () {
                items = [item('1', 'image', 'front', true), item('2', 'shape')];
                controller.updateList();

                items = [item('1', 'image'), item('2', 'shape', 'front', true)];
                controller.updateList();
                assert.equal(resets, 2, 'selection changed');

                items = [item('1', 'image'), item('2', 'shape', 'front', true), item('3', 'ole')];
                controller.updateList();
                assert.equal(resets, 3, 'object added');

                page = 1;
                controller.updateList();
                assert.equal(resets, 4, 'page changed');
            });

            it('redraws the list when asked to, even if nothing has changed', function () {
                items = [item('1', 'image')];
                controller.updateList();
                controller.updateList(true);

                assert.equal(resets, 2);
            });

            it('locks the arrange buttons while no object on the page is selected', function () {
                items = [item('1', 'image')];
                controller.updateList();
                assert.isTrue(panel.orderButtons[0].isDisabled());
                assert.isTrue(panel.orderButtons[1].isDisabled());
                assert.equal(panel.hint, 'select');

                items = [item('1', 'image', 'front', true)];
                controller.updateList();
                assert.isFalse(panel.orderButtons[0].isDisabled());
                assert.equal(panel.hint, '');
            });

            it('keeps the arrange state up to date when the list is not redrawn', function () {
                items = [item('1', 'image', 'front', true)];
                controller.updateList();
                // another lock from the toolbar must not be lifted by the pane
                panel.orderButtons[0].keepState.push('view-mode');
                panel.orderButtons[0].setDisabled(true);

                controller.updateList();

                assert.equal(resets, 1);
                assert.isTrue(panel.orderButtons[0].isDisabled());
            });

            it('explains why objects in line with text cannot be arranged', function () {
                items = [item('1', 'image', 'inline', true)];
                controller.updateList();

                assert.equal(panel.hint, 'inline');
            });
        });
    });
});
