/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

define([
    'common/main/lib/controller/Plugins',
    'common/main/lib/controller/LayoutManager',
    'common/main/lib/component/Button',
    'common/main/lib/component/Menu'
], function () {
    describe('Common.Controllers.Plugins toolbar reset', function () {
        var controller, view, panel, previousLocks, previousThemes;

        beforeEach(function () {
            // The application installs the Backbone view show/hide helpers.
            new Backbone.Application({nameSpace: 'PluginsUnitTests', autoCreate: false});
            previousLocks = Common.enumLock;
            previousThemes = Common.UI.Themes;
            Common.enumLock = {};
            Common.UI.Themes = {getThemeProps: function () {}};
            panel = $('<div></div>').appendTo('body');
            view = new Common.Views.Plugins({});
            controller = Object.create(Common.Controllers.Plugins.prototype);
            _.extend(controller, {
                customButtonsArr: [],
                appOptions: {},
                $toolbarPanelPlugins: panel,
                viewPlugins: view,
                // These SDK operations do not participate in building the toolbar.
                refreshPluginsList: function () {},
                runAutoStartPlugins: function () {}
            });
        });

        afterEach(function () {
            view.lockedControls.forEach(function (button) { button.remove(); });
            view.remove();
            panel.remove();
            Common.enumLock = previousLocks;
            Common.UI.Themes = previousThemes;
            delete window.PluginsUnitTests;
        });

        function backgroundPlugin() {
            return new Backbone.Model({isBackgroundPlugin: true, groupRank: 0});
        }

        function reset(models) {
            controller.onResetPlugins(new Backbone.Collection(models));
        }

        function assertBackgroundButton() {
            var button = panel.find('[id="id-toolbar-btn-background-plugin"]');
            assert.lengthOf(button, 1, 'one background button is attached to the current panel');
            assert.notEqual(button.css('display'), 'none', 'the background button is shown');
        }

        it('creates the button when the store contains only a background plugin', function () {
            reset([backgroundPlugin()]);

            assertBackgroundButton();
        });

        it('reattaches the button when a background-only store is reset again', function () {
            reset([backgroundPlugin()]);
            reset([backgroundPlugin()]);

            assertBackgroundButton();
        });

        [0, 1, 2].forEach(function (rank) {
            it('keeps one background button alongside a regular plugin with rank ' + rank, function () {
                view.createPluginButton = function () {
                    return new Common.UI.Button({caption: 'Regular plugin'});
                };
                reset([new Backbone.Model({groupRank: rank}), backgroundPlugin()]);

                assertBackgroundButton();
            });
        });

        it('keeps the button when the last regular plugin is removed', function () {
            view.createPluginButton = function () {
                return new Common.UI.Button({caption: 'Regular plugin'});
            };
            reset([new Backbone.Model({groupRank: 0}), backgroundPlugin()]);
            reset([backgroundPlugin()]);

            assertBackgroundButton();
        });

        it('does not create a background button for an empty store', function () {
            reset([]);

            assert.lengthOf(panel.find('[id="id-toolbar-btn-background-plugin"]'), 0);
            assert.isFalse(controller.appOptions.canPlugins);
        });
    });

    describe('Common.Controllers.Plugins disabled plugins and docking', function () {
        var controller, fired, rightMenu, savedPluginDlg, savedIsElementVisible, savedDesktop, savedLoadConfig, savedPluginType, savedPluginPanel, savedAscApi;

        beforeEach(function () {
            savedDesktop = Common.Controllers.Desktop;
            savedLoadConfig = Common.Utils.loadConfig;
            savedPluginType = window.Asc && Asc.PluginType;
            savedPluginPanel = Common.Views.PluginPanel;
            savedAscApi = window.Asc;
            savedPluginDlg = Common.Views.PluginDlg;
            savedIsElementVisible = Common.UI.LayoutManager.isElementVisible;
            rightMenu = {rightmenu: {btnMoreContainer: $('<div></div>')}};
            window.Asc = window.Asc || {};
            Asc.PluginType = {getType: function () { return 0; }, Background: 3, System: 1};
            Common.Controllers.Desktop = {isActive: function () { return false; }, isOffline: function () { return false; }};
            Common.Utils.loadConfig = function () {};
            fired = [];
            controller = Object.create(Common.Controllers.Plugins.prototype);
            _.extend(controller, {
                configPlugins: {autostart: []},
                serverPlugins: {},
                appOptions: {lang: 'en', isEdit: true},
                editor: 'word',
                api: {GetVersion: function () {}, setPluginsOptions: function () {}},
                getPlugins: function () { return Promise.resolve([]); },
                mergePlugins: function () {},
                closeBackPluginsTip: function () {},
                getApplication: function () {
                    return {
                        getCollection: function () { return new Backbone.Collection(); },
                        getController: function (name) { return name === 'RightMenu' ? rightMenu : undefined; }
                    };
                }
            });
        });

        afterEach(function () {
            Common.Controllers.Desktop = savedDesktop;
            Common.Utils.loadConfig = savedLoadConfig;
            Common.Views.PluginPanel = savedPluginPanel;
            Common.Views.PluginDlg = savedPluginDlg;
            Common.UI.LayoutManager.isElementVisible = savedIsElementVisible;
            if (savedPluginType) Asc.PluginType = savedPluginType; else delete Asc.PluginType;
            window.Asc = savedAscApi;
        });

        function load(config, withSdkSupport) {
            var calls = [];
            if (withSdkSupport !== false)
                controller.api.setPluginsDisabled = function (guids) { calls.push(guids); };
            controller.configPlugins.config = config;
            controller.loadPlugins();
            return calls;
        }

        it('passes plugins.disable to the SDK', function () {
            assert.deepEqual(load({disable: ['guid-1', 'guid-2']}), [['guid-1', 'guid-2']]);
        });

        it('does not call the SDK for a missing, empty or malformed disable list', function () {
            [{}, {disable: []}, {disable: 'guid-1'}, {disable: {0: 'guid-1'}}, {disable: null}, {disabled: ['guid-1']}].forEach(function (config) {
                assert.lengthOf(load(config), 0, JSON.stringify(config));
            });
        });

        it('loads without a plugins config', function () {
            assert.doesNotThrow(function () { load(undefined); });
            assert.isFalse(controller.configPlugins.plugins);
        });

        it('works while the SDK has no setPluginsDisabled', function () {
            assert.doesNotThrow(function () { load({disable: ['guid-1']}, false); });
        });

        function customizer(guid) {
            return {guid: guid, isUICustomizer: true, baseUrl: guid + '/', variations: [{url: 'index.html', EditorsSupport: ['word']}]};
        }

        function parsedGuids(config) {
            controller.configPlugins.config = config;
            controller.parsePlugins([customizer('a'), customizer('b')], true);
            return controller.configPlugins.UIplugins.map(function (item) { return item.url; });
        }

        it('leaves out the plugins listed in plugins.disable', function () {
            assert.deepEqual(parsedGuids({disable: ['a']}), ['b/index.html']);
        });

        it('keeps every plugin for a missing or malformed disable list', function () {
            [undefined, {}, {disable: []}, {disable: 'a'}, {disabled: ['a']}].forEach(function (config) {
                assert.deepEqual(parsedGuids(config), ['a/index.html', 'b/index.html']);
            });
        });

        it('does not let disabled plugins take an autostart slot', function () {
            delete controller.mergePlugins;
            controller.parsePlugins = function () {};
            controller.serverPlugins = {plugins: [], config: {autostart: ['b', 'c']}};
            controller.configPlugins = {plugins: [], config: {autostart: ['a'], disable: ['a', 'c']}};
            controller.mergePlugins();
            assert.deepEqual(controller.autostart, ['b']);

            controller.configPlugins.config = {autostart: 'a'};
            controller.mergePlugins();
            assert.deepEqual(controller.autostart, ['a', 'b', 'c']);
        });

        describe('panel side', function () {
            function show(variation) {
                var view = {
                    storePlugins: new Backbone.Collection(),
                    customPluginPanels: {},
                    iconsStr2IconsObj: function () { return {}; },
                    fireEvent: function (name) { fired.push(name); }
                };
                Common.Views.PluginPanel = function () {
                    return {on: function () {}, openInsideMode: function () { return true; }};
                };
                controller.viewPlugins = view;
                controller.onPluginPanelShow('frame', _.extend({guid: 'g', icons: 'x'}, variation), 'en');
                return fired[0];
            }

            it('opens a right-docked panel plugin in the right menu', function () {
                assert.equal(show({type: 'panel', dockedPlace: 'panelRight'}), 'plugins:addtoright');
            });

            it('opens a left-docked plugin in the left menu, whatever its type', function () {
                assert.equal(show({type: 'panelRight', dockedPlace: 'panel'}), 'plugins:addtoleft');
            });

            it('falls back to the type without dockedPlace', function () {
                assert.equal(show({type: 'panelRight'}), 'plugins:addtoright');
            });

            it('opens right panels in the right menu in the PDF editor too', function () {
                controller.isPDFEditor = true;
                assert.equal(show({type: 'panelRight'}), 'plugins:addtoright');
            });

            it('opens right panels in the left menu while the right menu is not rendered', function () {
                rightMenu = {rightmenu: {}};
                assert.equal(show({type: 'window', dockedPlace: 'panelRight'}), 'plugins:addtoleft');
                fired = [];
                assert.equal(show({type: 'panelRight'}), 'plugins:addtoleft');
            });

            it('opens right panels in the left menu in an editor without right menu', function () {
                rightMenu = undefined;
                assert.equal(show({type: 'panelRight'}), 'plugins:addtoleft');
            });

            it('opens right panels in the left menu when the layout removes the right menu', function () {
                Common.UI.LayoutManager.isElementVisible = function (name) { return name !== 'rightMenu'; };
                controller.isPDFEditor = true;
                assert.equal(show({type: 'panelRight'}), 'plugins:addtoleft');
            });

            it('renders the PDF right menu on demand', function () {
                rightMenu = {rightmenu: {}};
                controller.isPDFEditor = true;
                assert.equal(show({type: 'panelRight'}), 'plugins:addtoright');
            });

            it('opens a main right panel plugin on the side that is available', function () {
                var menus = [];
                Asc.PluginType.PanelRight = 5;
                controller.getPluginDockedPosition = function () {};
                controller.viewPlugins = {openedPluginMode: function () {}};
                controller.addPluginToSideMenu = function (plugin, variation, name, menu) { menus.push(menu); };
                var plugin = {
                    get_Variations: function () {
                        return [{
                            get_Visual: function () { return true; }, get_Url: function () { return ''; },
                            get_Type: function () { return 5; }, get_InsideMode: function () { return true; }
                        }];
                    },
                    get_Name: function () { return ''; }, get_Guid: function () { return 'g'; }, get_BaseUrl: function () { return ''; }
                };
                controller.onPluginShow(plugin, 0, 'frame');
                rightMenu = {rightmenu: {}};
                controller.onPluginShow(plugin, 0, 'frame');
                assert.deepEqual(menus, ['right', 'left']);
            });

            function dock(variation) {
                var handlers, place;
                Common.Views.PluginDlg = function () {
                    return {on: function (map) { handlers = map; }, show: function () {}};
                };
                controller.customPluginsDlg = [];
                controller.api.asc_pluginButtonDockChanged = function (type) { place = type; };
                controller.onPluginWindowShow('frame', _.extend({guid: 'g'}, variation), 'en');
                handlers.docked('frame');
                return place;
            }

            it('docks a window to the left panel by default', function () {
                assert.equal(dock({type: 'window'}), 'panel');
            });

            it('tells the plugin the side its panel opens on', function () {
                [{type: 'window', dockedPlace: 'panelRight'}, {type: 'window', dockedPlace: 'panel'}, {type: 'panel'}, {type: 'panelRight'},
                    {type: 'panelRight', dockedPlace: 'panel'}, {type: 'panel', dockedPlace: 'panelRight'}
                ].forEach(function (variation) {
                    [{rightmenu: {btnMoreContainer: $('<div></div>')}}, {rightmenu: {}}].forEach(function (menu) {
                        rightMenu = menu;
                        fired = [];
                        assert.equal(dock(variation) === 'panelRight', show(variation) === 'plugins:addtoright', JSON.stringify(variation));
                    });
                });
            });
        });
    });
});
