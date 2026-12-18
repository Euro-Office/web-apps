/*
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
define([
    'core',
    'documenteditor/main/app/view/ChangesPane'
], function () {
    'use strict';

    // List of tracked changes in the left panel: every change with author, date and text in document order, a filter
    // by author, click to go to the change, accept or reject one change or all changes shown. The marks in the document
    // itself stay as they are.
    DE.Controllers.ChangesPane = Backbone.Controller.extend(_.extend({
        models: [],
        collections: [],
        views: [
            'ChangesPane'
        ],

        initialize: function() {
            var me = this;
            this._author = null; // null: all authors, otherwise the name of the author ('' for an author without a name)
            this._state = {
                disabled: false,        // view mode, review preview, form filling
                lostConnect: false,
                docProtection: null
            };
            // the document may send the event often while someone types with track changes on: one redraw at most
            // every 300 ms
            this.updateListDelayed = _.debounce(function() {
                me.updateList(false);
            }, 300);
            this.addListeners({
                'ChangesPane': {
                    'show': function() {
                        me.updateList(true);
                    }
                }
            });
            Common.NotificationCenter.on('protect:doclock', _.bind(this.onChangeProtectDocument, this));
        },

        onLaunch: function() {
            this.panel = this.createView('ChangesPane');
            this.panel.on('render:after', _.bind(this.onAfterRender, this));
        },

        setApi: function(api) {
            this.api = api;
            // sent by the document when tracked changes were added, removed or changed
            this.api.asc_registerCallback('asc_onRevisionChangesUpdated', _.bind(this.onRevisionChangesUpdated, this));
            this.api.asc_registerCallback('asc_onCoAuthoringDisconnect', _.bind(this.onCoAuthoringDisconnect, this));
            Common.NotificationCenter.on('api:disconnect', _.bind(this.onCoAuthoringDisconnect, this));
            return this;
        },

        setMode: function(mode) {
            this.mode = mode;
            return this;
        },

        onRevisionChangesUpdated: function() {
            this.updateListDelayed();
        },

        // view mode, review preview, form filling (called by the left menu)
        setPreviewMode: function(disabled) {
            disabled = !!disabled;
            if (this._state.disabled === disabled)
                return;
            this._state.disabled = disabled;
            this.updateList(true);
        },

        onCoAuthoringDisconnect: function() {
            this._state.lostConnect = true;
            this.updateList(true);
        },

        onChangeProtectDocument: function(props) {
            props && (this._state.docProtection = props);
            // after the review controller, whose list entries say which changes are editable
            _.defer(_.bind(this.updateList, this, true));
        },

        getDocProtection: function() {
            if (!this._state.docProtection) {
                var docprotect = this.getApplication().getController('DocProtection');
                this._state.docProtection = docprotect ? docprotect.getDocProps() : null;
            }
            return this._state.docProtection || {};
        },

        // What the user may do in the list, with the same rules as the Accept / Reject buttons of the Review tab and
        // the change balloon: nothing without the review right, while editing is disabled (view mode, review preview,
        // form filling, lost connection) or when the document is protected as read-only, forms or comments only.
        // In review-only mode (by permission or by document protection) only delete the own changes, as the balloon.
        getRights: function() {
            var mode = this.mode || {},
                protection = this.getDocProtection(),
                locked = this._state.disabled || this._state.lostConnect || protection.isReadOnly || protection.isFormsOnly || protection.isCommentsOnly,
                canAct = !!mode.canReview && !locked,
                reviewOnly = !!(mode.isReviewOnly || protection.isReviewOnly);
            return {
                review: canAct && !reviewOnly,  // accept and reject
                remove: canAct && reviewOnly    // delete the own changes
            };
        },

        // the buttons of one change: 'review' (accept and reject), 'delete' or none
        getChangeAction: function(model, rights) {
            if (!model.get('editable') || model.get('lock') || model.get('hint'))
                return '';
            return rights.review ? 'review' : (rights.remove ? 'delete' : '');
        },

        // "Accept / Reject all shown" only when the user may accept and reject every change shown: accept all and
        // the call by author do not check the author themselves
        canProcessAll: function(models, rights) {
            var me = this;
            if (this.isAllAuthorsBlocked())
                return false;
            return !!rights.review && models.length > 0 && _.every(models, function(model) {
                return me.getChangeAction(model, rights) === 'review';
            });
        },

        // With review groups the Review tab has no accept / reject all: accept all touches changes the list doesn't
        // show (moves), so "All authors" can't be checked change by change. One author is still possible
        isAllAuthorsBlocked: function() {
            return this._author === null && !!(this.mode && this.mode.canUseReviewPermissions);
        },

        // what the list compares to see whether a redraw is needed; no JSON.stringify, the value is compared only when
        // it is a text (as the document does before it sends asc_onRevisionChangesUpdated)
        getChangeKey: function(change) {
            var value = change.get_Value();
            return change.get_UserName() + '\u0001' + change.get_Type() + '\u0001' + change.get_DateTime() + '\u0001' +
                (change.get_LockUserId() || '') + '\u0001' + (typeof value === 'string' ? value : '');
        },

        // the authors with the number of their changes; no prototype, so a name such as "constructor" counts right
        countAuthors: function(changes) {
            var authors = Object.create(null);
            _.each(changes, function(change) {
                var name = change.get_UserName();
                authors[name] = (authors[name] || 0) + 1;
            });
            return authors;
        },

        getCountText: function(panel, shown, total, isFiltered) {
            var format = Common.Utils.String.format;
            if (isFiltered)
                return total === 1 ? format(panel.txtCountOfOne, shown) : format(panel.txtCountOf, shown, total);
            return total === 1 ? panel.txtCountOne : format(panel.txtCount, total);
        },

        getConfirmText: function(panel, isAccept, count) {
            if (count === 1)
                return isAccept ? panel.txtConfirmOne : panel.txtConfirmRejectOne;
            return Common.Utils.String.format(isAccept ? panel.txtConfirmAll : panel.txtConfirmRejectAll, count);
        },

        getShownChanges: function(changes) {
            var author = this._author;
            return author === null ? changes : _.filter(changes, function(c) { return c.get_UserName() === author; });
        },

        readModels: function(changes) {
            var review = this.getApplication().getController('Common.Controllers.ReviewChanges');
            return review && review.readSDKChange ? review.readSDKChange(changes) : [];
        },

        onAfterRender: function(panel) {
            var me = this;
            panel.changesList.on('item:click', _.bind(this.onItemClick, this));
            // Enter / Space on an Accept or Reject button: keep the key away from the list, which would use Enter
            // for the highlighted change instead. The browser then clicks the focused button and the click reaches
            // onItemClick with the right change. Capture phase on the list element, because the list redraws its
            // inner element on every update.
            panel.changesList.el.addEventListener('keydown', function(e) {
                if ((e.keyCode === Common.UI.Keys.RETURN || e.keyCode === Common.UI.Keys.SPACE) && $(e.target).is('.changespane-action'))
                    e.stopPropagation();
            }, true);
            panel.cmbAuthor.on('selected', function(combo, record) {
                me._author = record.value ? record.value.substring(1) : null;
                me.updateList(true);
            });
            panel.btnAcceptAll.on('click', _.bind(this.onAllShown, this, true));
            panel.btnRejectAll.on('click', _.bind(this.onAllShown, this, false));
        },

        isPanelVisible: function() {
            return this.panel && this.panel.rendered && this.panel.isVisible();
        },

        getChanges: function() {
            return this.api && this.api.asc_GetRevisionChangesInOrder ? this.api.asc_GetRevisionChangesInOrder() : [];
        },

        updateList: function(force) {
            if (!this.api || !this.isPanelVisible())
                return;

            var me = this,
                panel = this.panel,
                changes = this.getChanges();

            // a cheap fingerprint of the list (the lock included): no redraw (and no lost scroll position) when nothing
            // shown changed
            var rights = this.getRights(),
                signature = (this._author === null ? '' : '@' + this._author) + '|' + rights.review + rights.remove + '|' +
                    _.map(changes, this.getChangeKey).join('|');
            if (!force && signature === this._signature)
                return;
            this._signature = signature;

            // authors for the filter, with the number of their changes. The value of an author starts with "@", so an
            // author without a name is not "All authors"
            var authors = this.countAuthors(changes);
            // the chosen author stays chosen (with 0 changes) when all their changes are gone, e.g. after "Accept all
            // shown"; the entry goes away when another author is picked
            if (this._author !== null && !(this._author in authors))
                authors[this._author] = 0;
            var names = _.keys(authors).sort(function(a, b) { return a.localeCompare(b); });
            panel.cmbAuthor.setData([{value: '', displayValue: panel.txtAllAuthors + ' (' + changes.length + ')'}].concat(_.map(names, function(name) {
                return {value: '@' + name, displayValue: (name || '?') + ' (' + authors[name] + ')'};
            })));
            panel.cmbAuthor.setValue(this._author === null ? '' : '@' + this._author);

            var shown = this.getShownChanges(changes),
                models = this.readModels(shown);

            var scrollTop = panel.changesList.scroller ? panel.changesList.scroller.getScrollTop() : 0;
            this._shownCount = shown.length;
            panel.changesList.store.reset(_.map(models, function(model, index) {
                return {
                    username: model.get('username'),
                    usercolor: model.get('usercolor') || '#888',
                    date: model.get('date'),
                    changetext: model.get('changetext'),
                    action: me.getChangeAction(model, rights),
                    changedata: shown[index],
                    scope: panel
                };
            }));
            !force && panel.changesList.scroller && panel.changesList.scroller.scrollTop(scrollTop);

            panel.lblCount.text(this.getCountText(panel, shown.length, changes.length, this._author !== null));
            var canAll = this.canProcessAll(models, rights),
                showAll = !this.isAllAuthorsBlocked();
            panel.btnAcceptAll.setVisible(showAll);
            panel.btnRejectAll.setVisible(showAll);
            panel.btnAcceptAll.setDisabled(!canAll);
            panel.btnRejectAll.setDisabled(!canAll);
        },

        onItemClick: function(list, item, record, e) {
            if (!this.api || !record)
                return;

            var change = record.get('changedata'),
                action = e && $(e.target).closest('.changespane-action').attr('data-action');
            if (action) {
                // the rights and the lock as they are now, not as they were when the list was drawn
                var rights = this.getRights(),
                    allowed = (action === 'delete') ? rights.remove : rights.review;
                if (!allowed || change.get_LockUserId() !== null) {
                    allowed && Common.UI.warning({msg: this.panel.txtLockedOne});
                    this.updateList(true);
                    return;
                }
            }
            if (action === 'accept')
                this.api.asc_AcceptChanges(change);
            else if (action === 'reject' || action === 'delete') // delete: the own change in review-only mode, as the balloon
                this.api.asc_RejectChanges(change);
            else
                this.api.asc_SelectRevisionChange(change);

            if (action) {
                // with the keyboard (the button had focus) focus stays in the list after the redraw: on the next
                // change, or on the last one when the list got shorter
                var list = this.panel.changesList,
                    hadFocus = $(e.target).closest('.changespane-action').is(':focus'),
                    index = list.store.indexOf(record);
                this.updateList(true);
                if (hadFocus) {
                    var items = list.dataViewItems,
                        item = items.length ? items[Math.min(index, items.length - 1)] : null;
                    item && item.$el ? item.$el.focus() : list.focus();
                }
            }
        },

        onAllShown: function(isAccept) {
            if (!this.api)
                return;

            var me = this,
                panel = this.panel,
                count = this._shownCount || 0;
            Common.UI.confirm({
                msg: this.getConfirmText(panel, isAccept, count),
                buttons: ['yes', 'no'],
                primary: 'yes',
                callback: function(btn) {
                    if (btn !== 'yes')
                        return;
                    var result = me.processAllShown(isAccept);
                    me.updateList(true);
                    if (result < 0)
                        Common.UI.warning({msg: panel.txtLocked});
                    Common.NotificationCenter.trigger('edit:complete', me);
                }
            });
        },

        // Accepts or rejects all changes shown. Checks again (the list may be older than the rights and the locks)
        // that the user may accept and reject every one of them. Returns the number of changes processed, 0 when
        // nothing was allowed, -1 when a change is locked by someone else and nothing was changed.
        processAllShown: function(isAccept) {
            var changes = this.getChanges(),
                shown = this.getShownChanges(changes);
            if (!this.canProcessAll(this.readModels(shown), this.getRights())) {
                return _.some(shown, function(c) { return c.get_LockUserId() !== null; }) ? -1 : 0;
            }

            if (this._author !== null)
                return isAccept ? this.api.asc_AcceptRevisionChangesOfUser(this._author) : this.api.asc_RejectRevisionChangesOfUser(this._author);

            // accept / reject all returns nothing: if no change went away, the document refused (a paragraph is locked)
            isAccept ? this.api.asc_AcceptAllChanges() : this.api.asc_RejectAllChanges();
            var left = this.getChanges().length;
            return left < changes.length ? changes.length - left : -1;
        }

    }, DE.Controllers.ChangesPane || {}));
});
