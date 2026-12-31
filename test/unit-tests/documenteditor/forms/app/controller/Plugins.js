/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

define(['common/main/lib/util/utils'], function () {
    describe('DE.Controllers.Plugins in the forms editor', function () {
        var controller, store, savedType, savedAsc, savedLoadConfig, savedLaunch;

        before(function (done) {
            window.DE = window.DE || {};
            DE.Controllers = DE.Controllers || {};
            require(['documenteditor/forms/app/controller/Plugins'], function () { done(); }, done);
        });

        beforeEach(function () {
            savedAsc = window.Asc;
            window.Asc = window.Asc || {};
            savedType = Asc.PluginType;
            Asc.PluginType = {getType: function () { return 0; }, System: 1};
            savedLoadConfig = Common.Utils.loadConfig;
            Common.Utils.loadConfig = function () {};
            savedLaunch = Common.Controllers.LaunchController;
            Common.Controllers.LaunchController = {isScriptLoaded: function () { return false; }};
            store = new Common.Collections.Plugins();
            controller = _.extend(Object.create(DE.Controllers.Plugins.prototype), {
                configPlugins: {}, serverPlugins: {}, appOptions: {lang: 'en'}, editor: 'word',
                api: {GetVersion: function () {}},
                refreshPluginsList: function () {},
                getApplication: function () { return {getCollection: function () { return store; }}; }
            });
        });

        afterEach(function () {
            Asc.PluginType = savedType;
            window.Asc = savedAsc;
            Common.Utils.loadConfig = savedLoadConfig;
            Common.Controllers.LaunchController = savedLaunch;
        });

        function plugin(guid) {
            return {guid: guid, name: guid, baseUrl: guid + '/', variations: [{url: 'index.html', isViewer: true, EditorsSupport: ['word']}]};
        }

        function merge(config) {
            store.reset();
            controller.configPlugins = {plugins: [plugin('a'), plugin('b')], config: config};
            controller.serverPlugins = {plugins: [plugin('c')], config: {autostart: ['c']}};
            controller.mergePlugins();
            return store.pluck('guid').sort();
        }

        it('leaves out the plugins listed in plugins.disable and does not start them', function () {
            assert.deepEqual(merge({autostart: ['a', 'b'], disable: ['a', 'c']}), ['b']);
            assert.deepEqual(controller.autostart, ['b']);
        });

        it('keeps every plugin for a missing or malformed disable list', function () {
            [undefined, {}, {disable: []}, {disable: 'a'}].forEach(function (config) {
                assert.deepEqual(merge(config), ['a', 'b', 'c']);
                assert.deepEqual(controller.autostart, ['c']);
            });
        });

        it('passes plugins.disable to an SDK that supports it', function () {
            var calls = [];
            controller.getPlugins = function () { return Promise.resolve([]); };
            controller.mergePlugins = function () {};
            controller.configPlugins = {config: {disable: ['a']}};
            assert.doesNotThrow(function () { controller.loadPlugins(); });
            controller.api.setPluginsDisabled = function (guids) { calls.push(guids); };
            controller.loadPlugins();
            controller.configPlugins = {config: {disable: []}};
            controller.loadPlugins();
            assert.deepEqual(calls, [['a']]);
        });
    });
});
