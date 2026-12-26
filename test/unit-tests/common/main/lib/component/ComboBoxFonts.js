/*!
 * SPDX-FileCopyrightText: Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

define(function () {
    describe('Common.UI.ComboBoxFonts list', function () {
        var KEY = 'de-settings-show-all-fonts';
        var fixture, stored, saved, combo;

        // The component reads the UI language when it loads, so load it again for each language
        var FONTS = [
            { id: 'carlito', name: 'Carlito', imgidx: 0, type: 1, specialized: false },
            { id: 'lohit', name: 'Lohit Tamil', imgidx: 1, type: 1, specialized: true },
            { id: 'ubuntu', name: 'Ubuntu', imgidx: 2, type: 1, specialized: false }
        ];

        function load(language, done, texts, fonts) {
            Common.Locale.getCurrentLanguage = function () { return language; };
            require.undef('common/main/lib/component/ComboBoxFonts');
            Common.UI.ComboBoxFonts = texts; // what Common.Locale.apply leaves there
            require(['common/main/lib/util/utils', 'common/main/lib/component/ComboBox'], function () {
                require(['common/main/lib/component/ComboBoxFonts'], function () {
                    var thumb = function () { return document.createElement('canvas'); };
                    Common.UI.ComboBoxFonts.prototype.loadSprite = function (callback) {
                        this.spriteThumbs = { width: 300, getImage: thumb };
                        callback();
                    };
                    fixture = $('<div>').appendTo(document.body);
                    combo = new Common.UI.ComboBoxFonts({ cls: 'input-group-nr', store: new Backbone.Collection(), editable: true });
                    combo.render(fixture);
                    combo.fillFonts(new Backbone.Collection(fonts || FONTS));
                    done();
                });
            });
        }

        function listed() {
            return combo.cmpEl.find('a.font-item').map(function () {
                return combo.store.findWhere({ id: this.parentNode.id }).get('name');
            }).get();
        }

        function marked() {
            return combo.cmpEl.find('li.selected').map(function () {
                return combo.store.findWhere({ id: this.id }).get('name');
            }).get();
        }

        function toggleAll() {
            combo.cmpEl.find('.show-all-fonts a').click();
        }

        beforeEach(function () {
            stored = {};
            saved = { localStorage: Common.localStorage, Desktop: Common.Controllers.Desktop, InternalSettings: Common.Utils && Common.Utils.InternalSettings,
                getCurrentLanguage: Common.Locale.getCurrentLanguage, Asc: window.Asc };
            window.Asc = _.extend({}, window.Asc);
            Common.Controllers.Desktop = { isActive: function () { return false; } };
            Common.localStorage = {
                getKeysFilter: function () { return 'de'; },
                getItem: function (name) { return stored[name] || null; },
                setItem: function (name, value) { stored[name] = value; },
                getBool: function (name) { return !!stored[name]; },
                setBool: function (name, value) { stored[name] = value; }
            };
        });

        afterEach(function () {
            fixture && fixture.remove();
            Common.localStorage = saved.localStorage;
            Common.Controllers.Desktop = saved.Desktop;
            Common.Locale.getCurrentLanguage = saved.getCurrentLanguage;
            window.Asc = saved.Asc;
            fixture = combo = null;
            if (saved.search !== undefined) history.replaceState(null, '', saved.search || location.pathname);
        });

        function type(text, full) {
            combo._input.val(text);
            combo.selectCandidate(full);
            return combo._selectedItem && combo._selectedItem.get('name');
        }

        it('leaves out fonts for other scripts in a Latin-script language, but keeps them in the store', function (done) {
            load('da', function () {
                assert.deepEqual(listed(), ['Carlito', 'Ubuntu']);
                assert.equal(combo.store.length, 3);
                assert.equal(combo.cmpEl.find('.show-all-fonts a').attr('aria-checked'), 'false');
                done();
            });
        });

        it('"Show all fonts" switches the rest on and off and is remembered', function (done) {
            load('da', function () {
                combo.cmpEl.find('.show-all-fonts a').click();
                assert.deepEqual(listed(), ['Carlito', 'Lohit Tamil', 'Ubuntu']);
                assert.equal(combo.cmpEl.find('.show-all-fonts a').attr('aria-checked'), 'true');
                assert.isTrue(stored[KEY]);
                combo.cmpEl.find('.show-all-fonts a').click();
                assert.deepEqual(listed(), ['Carlito', 'Ubuntu']);
                assert.isFalse(stored[KEY]);
                done();
            });
        });

        it('uses the translated text', function (done) {
            load('da', function () {
                assert.equal(combo.cmpEl.find('.show-all-fonts a').text(), 'Vis alle skrifttyper');
                done();
            }, { txtShowAllFonts: 'Vis alle skrifttyper' });
        });

        it('lists a recently used font for another script', function (done) {
            load('da', function () {
                combo.addItemToRecent(combo.store.findWhere({ name: 'Lohit Tamil' }));
                assert.deepEqual(listed(), ['Lohit Tamil', 'Carlito', 'Ubuntu']);
                done();
            });
        });

        ['ja', 'ru', 'sr-Cyrl'].forEach(function (language) {
            it('shows the whole list in ' + language, function (done) {
                load(language, function () {
                    assert.deepEqual(listed(), ['Carlito', 'Lohit Tamil', 'Ubuntu']);
                    assert.equal(combo.cmpEl.find('.show-all-fonts').length, 0);
                    done();
                });
            });
        });

        ['th-TH', 'bn-BD', 'km', 'my'].forEach(function (language) {
            it('asks the language from the URL, as one without a translation falls back to English: ' + language, function (done) {
                saved.search = location.search;
                history.replaceState(null, '', '?lang=' + language);
                load('en', function () {
                    assert.deepEqual(listed(), ['Carlito', 'Lohit Tamil', 'Ubuntu']);
                    done();
                });
            });
        });

        it('completes a typed name with a listed font first', function (done) {
            load('da', function () {
                assert.equal(type('Cam'), 'Cambria', 'a listed font, not the hidden math font before it');
                assert.equal(type('cambria math', true), 'Cambria Math', 'a hidden font by its whole name');
                assert.equal(type('Loh'), 'Lohit Tamil', 'a hidden font if no listed font matches');
                done();
            }, undefined, [{ id: 'math', name: 'Cambria Math', imgidx: 3, type: 1, specialized: true }].concat(FONTS)
                .concat([{ id: 'cambria', name: 'Cambria', imgidx: 4, type: 1, specialized: false }]));
        });

        it('draws the font names when typing, also if the list does not scroll', function (done) {
            load('da', function () {
                combo.cmpEl.find('.show-all-fonts a').click();
                combo.cmpEl.find('.show-all-fonts a').click();
                combo.flushVisibleFontsTiles();
                type('Ubu');
                assert.isAbove(combo.cmpEl.find('a.font-item canvas').length, 0);
                done();
            });
        });

        it('keeps a hidden font listed once the cursor has been in text with it', function (done) {
            load('da', function () {
                combo.onApiChangeFontInternal('Lohit Tamil');
                assert.deepEqual(listed(), ['Carlito', 'Lohit Tamil', 'Ubuntu']);
                assert.equal(combo.getRawValue(), 'Lohit Tamil');
                done();
            });
        });

        it('keeps a hidden font listed if the cursor was in it while all fonts were shown', function (done) {
            load('da', function () {
                toggleAll();
                combo.onApiChangeFontInternal('Lohit Tamil');
                combo.onApiChangeFontInternal('Ubuntu');
                toggleAll();
                assert.deepEqual(listed(), ['Carlito', 'Lohit Tamil', 'Ubuntu']);
                done();
            });
        });

        it('keeps a hidden font listed after it has left the recent fonts', function (done) {
            load('da', function () {
                combo.addItemToRecent(combo.store.findWhere({ name: 'Lohit Tamil' }));
                combo.setRawValue('Lohit Tamil');
                combo.onApiChangeFontInternal('Lohit Tamil');
                assert.deepEqual(listed(), ['Lohit Tamil', 'Carlito', 'Lohit Tamil', 'Ubuntu']);
                combo.store.remove(combo.store.at(0));
                assert.deepEqual(listed(), ['Carlito', 'Lohit Tamil', 'Ubuntu']);
                done();
            });
        });

        it('"Show all fonts" keeps the mark on the font at the cursor', function (done) {
            load('da', function () {
                type('Carlito', true);
                combo.onApiChangeFontInternal('Ubuntu');
                toggleAll();
                assert.deepEqual(marked(), ['Ubuntu'], 'not on the font chosen before');
                toggleAll();
                assert.deepEqual(marked(), ['Ubuntu']);
                done();
            });
        });
    });
});
