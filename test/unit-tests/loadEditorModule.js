/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Loads an app module on its own: the modules in `unused` are replaced by an
// empty one, but only for this module, so other suites still get the real ones.
define([], function () {
    define('test/empty-module', [], function () { return {}; });

    var load = function (id, unused) {
        var map = {};
        unused.forEach(function (dep) { map[dep] = 'test/empty-module'; });
        require.config({map: {[id]: map}});
        Backbone.Controller = Backbone.Controller || {extend: Backbone.Model.extend};
        return new Promise(function (resolve, reject) { require([id], resolve, reject); });
    };

    // what the controllers of the editors pull in to start the application
    var bootstrap = function (dir) {
        return ['core', 'irregularstack'].concat([
            'component/LoadMask', 'component/RadioBox', 'component/Tooltip', 'component/TreeView', 'component/Window',
            'collection/TextArt',
            'controller/ExternalUsers', 'controller/FocusManager', 'controller/Fonts', 'controller/HintManager',
            'controller/LaunchController', 'controller/LayoutManager',
            'util/LanguageInfo', 'util/LocalStorage', 'util/Shortcuts', 'util/SmartPicker',
            'view/Header', 'view/OpenDialog', 'view/SearchBar', 'view/SmartPickerMenu', 'view/UserNameDialog'
        ].map(function (id) { return 'common/main/lib/' + id; }), [
            'collection/ConditionalFormatIcons', 'collection/EquationGroups', 'collection/ShapeGroups',
            'collection/SlideLayouts', 'collection/SlideThemes', 'collection/TableTemplates',
            'controller/Animation', 'controller/FormulaDialog', 'controller/PageLayout', 'controller/PivotTable',
            'controller/Transitions',
            'view/define', 'view/DocumentPreview', 'view/FileMenu', 'view/LeftMenu', 'view/SlideSizeSettings',
            'view/Toolbar', 'view/Viewport', 'view/ViewTab'
        ].map(function (id) { return dir + '/main/app/' + id; }));
    };

    var editors = {DE: 'documenteditor', PE: 'presentationeditor', PDFE: 'pdfeditor', SSE: 'spreadsheeteditor'};

    return {
        load: load,
        editors: Object.keys(editors),
        // resolves to the controller, e.g. loadController('DE', 'LeftMenu')
        loadController: function (editor, name) {
            window[editor] = window[editor] || {};
            window[editor].Controllers = window[editor].Controllers || {};
            return load(editors[editor] + '/main/app/controller/' + name, bootstrap(editors[editor])).then(function () {
                return window[editor].Controllers[name];
            });
        }
    };
});
