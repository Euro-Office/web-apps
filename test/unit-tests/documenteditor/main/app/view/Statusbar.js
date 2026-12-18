/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// The word count code only needs these modules to exist; nothing else in the test page loads them.
window.DE = window.DE || {};
DE.Views = DE.Views || {};
DE.Models = DE.Models || {};
define('tip', [], function () {});
define('common/main/lib/component/Window', [], function () {});
define('common/main/lib/component/InputField', [], function () {});
define('documenteditor/main/app/model/Pages', [], function () {});

define([
    'documenteditor/main/app/view/WordCountOptions',
    'documenteditor/main/app/view/Statusbar'
], function () {
    var previousStorage, storage;

    function stubStorage() {
        storage = {};
        previousStorage = Common.localStorage;
        Common.localStorage = {
            getBool: function (key, def) { return key in storage ? storage[key] : def; },
            setBool: function (key, value) { storage[key] = value; }
        };
    }

    function restoreStorage() {
        Common.localStorage = previousStorage;
    }

    describe('DE.Views.WordCountOptions', function () {
        beforeEach(stubStorage);
        afterEach(restoreStorage);

        it('reads every option as off when nothing is stored', function () {
            assert.deepEqual(DE.Views.WordCountOptions.get(),
                {includeHdrFtr: false, includeComments: false, dashSeparatesWords: false});
        });

        it('keeps each option under its own storage key', function () {
            DE.Views.WordCountOptions.set('includeHdrFtr', true);
            DE.Views.WordCountOptions.set('includeComments', true);
            DE.Views.WordCountOptions.set('dashSeparatesWords', true);

            assert.deepEqual(storage, {
                'de-settings-count-hdrftr': true,
                'de-settings-count-comments': true,
                'de-settings-count-dashes': true
            });
        });

        it('gives back what was stored', function () {
            DE.Views.WordCountOptions.set('includeComments', true);

            assert.isTrue(DE.Views.WordCountOptions.isChecked('includeComments'));
            assert.isFalse(DE.Views.WordCountOptions.isChecked('includeHdrFtr'));
            assert.deepEqual(DE.Views.WordCountOptions.get(),
                {includeHdrFtr: false, includeComments: true, dashSeparatesWords: false});
        });

        it('ignores an unknown option', function () {
            DE.Views.WordCountOptions.set('noSuchOption', true);

            assert.deepEqual(storage, {});
            assert.isFalse(DE.Views.WordCountOptions.isChecked('noSuchOption'));
        });
    });

    describe('DE.Views.Statusbar word count', function () {
        var view, calls;

        // the rows the view itself uses, so a change to them is tested too
        var rows = DE.Views.Statusbar.prototype.docInfoRowList;

        function menuItem(visible) {
            return {
                options: {value: 0},
                visible: visible,
                rendered: 0,
                isVisible: function () { return this.visible; },
                setVisible: function (state) { this.visible = state; },
                template: function () { this.rendered++; return ''; }
            };
        }

        // a CDocInfoProp with a getter for each given value
        function docInfo(values) {
            var obj = {};
            _.each(values, function (value, getter) {
                obj[getter] = function () { return value; };
            });
            return obj;
        }

        beforeEach(function () {
            stubStorage();
            calls = [];
            view = Object.create(DE.Views.Statusbar.prototype);
            view.docInfoRows = rows;
            view.timerDocInfo = 'running';
            view.btnDocInfo = {
                menu: {
                    items: rows.map(function (row) { return menuItem(!row.optional); })
                        .concat([menuItem(true), menuItem(true)]),
                    isVisible: function () { return true; },
                    alignPosition: function () { calls.push(['alignPosition']); }
                }
            };
            view.api = {
                stopGetDocInfo: function () { calls.push(['stopGetDocInfo']); },
                startGetDocInfo: function (options) { calls.push(['startGetDocInfo', options]); },
                asc_GetSelectionDocInfo: function (options) { calls.push(['asc_GetSelectionDocInfo', options]); return null; }
            };
        });

        afterEach(restoreStorage);

        it('stores a switched option and restarts the count with it', function () {
            view.onCountOptionToggle({value: 'includeComments'}, true);

            var options = {includeHdrFtr: false, includeComments: true, dashSeparatesWords: false};
            assert.isTrue(storage['de-settings-count-comments']);
            assert.deepEqual(calls, [
                ['stopGetDocInfo'],
                ['asc_GetSelectionDocInfo', options],
                ['startGetDocInfo', options]
            ]);
        });

        it('asks for the stored options when the menu opens', function () {
            storage['de-settings-count-hdrftr'] = true;
            storage['de-settings-count-dashes'] = true;

            view.onDocInfoShow();

            assert.deepEqual(calls[calls.length - 1],
                ['startGetDocInfo', {includeHdrFtr: true, includeComments: false, dashSeparatesWords: true}]);
        });

        it('hides the tracked-change rows when sdkjs has no counter for them', function () {
            var items = view.btnDocInfo.menu.items;
            // shown, so the test proves the count hides them and not only the initial state
            items[5].visible = items[6].visible = true;

            view.onDocInfo(docInfo({get_PageCount: 2, get_ParagraphCount: 5, get_WordsCount: 40,
                get_SymbolsCount: 200, get_SymbolsWSCount: 240}));

            assert.deepEqual(items.slice(0, 5).map(function (item) { return item.options.value; }), [2, 5, 40, 200, 240]);
            assert.isFalse(items[5].visible, 'inserted words hidden');
            assert.isFalse(items[6].visible, 'deleted words hidden');
        });

        it('shows the tracked-change rows once sdkjs counts them', function () {
            var items = view.btnDocInfo.menu.items;

            view.onDocInfo(docInfo({get_PageCount: 1, get_ParagraphCount: 1, get_WordsCount: 10,
                get_SymbolsCount: 50, get_SymbolsWSCount: 60, get_AddedWordsCount: 3, get_DeletedWordsCount: 0}));

            assert.isTrue(items[5].visible, 'inserted words shown');
            assert.isTrue(items[6].visible, 'deleted words shown');
            assert.strictEqual(items[5].options.value, 3);
            assert.strictEqual(items[6].options.value, 0);
        });

        it('places the open menu again when rows are shown or hidden, and only then', function () {
            var counts = docInfo({get_PageCount: 1, get_ParagraphCount: 1, get_WordsCount: 10,
                get_SymbolsCount: 50, get_SymbolsWSCount: 60, get_AddedWordsCount: 3, get_DeletedWordsCount: 0});

            view.onDocInfo(counts);
            assert.deepEqual(calls, [['alignPosition']], 'the menu grew by two rows');

            calls = [];
            view.onDocInfo(counts);
            assert.deepEqual(calls, [], 'nothing changed');
        });

        it('fills every statistic row and leaves the options alone', function () {
            var items = view.btnDocInfo.menu.items;

            view.fillDocInfo();

            assert.deepEqual(items.map(function (item) { return item.rendered; }), [1, 1, 1, 1, 1, 1, 1, 0, 0]);
        });

        it('fills a statistic row added later without other changes', function () {
            view.docInfoRows = rows.concat([{getter: 'get_LinesCount'}]);
            var items = view.btnDocInfo.menu.items;

            view.fillDocInfo();

            assert.deepEqual(items.map(function (item) { return item.rendered; }), [1, 1, 1, 1, 1, 1, 1, 1, 0]);
        });
    });
});
