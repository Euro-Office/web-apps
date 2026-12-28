/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Runs the real PDF Viewport and RightMenu controllers on the real right menu
// view. Only the settings panels and the rest of the application are stubbed.
(function () {
    var viewStubs = {};
    ['common/main/lib/component/MetricSpinner', 'common/main/lib/component/CheckBox',
        'common/main/lib/component/Scroller', 'common/main/lib/component/ListView'
    ].concat(['Paragraph', 'Image', 'Chart', 'Table', 'Shape', 'TextArt'].map(function (name) {
        return 'pdfeditor/main/app/view/' + name + 'Settings';
    })).forEach(function (id) { viewStubs[id] = 'test/pdf-right-menu-stub'; });
    define('test/pdf-right-menu-stub', [], function () {});
    require.config({
        paths: {text: '../vendor/requirejs-text/text'},
        map: {
            'pdfeditor/main/app/view/RightMenu': viewStubs,
            'pdfeditor/main/app/controller/Viewport': {
                'common/main/lib/view/Header': 'test/pdf-right-menu-stub',
                'common/main/lib/view/SearchBar': 'test/pdf-right-menu-stub',
                'pdfeditor/main/app/view/Viewport': 'test/pdf-right-menu-stub',
                'pdfeditor/main/app/view/LeftMenu': 'test/pdf-right-menu-stub'
            }
        }
    });
})();

