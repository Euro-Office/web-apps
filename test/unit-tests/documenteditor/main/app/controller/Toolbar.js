/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

define([], function () {
    describe('DE.Controllers.Toolbar style gallery', function () {
        var controller, listStyles, shown, previous;

        before(function (done) {
            // Only the handlers are under test: stub the editor bootstrap the
            // controller module pulls in.
            define('de-toolbar-stub', [], function () {});
            var stub = {};
            ['core', 'common/main/lib/component/Window', 'common/main/lib/util/SmartPicker',
             'common/main/lib/view/SmartPickerMenu', 'documenteditor/main/app/view/Toolbar',
             'documenteditor/main/app/controller/PageLayout'
            ].forEach(function (id) { stub[id] = 'de-toolbar-stub'; });
            require.config({map: {'documenteditor/main/app/controller/Toolbar': stub}});

            window.DE = window.DE || {};
            DE.Controllers = DE.Controllers || {};
            Backbone.Controller = Backbone.Controller || {extend: Backbone.Model.extend};
            require(['documenteditor/main/app/controller/Toolbar'], function () { done(); }, done);
        });

        beforeEach(function () {
            previous = {styles: window.styles, loaded: window.styles_loaded, enumLock: Common.enumLock, getId: Common.UI.getId};
            Common.enumLock = Common.enumLock || {};
            Common.UI.getId = _.uniqueId;

            shown = undefined;
            listStyles = {
                rendered: true,
                needFillComboView: true,
                menuPicker: {store: new Backbone.Collection()},
                // The gallery shows the part of the list with this style, and selects it if asked to
                fillComboView: function (record, forceSelect) {
                    shown = {style: record.get('title'), selected: forceSelect};
                }
            };
            controller = Object.create(DE.Controllers.Toolbar.prototype);
            controller._state = {};
            controller.toolbar = {listStyles: listStyles, lockToolbar: function () {}};
            controller.getApplication = function () {
                return {getController: function () { return {translationTable: {}}; }};
            };
        });

        afterEach(function () {
            window.styles = previous.styles;
            window.styles_loaded = previous.loaded;
            Common.enumLock = previous.enumLock;
            Common.UI.getId = previous.getId;
        });

        function load() {
            controller._onInitEditorStyles({
                get_MergedStyles: function () {
                    return ['Normal', 'Heading 1', 'Letter text'].map(function (name) {
                        return {get_Name: function () { return name; }, asc_getImage: function () { return ''; }};
                    });
                }
            });
        }

        it('selects the style of the paragraph', function () {
            controller._state.prstyle = 'Letter text';
            load();
            assert.deepEqual(shown, {style: 'Letter text', selected: true});
        });

        it('selects no style when that of the paragraph is not in the list', function () {
            controller._state.prstyle = 'Hidden style';
            load();
            assert.deepEqual(shown, {style: 'Normal', selected: false});
        });

        it('does the same when the Home tab is opened', function () {
            load();
            controller._state.prstyle = 'Heading 1';
            controller.onHomeOpen();
            assert.deepEqual(shown, {style: 'Heading 1', selected: true});
            controller._state.prstyle = 'Hidden style';
            controller.onHomeOpen();
            assert.deepEqual(shown, {style: 'Normal', selected: false});
        });
    });
});
