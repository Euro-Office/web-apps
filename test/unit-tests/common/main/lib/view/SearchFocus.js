/*
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 *  SearchFocus.js
 *
 *  Unit test: the search bar and the search panel take the focus at once.
 *  Keys pressed before that go to the document, so Ctrl+F and then Ctrl+V
 *  would paste over the selected cell.
 */

define('test/search-focus-stub/empty', [], function() {});

require.config({
    paths: {text: '../vendor/requirejs-text/text'},
    map: {
        'common/main/lib/component/InputField': {
            'common/main/lib/component/Tooltip': 'test/search-focus-stub/empty'
        }
    }
});

define([
    'backbone',
    'common/main/lib/view/SearchBar',
    'common/main/lib/view/SearchPanel'
], function() {
    var expect = require('chai').expect;

    var views = {
        'Common.UI.SearchBar': function(box) {
            Common.UI.SearchBar.prototype.focus.call({inputSearch: box.find('input')});
        },
        'Common.Views.SearchPanel': function(box) {
            Common.Views.SearchPanel.prototype.focus.call({inputText: {$el: box}}, 'search');
        }
    };

    Object.keys(views).forEach(function(name) {
        describe(name + ' focus', function() {
            var box, grid, input;

            beforeEach(function() {
                grid = $('<textarea></textarea>').appendTo('body');
                box = $('<div><input type="search" value="old"></div>').appendTo('body');
                input = box.find('input')[0];
                grid[0].focus();
            });

            afterEach(function() {
                box.remove();
                grid.remove();
            });

            it('moves to the input at once and selects its text', function() {
                views[name](box);
                expect(document.activeElement).to.equal(input);
                expect(input.selectionStart).to.equal(0);
                expect(input.selectionEnd).to.equal(3);
            });

            it('does not select text typed right after it', function(done) {
                views[name](box);
                input.value = 'new';
                input.setSelectionRange(3, 3);
                setTimeout(function() {
                    expect(input.selectionStart).to.equal(3);
                    done();
                }, 50);
            });

            it('returns to the input when something else takes it', function(done) {
                views[name](box);
                grid[0].focus();
                setTimeout(function() {
                    expect(document.activeElement).to.equal(input);
                    done();
                }, 50);
            });
        });
    });
});