define([
    'common/main/lib/util/utils',
    'common/main/lib/component/Button',
    'common/main/lib/component/Menu',
    'common/main/lib/controller/LayoutManager'
], function () {
    describe('PDFE right menu with plugins', function () {
        var HIDDEN = 'pdfe-hidden-rightmenu', PANEL_CLOSED = 'pdfe-hide-right-settings',
            SHAPE = 5,
            saved, storage, mode, el, viewport, menu, view;

        before(function (done) {
            window.PDFE = window.PDFE || {};
            PDFE.Controllers = PDFE.Controllers || {};
            PDFE.Views = PDFE.Views || {};
            require([
                'pdfeditor/main/app/view/RightMenu',
                'pdfeditor/main/app/controller/RightMenu',
                'pdfeditor/main/app/controller/Viewport'
            ], function () { done(); }, done);
        });

        function settingsPanel() {
            return _.extend({
                setApi: function () { return this; }, setMode: function () {}, setLocked: function () {}, ChangeSettings: function () {}
            }, Backbone.Events);
        }

        beforeEach(function () {
            saved = {
                localStorage: Common.localStorage, elementType: window.Asc && Asc.c_oAscTypeSelectElement, Scroller: Common.UI.Scroller,
                getController: PDFE.getController, asc: window.Asc, show: Backbone.View.prototype.show, hide: Backbone.View.prototype.hide
            };
            storage = {};
            Common.localStorage = {
                getItem: function (key) { return key in storage ? storage[key] : null; },
                setItem: function (key, value) { storage[key] = value; },
                setBool: function (key, value) { storage[key] = value ? 1 : 0; },
                getBool: function (key, def) { return key in storage ? +storage[key] !== 0 : !!def; }
            };
            window.Asc = window.Asc || {};
            Asc.c_oAscTypeSelectElement = {Shape: SHAPE};
            Common.UI.Scroller = function () { this.update = this.scrollTop = function () {}; };
            // The application installs the Backbone view show/hide helpers.
            Backbone.View.prototype.show = function () { this.$el.show(); };
            Backbone.View.prototype.hide = function () { this.$el.hide(); };
            ['Paragraph', 'Image', 'Chart', 'Table', 'Shape', 'TextArt'].forEach(function (name) {
                PDFE.Views[name + 'Settings'] = settingsPanel;
            });

            mode = {isPDFEdit: false};
            el = $('<div id="right-menu" style="height: 600px; display: none;"></div>').appendTo('body');
            var application = {getController: function (name) { return {RightMenu: menu, Viewport: viewport}[name]; }};
            PDFE.getController = function () {
                return {getView: function () { return {hlayout: {hideItemResizer: function () {}}}; }};
            };
            view = new PDFE.Views.RightMenu();
            view.buttons = [];
            menu = _.extend(Object.create(PDFE.Controllers.RightMenu.prototype), {
                editMode: true, _state: {}, _initSettings: true, _priorityArr: [], rightmenu: view,
                getApplication: function () { return application; },
                getView: function () { return view; }
            });
            view.on('render:after', menu.onRightMenuAfterRender.bind(menu));
            view.fireEvent = function (name, args) {
                (name === 'button:click') && menu.onBtnCategoryClick(args[0]);
                (name === 'rightmenuclick') && menu.onRightMenuClick.apply(menu, args);
            };
            viewport = _.extend(Object.create(PDFE.Controllers.Viewport.prototype), {
                _initEditing: true, viewport: {}, mode: mode,
                getApplication: function () { return application; },
                api: {
                    asc_registerCallback: function () {},
                    getSelectedElements: function () {
                        return [{
                            get_ObjectType: function () { return SHAPE; },
                            get_ObjectValue: function () {
                                return {
                                    get_Locked: function () { return false; }, asc_getIsMotionPath: function () { return false; },
                                    asc_getTextArtProperties: function () { return null; }
                                };
                            }
                        }];
                    }
                }
            });
        });

        afterEach(function () {
            view.remove();
            el.remove();
            view.btnMore && $(window).off('resize');
            Common.localStorage = saved.localStorage;
            Common.UI.Scroller = saved.Scroller;
            PDFE.getController = saved.getController;
            Backbone.View.prototype.show = saved.show;
            Backbone.View.prototype.hide = saved.hide;
            Asc.c_oAscTypeSelectElement = saved.elementType;
            window.Asc = saved.asc;
            Common.Utils.InternalSettings.set(HIDDEN, undefined);
            Common.Utils.InternalSettings.set(PANEL_CLOSED, undefined);
        });

        function setMode(isEdit) {
            mode.isPDFEdit = isEdit;
            viewport.applyEditorMode();
        }

        function addPlugin(id) {
            var button = new Common.UI.Button({
                    cls: 'btn-category', enableToggle: true, toggleGroup: 'tabpanelbtnsGroup', value: id, type: 'plugin'
                }),
                $button = $('<div></div>');
            button.render($button);
            menu.addNewPlugin(button, $button, $('<div class="plugin-panel"></div>'));
            menu.openPlugin(id);
            return button;
        }

        function isShown() { return el.css('display') !== 'none'; }

        it('stays hidden in view mode without plugins', function () {
            setMode(false);
            assert.isFalse(isShown());
            setMode(true);
            assert.isTrue(isShown());
            setMode(false);
            assert.isFalse(isShown());
        });

        it('shows for a plugin in view mode', function () {
            setMode(false);
            var button = addPlugin('a');
            assert.isTrue(isShown());
            assert.isTrue(button.pressed);
            assert.isAbove(el.width(), 40);
        });

        it('shows for a plugin in view mode when the user hid the menu before', function () {
            storage[HIDDEN] = 1;
            setMode(false);
            addPlugin('a');
            assert.isTrue(isShown());
            assert.equal(storage[HIDDEN], 1, 'the user setting is kept');
        });

        it('keeps the menu hidden for a plugin in edit mode when the user hid it', function () {
            storage[HIDDEN] = 1;
            setMode(true);
            addPlugin('a');
            assert.isFalse(isShown());
        });

        it('keeps a plugin added to a hidden menu running when switching to view mode', function () {
            storage[HIDDEN] = 1;
            setMode(true);
            var button = addPlugin('a');
            menu.onRightMenuHide(null, true);
            assert.isTrue(isShown());
            setMode(false);
            assert.isTrue(isShown());
            assert.isTrue(button.pressed);
        });

        it('hides the empty menu after the last plugin closes in view mode', function () {
            setMode(false);
            addPlugin('a');
            addPlugin('b');
            menu.closePlugin('a');
            assert.isTrue(isShown());
            menu.closePlugin('b');
            assert.isFalse(isShown());
        });

        it('keeps the menu after the last plugin closes in edit mode', function () {
            setMode(true);
            addPlugin('a');
            menu.closePlugin('a');
            assert.isTrue(isShown());
        });

        it('closes the settings panel and disables its button when switching to view mode', function () {
            storage[PANEL_CLOSED] = 0;
            setMode(true);
            addPlugin('a');
            view.btnShape.toggle(true);
            view.btnShape.trigger('click', view.btnShape);
            assert.equal(view.GetActivePane(), 'id-shape-settings');

            setMode(false);

            assert.isTrue(isShown());
            assert.isNull(view.GetActivePane());
            assert.isTrue(view.btnShape.isDisabled());
            assert.equal(el.width(), 40);
        });

        it('enables the settings buttons when switching to edit mode', function () {
            setMode(false);
            addPlugin('a');
            assert.isTrue(view.btnShape.isDisabled());
            setMode(true);
            assert.isFalse(view.btnShape.isDisabled());
        });

        it('keeps the plugin panel open when the selection changes', function () {
            setMode(true);
            var button = addPlugin('a');
            menu.onApiFocusObject(viewport.api.getSelectedElements());
            assert.isTrue(button.pressed);
            assert.isNull(view.GetActivePane());
        });

        it('closes the plugin panel when the user hides the menu', function () {
            setMode(true);
            var button = addPlugin('a');
            menu.onRightMenuHide(null, false);
            assert.isFalse(button.pressed);
        });
    });
});
