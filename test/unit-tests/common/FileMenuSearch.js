/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 *  FileMenuSearch.js
 *
 *  Unit test
 *
 *  Search is not available while the file menu is open, and closing the menu
 *  must not give it back while the connection is lost.
 */

define([
    'unit-tests/loadEditorModule',
    'common/main/lib/util/utils',
    'common/main/lib/component/Button'
], function (loader) {
    loader.editors.forEach(function (editor) {
        describe('Search with the file menu open in ' + editor, function () {
            var LeftMenu, Viewport, Main, saved, header;

            before(function () {
                saved = {enumLock: Common.enumLock, storage: Common.localStorage, desktop: Common.Controllers.Desktop, blockOperations: Common.UI.blockOperations};
                Common.enumLock = {lostConnect: 'disconnect', fileMenuOpened: 'file-menu-opened'};
                Common.localStorage = {
                    getKeysFilter: function () { return ''; },
                    setKeysFilter: function () {},
                    getItem: function () { return null; },
                    setItem: function () {},
                    setId: function () {},
                    sync: function () {}
                };
                Common.Controllers.Desktop = {isActive: function () { return false; }};
                Common.UI.blockOperations = Common.UI.blockOperations || {};
                return loader.load('common/main/lib/view/Header', ['core']).then(function () {
                    return Promise.all(['LeftMenu', 'Viewport', 'Main'].map(function (name) {
                        return loader.loadController(editor, name);
                    }));
                }).then(function (controllers) {
                    LeftMenu = controllers[0];
                    Viewport = controllers[1];
                    Main = controllers[2];
                });
            });

            after(function () {
                Common.enumLock = saved.enumLock;
                Common.localStorage = saved.storage;
                Common.Controllers.Desktop = saved.desktop;
                Common.UI.blockOperations = saved.blockOperations;
            });

            beforeEach(function () {
                var events = Common.NotificationCenter.on;
                Common.NotificationCenter.on = function () {};
                try {
                    header = new Common.Views.Header({storeUsers: new Backbone.Collection()});
                } finally {
                    Common.NotificationCenter.on = events;
                }
                header.btnSearch.render($('<div>'));
                header.lockHeaderBtns = function (alias) {
                    if (alias === 'search') Common.Views.Header.prototype.lockHeaderBtns.apply(header, arguments);
                };
            });

            var fileMenu = function (state) {
                Viewport.prototype.onFileMenu.call({header: header}, state);
            };

            it('disables the search button only while the menu is open', function () {
                fileMenu('show');
                assert.isTrue(header.btnSearch.isDisabled());
                fileMenu('hide');
                assert.isFalse(header.btnSearch.isDisabled());
            });

            it('keeps the search button disabled after the menu closes without a connection', function () {
                var main = _.extend(Object.create(Main.prototype), {
                    editorConfig: {},
                    appOptions: {},
                    api: {asc_isSupportFeature: function () {}},
                    stackDisableActions: {get: function () {}, push: function () {}, pop: function () {}, length: function () { return 0; }},
                    getApplication: function () {
                        return {getController: function () { return {getView: function () { return header; }}; }};
                    }
                });
                // loadConfig looks up the header, the rest of it is not needed here
                header.setCanBack = function () { throw new Error('header is set'); };
                assert.throws(function () {
                    main.loadConfig({config: {customization: {anonymous: {request: false}}}});
                }, 'header is set');

                main.onEditingDisable(true, {header: {search: true}}, 'not-loaded');
                fileMenu('show');
                fileMenu('hide');
                assert.isTrue(header.btnSearch.isDisabled(), 'still offline');

                main.onEditingDisable(false, {header: {search: true}}, 'not-loaded');
                assert.isFalse(header.btnSearch.isDisabled(), 'online again');
            });

            it('ignores the search shortcut', function () {
                var touched = [],
                    menu = _.extend(Object.create(LeftMenu.prototype), {
                        mode: {},
                        _state: {},
                        api: {asc_GetSelectedText: function () { return ''; }},
                        leftMenu: {
                            menuFile: {isVisible: function () { return true; }, hide: function () { touched.push('hide'); }},
                            btnAbout: {toggle: function () { touched.push('about'); }},
                            btnSearchBar: {isDisabled: function () { return false; }}
                        }
                    }),
                    getController = window[editor].getController,
                    manager = Common.UI.Menu.Manager.hideAll;
                window[editor].getController = function () { return {getView: function () {}}; };
                Common.UI.Menu.Manager.hideAll = function () { touched.push('menus'); };
                menu.isSearchPanelVisible = function () { touched.push('search'); return true; };
                menu.leftMenu.panelSearch = {focus: function () {}};
                menu.leftMenu.fireEvent = function () {};
                try {
                    assert.isFalse(menu.onShortcut('search'));
                } finally {
                    window[editor].getController = getController;
                    Common.UI.Menu.Manager.hideAll = manager;
                }
                assert.deepEqual(touched, []);
            });
        });
    });
});
