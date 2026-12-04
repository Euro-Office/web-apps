/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// The controllers only need their models, collections and views to exist; the tests below
// build the few pieces they use by hand.
define('common/main/lib/model/Comment', [], function () {});
define('common/main/lib/collection/Comments', [], function () {});
define('common/main/lib/view/Comments', [], function () {});
define('common/main/lib/view/ReviewPopover', [], function () {});
define('common/main/lib/model/ReviewChange', [], function () {});
define('common/main/lib/collection/ReviewChanges', [], function () {});
define('common/main/lib/view/ReviewChanges', [], function () {});

define([
    'common/main/lib/controller/Comments',
    'common/main/lib/controller/ReviewChanges'
], function () {
    describe('Common.Controllers.Comments list mode', function () {
        var controller, storage, settings, triggered, previousStorage, previousSettings, sortItems;

        function editMode() {
            return {canCoAuthoring: true, canComments: true, canViewComments: true};
        }

        function viewMode() {
            // view mode: comments can be read but not added, so there is no Show comments menu
            return {canCoAuthoring: true, canComments: false, canViewComments: true};
        }

        function comment(uid, attrs) {
            return new Backbone.Model(_.extend({uid: uid, hide: false, filtered: false}, attrs));
        }

        function onShowList() { triggered.push('comments:showlist'); }

        beforeEach(function () {
            storage = {};
            settings = {};
            triggered = [];
            previousStorage = Common.localStorage;
            Common.localStorage = {
                getItem: function (key) { return storage[key] !== undefined ? storage[key] : null; },
                setItem: function (key, value) { storage[key] = value; }
            };
            Common.Utils = Common.Utils || {};
            previousSettings = Common.Utils.InternalSettings;
            Common.Utils.InternalSettings = {
                get: function (key) { return settings[key]; },
                set: function (key, value) { settings[key] = value; }
            };
            Common.NotificationCenter.on('comments:showlist', onShowList);

            sortItems = ['date-desc', 'date-asc', 'position-asc', 'position-desc'].map(function (value) {
                return {
                    value: value, toggleGroup: 'sortcomments', checked: false,
                    setChecked: function (state) { this.checked = state; }
                };
            });

            controller = Object.create(Common.Controllers.Comments.prototype);
            _.extend(controller, {
                appPrefix: 'de-',
                mode: editMode(),
                viewmode: false,
                uids: [],
                collection: new Backbone.Collection(),
                view: {buttonSort: {menu: {items: sortItems}}},
                updateComments: function () { this.collection.comparator && this.collection.sort(); }
            });
        });

        afterEach(function () {
            Common.NotificationCenter.off('comments:showlist', onShowList);
            Common.localStorage = previousStorage;
            Common.Utils.InternalSettings = previousSettings;
        });

        describe('isCommentsListMode', function () {
            it('is on when List is chosen and the Show comments menu exists', function () {
                settings['de-settings-comments-display'] = 'list';
                assert.isTrue(controller.isCommentsListMode());
            });

            it('is off when Contextual is chosen', function () {
                settings['de-settings-comments-display'] = 'contextual';
                assert.isFalse(controller.isCommentsListMode());
            });

            it('ignores a stored List choice in view mode, where the menu does not exist', function () {
                settings['de-settings-comments-display'] = 'list';
                controller.mode = viewMode();
                assert.isFalse(controller.isCommentsListMode());
            });

            it('ignores a stored List choice without co-authoring', function () {
                settings['de-settings-comments-display'] = 'list';
                controller.mode.canCoAuthoring = false;
                assert.isFalse(controller.isCommentsListMode());
            });

            it('stays on while editing is disabled for a while (the menu is only locked)', function () {
                settings['de-settings-comments-display'] = 'list';
                controller.viewmode = true;
                controller.prevcanComments = true;
                controller.mode.canComments = false;
                assert.isTrue(controller.isCommentsListMode());
            });

            it('reads the setting with the app prefix', function () {
                settings['de-settings-comments-display'] = 'list';
                controller.appPrefix = 'pe-';
                assert.isFalse(controller.isCommentsListMode());
                settings['pe-settings-comments-display'] = 'list';
                assert.isTrue(controller.isCommentsListMode());
            });
        });

        describe('onApiShowComment', function () {
            var popoverAsked;

            beforeEach(function () {
                popoverAsked = 0;
                controller.getPopover = function () { popoverAsked++; return undefined; };
                settings['de-settings-comments-display'] = 'list';
            });

            it('shows the comment in the side panel instead of the popover', function () {
                controller.collection.add(comment('c1'));

                controller.onApiShowComment(['c1'], 0, 0, 0, {}, false);

                assert.deepEqual(triggered, ['comments:showlist']);
                assert.equal(controller.listActiveUid, 'c1');
                assert.equal(popoverAsked, 0, 'popover not used');
            });

            it('falls back to the popover for a comment the panel filter hides', function () {
                controller.collection.add(comment('c1', {filtered: true}));

                controller.onApiShowComment(['c1'], 0, 0, 0, {}, false);

                assert.deepEqual(triggered, [], 'list not opened');
                assert.isUndefined(controller.listActiveUid);
                assert.equal(popoverAsked, 1, 'popover used');
            });

            it('prefers a comment shown in the list over a filtered one at the same place', function () {
                controller.collection.add([comment('c1', {filtered: true}), comment('c2')]);

                controller.onApiShowComment(['c1', 'c2'], 0, 0, 0, {}, false);

                assert.equal(controller.listActiveUid, 'c2');
                assert.equal(popoverAsked, 0);
            });

            it('shows nothing for a hidden comment', function () {
                controller.collection.add(comment('c1', {hide: true}));

                controller.onApiShowComment(['c1'], 0, 0, 0, {}, false);

                assert.deepEqual(triggered, []);
                assert.equal(popoverAsked, 0);
            });

            it('does not show hover hints in list mode', function () {
                controller.collection.add(comment('c1'));

                controller.onApiShowComment(['c1'], 0, 0, 0, {}, true);

                assert.deepEqual(triggered, []);
                assert.equal(popoverAsked, 0);
            });

            it('uses the popover in view mode even with List stored', function () {
                controller.mode = viewMode();
                controller.collection.add(comment('c1'));

                controller.onApiShowComment(['c1'], 0, 0, 0, {}, false);

                assert.deepEqual(triggered, []);
                assert.equal(popoverAsked, 1);
            });
        });

        describe('onApiUpdateCommentPosition', function () {
            var calls, popover;

            beforeEach(function () {
                calls = [];
                popover = {
                    visible: false,
                    isVisible: function () { return this.visible; },
                    saveText: function () { calls.push('saveText'); },
                    hideTips: function () {},
                    hide: function () { calls.push('hide'); }
                };
                controller.getPopover = function () { return popover; };
                settings['de-settings-comments-display'] = 'list';
            });

            it('does nothing in list mode when no popover is open', function () {
                controller.onApiUpdateCommentPosition(['c1'], 0, -1);
                assert.deepEqual(calls, []);
            });

            it('moves a popover that is open in list mode (filtered or new comment)', function () {
                popover.visible = true;
                controller.onApiUpdateCommentPosition(['c1'], 0, -1);
                assert.deepEqual(calls, ['saveText', 'hide']);
            });
        });

        describe('new comment', function () {
            var calls, data;

            beforeEach(function () {
                calls = [];
                data = {asc_getQuoteText: function () { return 'quoted'; }};
                controller.showPopover = true;
                controller.readSDKComment = function (id) { return comment(id); };
                controller.api = {
                    asc_selectComment: function (id) { calls.push(['select', id]); },
                    asc_showComment: function (id, hint) { calls.push(['show', id, hint]); }
                };
            });

            it('is highlighted in the side panel in list mode', function () {
                settings['de-settings-comments-display'] = 'list';

                controller.onApiAddComment('c1', data);

                assert.equal(controller.listActiveUid, 'c1');
                assert.deepEqual(triggered, ['comments:showlist']);
                assert.deepEqual(calls, [['select', 'c1']], 'no popover hint');
            });

            it('is shown in the popover in contextual mode', function () {
                controller.onApiAddComment('c1', data);

                assert.isUndefined(controller.listActiveUid);
                assert.deepEqual(calls, [['select', 'c1'], ['show', 'c1', true]]);
            });
        });

        describe('sort while the list is shown', function () {
            function order() {
                return controller.collection.pluck('uid');
            }

            function checkedSort() {
                return _.findWhere(sortItems, {checked: true}).value;
            }

            beforeEach(function () {
                storage['de-comments-sort'] = 'date-desc';
                controller.setComparator();
                controller.getPopover = function () { return undefined; };
                controller.collection.add([
                    // position order p1, p2, p3; newest first p2, p1, p3
                    comment('p3', {position: 3, time: 100}),
                    comment('p1', {position: 1, time: 200}),
                    comment('p2', {position: 2, time: 300})
                ]);
            });

            it('sorts by position when List is chosen without saving that sort', function () {
                assert.deepEqual(order(), ['p2', 'p1', 'p3'], 'newest first before');

                controller.onCommentsDisplay('list');

                assert.deepEqual(order(), ['p1', 'p2', 'p3']);
                assert.equal(controller.getComparator(), 'position-asc');
                assert.equal(checkedSort(), 'position-asc');
                assert.equal(storage['de-comments-sort'], 'date-desc', 'saved sort untouched');
            });

            it('brings the saved sort back when Contextual is chosen again', function () {
                controller.onCommentsDisplay('list');
                controller.onCommentsDisplay('contextual');

                assert.deepEqual(order(), ['p2', 'p1', 'p3']);
                assert.equal(controller.getComparator(), 'date-desc');
                assert.equal(checkedSort(), 'date-desc');
                assert.equal(storage['de-comments-sort'], 'date-desc');
            });

            it('keeps a sort picked in the panel menu while the list is shown', function () {
                controller.onCommentsDisplay('list');
                controller.onSortComments('date-asc');
                controller.onCommentsDisplay('contextual');

                assert.equal(controller.getComparator(), 'date-asc');
                assert.equal(storage['de-comments-sort'], 'date-asc', 'panel choice is saved');
                assert.deepEqual(order(), ['p3', 'p1', 'p2']);
            });

            it('leaves a position sort the user already had alone', function () {
                storage['de-comments-sort'] = 'position-desc';
                controller.setComparator();

                controller.onCommentsDisplay('list');
                controller.onCommentsDisplay('contextual');

                assert.equal(controller.getComparator(), 'position-desc');
                assert.equal(storage['de-comments-sort'], 'position-desc');
            });
        });
    });

    describe('Common.Controllers.ReviewChanges comments display', function () {
        var controller, storage, settings, received, previousStorage, previousSettings;

        function onDisplay(value) { received.push(value); }

        beforeEach(function () {
            storage = {};
            settings = {};
            received = [];
            previousStorage = Common.localStorage;
            Common.localStorage = {setItem: function (key, value) { storage[key] = value; }};
            Common.Utils = Common.Utils || {};
            previousSettings = Common.Utils.InternalSettings;
            Common.Utils.InternalSettings = {set: function (key, value) { settings[key] = value; }};
            Common.NotificationCenter.on('comments:display', onDisplay);

            controller = Object.create(Common.Controllers.ReviewChanges.prototype);
            controller.appPrefix = 'de-';
            controller.view = {};
        });

        afterEach(function () {
            Common.NotificationCenter.off('comments:display', onDisplay);
            Common.localStorage = previousStorage;
            Common.Utils.InternalSettings = previousSettings;
        });

        it('saves the choice for the next document and tells the other controllers', function () {
            controller.onCommentsDisplay('list');

            assert.deepEqual(storage, {'de-settings-comments-display': 'list'});
            assert.deepEqual(settings, {'de-settings-comments-display': 'list'});
            assert.deepEqual(received, ['list']);
        });

        it('saves Contextual the same way', function () {
            controller.onCommentsDisplay('list');
            controller.onCommentsDisplay('contextual');

            assert.equal(storage['de-settings-comments-display'], 'contextual');
            assert.equal(settings['de-settings-comments-display'], 'contextual');
            assert.deepEqual(received, ['list', 'contextual']);
        });
    });
});
