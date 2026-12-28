/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Save status and own avatar in the compact header
define([
    'common/main/lib/util/utils',
    'common/main/lib/component/Button',
    'common/main/lib/controller/LayoutManager'
], function () {
    describe('Common.Views.Header', function () {
        var header, $box, callbacks, onReset, modified, saved;

        var fire = function (name, id) {
            (callbacks[name] || []).forEach(function (cb) { cb(0, id); });
        };
        var status = function () {
            return $box.find('.eo-save-status').text();
        };

        before(function (done) {
            saved = {Asc: window.Asc, Views: Common.Views, storage: Common.localStorage,
                     settings: Common.Utils.InternalSettings, scroller: Common.UI.Scroller,
                     visible: Common.UI.LayoutManager.isElementVisible, tooltip: $.fn.tooltip};
            $.fn.tooltip = function () { return this; };
            window.Asc = {c_oAscAsyncAction: {Save: 1, ForceSaveButton: 2, Disconnect: 3}};
            Common.Views = {};
            Common.localStorage = {getKeysFilter: function () { return 'de-'; }};
            Common.Utils.InternalSettings = {get: function () {}};
            Common.UI.Scroller = function () { this.update = function () {}; };

            require(['common/main/lib/view/Header'], function () {
                header = new Common.Views.Header({userName: 'Ann', storeUsers: {
                    bind: function (handlers) { onReset = handlers.reset; }
                }});
                $box = header.getPanel('right', {twoLevelHeader: true, compactHeader: true, isEdit: true, user: {}});
                header.setApi({
                    asc_registerCallback: function (name, cb) { (callbacks[name] = callbacks[name] || []).push(cb); },
                    isDocumentModified: function () { return modified; }
                });
                done();
            });
            callbacks = {};
        });

        after(function () {
            window.Asc = saved.Asc;
            Common.Views = saved.Views;
            $.fn.tooltip = saved.tooltip;
            Common.localStorage = saved.storage;
            Common.Utils.InternalSettings = saved.settings;
            Common.UI.Scroller = saved.scroller;
            Common.UI.LayoutManager.isElementVisible = saved.visible;
            $('body').removeClass('eo-cousers-shown');
            require.undef('common/main/lib/view/Header');
        });

        it('shows offline while a dropped connection is retried', function () {
            modified = true;
            fire('asc_onDocumentModifiedChanged');
            assert.equal(status(), 'Unsaved changes');

            fire('asc_onStartAction', Asc.c_oAscAsyncAction.Disconnect);
            assert.equal(status(), 'Offline');

            fire('asc_onEndAction', Asc.c_oAscAsyncAction.Disconnect);
            assert.equal(status(), 'Unsaved changes');
        });

        it('does not show offline when only the editing rights are taken away', function () {
            fire('asc_onEndAction', Asc.c_oAscAsyncAction.Disconnect);
            Common.NotificationCenter.trigger('api:disconnect');
            assert.notEqual(status(), 'Offline');
        });

        it('writes the live region only when the text changes', function () {
            modified = true;
            // back online, in case the previous test left the header offline
            fire('asc_onEndAction', Asc.c_oAscAsyncAction.Disconnect);
            var el = $box.find('.eo-save-status')[0],
                before = el.firstChild;
            assert.equal(status(), 'Unsaved changes');
            fire('asc_onDocumentModifiedChanged');
            assert.strictEqual(el.firstChild, before);
        });

        it('reserves room for the status next to the file name', function () {
            var basis = function () { return parseFloat($box.find('#box-doc-name')[0].style.flexBasis); };
            $box.appendTo('body');
            modified = false;
            fire('asc_onDocumentModifiedChanged');
            var without = basis();
            modified = true;
            fire('asc_onDocumentModifiedChanged');
            assert.isAbove(basis(), without);
            $box.detach();
        });

        it('keeps the own avatar when the users button is turned off', function () {
            var others = {
                getVisibleEditingCount: function () { return 2; },
                getVisibleEditingOriginalCount: function () { return 2; },
                chain: function () { return _.chain([]); }
            };
            var shown = function (usersButton) {
                Common.UI.LayoutManager.isElementVisible = function () { return usersButton; };
                onReset(others);
                return $('body').hasClass('eo-cousers-shown');
            };
            // applyUsers needs the app config that the header got with its panel
            assert.isTrue(shown(true));
            assert.isFalse(shown(false));
        });
    });
});
