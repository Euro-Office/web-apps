/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// The controller only needs the view module to exist; the panel is a plain object below.
window.DE = window.DE || {};
DE.Controllers = DE.Controllers || {};
DE.Views = DE.Views || {};
define('documenteditor/main/app/view/ChangesPane', [], function () {});

define([
    'common/main/lib/util/utils',
    'documenteditor/main/app/controller/ChangesPane'
], function () {
    describe('DE.Controllers.ChangesPane', function () {
        var controller, calls, warnings, documentChanges, previousWarning;

        // a tracked change as the document gives it
        function change(user, opts) {
            opts = opts || {};
            return {
                user: user,
                get_UserName: function () { return user; },
                get_Type: function () { return opts.type || 1; },
                get_DateTime: function () { return opts.date || 1000; },
                get_Value: function () { return opts.value !== undefined ? opts.value : 'text'; },
                get_LockUserId: function () { return opts.lockUser || null; },
                editable: opts.editable !== false
            };
        }

        // the list entry of the review controller (readSDKChange)
        function model(attrs) {
            return new Backbone.Model(_.extend({editable: true, lock: false, hint: false}, attrs));
        }

        var panel = {
            txtCount: '{0} changes',
            txtCountOne: '1 change',
            txtCountOf: '{0} of {1} changes',
            txtCountOfOne: '{0} of 1 change',
            txtConfirmAll: 'Accept all {0} changes shown?',
            txtConfirmRejectAll: 'Reject all {0} changes shown?',
            txtConfirmOne: 'Accept the change shown?',
            txtConfirmRejectOne: 'Reject the change shown?',
            txtLockedOne: 'locked',
            changesList: {store: {indexOf: function () { return 0; }}, dataViewItems: []}
        };

        beforeEach(function () {
            calls = [];
            warnings = [];
            documentChanges = [];
            previousWarning = Common.UI.warning;
            Common.UI.warning = function (opts) { warnings.push(opts.msg); };

            controller = Object.create(DE.Controllers.ChangesPane.prototype);
            controller._author = null;
            controller._state = {disabled: false, lostConnect: false, docProtection: {}};
            controller.mode = {canReview: true, isReviewOnly: false};
            controller.panel = panel;
            controller.updateList = function () { calls.push(['updateList']); };
            controller.getApplication = function () {
                return {
                    getController: function (name) {
                        return name === 'Common.Controllers.ReviewChanges' ? {
                            readSDKChange: function (changes) {
                                return _.map(changes, function (c) {
                                    return model({editable: c.editable, lock: c.get_LockUserId() !== null});
                                });
                            }
                        } : null;
                    }
                };
            };
            controller.api = {
                asc_GetRevisionChangesInOrder: function () { return documentChanges.slice(); },
                asc_AcceptAllChanges: function () { calls.push(['acceptAll']); documentChanges = []; },
                asc_RejectAllChanges: function () { calls.push(['rejectAll']); documentChanges = []; },
                asc_AcceptRevisionChangesOfUser: function (name) { calls.push(['acceptOfUser', name]); return 1; },
                asc_RejectRevisionChangesOfUser: function (name) { calls.push(['rejectOfUser', name]); return 1; },
                asc_AcceptChanges: function (c) { calls.push(['accept', c.user]); },
                asc_RejectChanges: function (c) { calls.push(['reject', c.user]); },
                asc_SelectRevisionChange: function (c) { calls.push(['select', c.user]); }
            };
        });

        afterEach(function () {
            Common.UI.warning = previousWarning;
        });

        describe('rights, as the Review tab and the change balloon', function () {
            it('accept and reject for a user with the review right', function () {
                assert.deepEqual(controller.getRights(), {review: true, remove: false});
            });

            it('nothing without the review right (review: false)', function () {
                controller.mode.canReview = false;
                assert.deepEqual(controller.getRights(), {review: false, remove: false});
            });

            it('only delete in review-only mode, by permission or by document protection', function () {
                controller.mode.isReviewOnly = true;
                assert.deepEqual(controller.getRights(), {review: false, remove: true});

                controller.mode.isReviewOnly = false;
                controller._state.docProtection = {isReviewOnly: true};
                assert.deepEqual(controller.getRights(), {review: false, remove: true});
            });

            it('nothing while editing is disabled, the connection is lost or the document is protected', function () {
                var locks = [
                    function () { controller._state.disabled = true; },
                    function () { controller._state.lostConnect = true; },
                    function () { controller._state.docProtection = {isReadOnly: true}; },
                    function () { controller._state.docProtection = {isFormsOnly: true}; },
                    function () { controller._state.docProtection = {isCommentsOnly: true}; }
                ];
                _.each(locks, function (lock, index) {
                    controller._state = {disabled: false, lostConnect: false, docProtection: {}};
                    controller.mode.isReviewOnly = false;
                    lock();
                    assert.deepEqual(controller.getRights(), {review: false, remove: false}, 'lock ' + index);
                    controller.mode.isReviewOnly = true;
                    assert.deepEqual(controller.getRights(), {review: false, remove: false}, 'lock ' + index + ', review-only');
                });
            });
        });

        describe('buttons of one change', function () {
            var full = {review: true, remove: false},
                reviewOnly = {review: false, remove: true},
                none = {review: false, remove: false};

            it('accept and reject for an editable change', function () {
                assert.strictEqual(controller.getChangeAction(model(), full), 'review');
            });

            it('only delete for the own change in review-only mode', function () {
                assert.strictEqual(controller.getChangeAction(model(), reviewOnly), 'delete');
                assert.strictEqual(controller.getChangeAction(model({editable: false}), reviewOnly), '', 'not the own change');
            });

            it('none for a change that is not editable, locked or shown as a hint, or without rights', function () {
                assert.strictEqual(controller.getChangeAction(model({editable: false}), full), '');
                assert.strictEqual(controller.getChangeAction(model({lock: true}), full), '');
                assert.strictEqual(controller.getChangeAction(model({hint: true}), full), '');
                assert.strictEqual(controller.getChangeAction(model(), none), '');
            });
        });

        describe('accept / reject all shown', function () {
            var full = {review: true, remove: false};

            it('only when every change shown may be accepted, not just one', function () {
                assert.isTrue(controller.canProcessAll([model(), model()], full));
                assert.isFalse(controller.canProcessAll([model(), model({editable: false})], full), 'one of another review group');
                assert.isFalse(controller.canProcessAll([model(), model({lock: true})], full), 'one locked');
                assert.isFalse(controller.canProcessAll([], full), 'nothing shown');
                assert.isFalse(controller.canProcessAll([model()], {review: false, remove: true}), 'review-only');
            });

            it('does not accept all when one change may not be edited', function () {
                documentChanges = [change('Anna'), change('Bernd', {editable: false})];
                assert.strictEqual(controller.processAllShown(true), 0);
                assert.deepEqual(calls, []);
            });

            it('does not accept all in review-only mode, even with only own changes', function () {
                controller.mode.isReviewOnly = true;
                documentChanges = [change('Anna'), change('Anna')];
                assert.strictEqual(controller.processAllShown(true), 0);
                assert.deepEqual(calls, []);
            });

            it('says locked when a change is locked by someone else', function () {
                documentChanges = [change('Anna'), change('Bernd', {lockUser: 'uid-2'})];
                assert.strictEqual(controller.processAllShown(false), -1);
                assert.deepEqual(calls, []);
            });

            it('accepts all with all authors and counts what went away', function () {
                documentChanges = [change('Anna'), change('Bernd')];
                assert.strictEqual(controller.processAllShown(true), 2);
                assert.deepEqual(calls, [['acceptAll']]);
            });

            it('says locked when accept all changed nothing', function () {
                documentChanges = [change('Anna'), change('Bernd')];
                controller.api.asc_AcceptAllChanges = function () { calls.push(['acceptAll']); };
                assert.strictEqual(controller.processAllShown(true), -1);
            });

            it('offers no accept all for all authors with review groups, but still for one author', function () {
                controller.mode.canUseReviewPermissions = true;
                documentChanges = [change('Anna'), change('Bernd')];
                assert.isFalse(controller.canProcessAll([model(), model()], full), 'all authors');
                assert.strictEqual(controller.processAllShown(true), 0);
                assert.deepEqual(calls, []);

                controller._author = 'Anna';
                assert.isTrue(controller.canProcessAll([model()], full), 'one author');
            });

            it('uses the call by author with an author chosen, also for an author without a name', function () {
                documentChanges = [change('Anna'), change('', {editable: true}), change('Bernd', {editable: false})];
                controller._author = '';
                assert.strictEqual(controller.processAllShown(false), 1);
                assert.deepEqual(calls, [['rejectOfUser', '']]);
            });
        });

        describe('one change', function () {
            function click(c, action) {
                var target = $('<button class="changespane-action" data-action="' + action + '"></button>')[0];
                controller.onItemClick(null, null, new Backbone.Model({changedata: c}), {target: target});
            }

            it('a reviewer in review-only mode cannot accept their own change', function () {
                controller.mode.isReviewOnly = true;
                click(change('Anna'), 'accept');
                assert.notDeepInclude(calls, ['accept', 'Anna']);
            });

            it('a reviewer in review-only mode deletes their own change', function () {
                controller.mode.isReviewOnly = true;
                click(change('Anna'), 'delete');
                assert.deepInclude(calls, ['reject', 'Anna']);
            });

            it('a change locked since the list was drawn is not accepted', function () {
                click(change('Anna', {lockUser: 'uid-2'}), 'accept');
                assert.notDeepInclude(calls, ['accept', 'Anna']);
                assert.deepEqual(warnings, ['locked']);
            });

            it('a click on the change itself goes to it, also without rights', function () {
                controller.mode.canReview = false;
                controller.onItemClick(null, null, new Backbone.Model({changedata: change('Anna')}), {target: $('<div></div>')[0]});
                assert.deepEqual(calls, [['select', 'Anna']]);
            });
        });

        describe('list', function () {
            it('counts authors with names such as "constructor"', function () {
                var authors = controller.countAuthors([change('constructor'), change('__proto__'), change('toString'), change('constructor')]);
                assert.strictEqual(authors['constructor'], 2);
                assert.strictEqual(authors['__proto__'], 1);
                assert.strictEqual(authors['toString'], 1);
                assert.sameMembers(_.keys(authors), ['constructor', '__proto__', 'toString']);
            });

            it('the key of a change has the lock, and no JSON of a value that is not a text', function () {
                var free = controller.getChangeKey(change('Anna')),
                    locked = controller.getChangeKey(change('Anna', {lockUser: 'uid-2'}));
                assert.notEqual(free, locked);
                assert.notEqual(controller.getChangeKey(change('Anna', {value: 'a'})), controller.getChangeKey(change('Anna', {value: 'b'})));
                var circular = {};
                circular.self = circular;
                assert.isString(controller.getChangeKey(change('Anna', {value: circular})));
            });

            it('says "1 change", not "1 changes"', function () {
                assert.strictEqual(controller.getCountText(panel, 1, 1, false), '1 change');
                assert.strictEqual(controller.getCountText(panel, 3, 3, false), '3 changes');
                assert.strictEqual(controller.getCountText(panel, 0, 0, false), '0 changes');
                assert.strictEqual(controller.getCountText(panel, 1, 1, true), '1 of 1 change');
                assert.strictEqual(controller.getCountText(panel, 1, 4, true), '1 of 4 changes');
            });

            it('asks about "the change shown" for one change', function () {
                assert.strictEqual(controller.getConfirmText(panel, true, 1), 'Accept the change shown?');
                assert.strictEqual(controller.getConfirmText(panel, false, 1), 'Reject the change shown?');
                assert.strictEqual(controller.getConfirmText(panel, true, 5), 'Accept all 5 changes shown?');
            });
        });
    });
});
