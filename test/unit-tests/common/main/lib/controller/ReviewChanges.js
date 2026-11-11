/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 *  ReviewChanges.js
 *
 *  Unit test
 *
 *  readSDKChange() builds the change description that the review balloon
 *  (ReviewChangesPopover.template, <%=changetext%>) and the hover tooltip
 *  (DocumentHolderExt, html: true) insert as HTML. Font and style names come
 *  from the document, so they must reach that HTML as text.
 */

// The controller's views are stubbed through a map scoped to it, so a later
// suite can still load the real ones.
define('test/review-stub/empty', [], function () {});

require.config({
    paths: {text: '../vendor/requirejs-text/text'},
    map: {
        'common/main/lib/controller/ReviewChanges': {
            'common/main/lib/model/ReviewChange': 'test/review-stub/empty',
            'common/main/lib/collection/ReviewChanges': 'test/review-stub/empty',
            'common/main/lib/view/ReviewChanges': 'test/review-stub/empty',
            'common/main/lib/view/ReviewPopover': 'test/review-stub/empty'
        }
    }
});

define([
    'backbone',
    'common/main/lib/util/utils',
    'common/main/lib/controller/ReviewChanges',
    'text!common/main/lib/template/ReviewChangesPopover.template'
], function (Backbone, utils, controller, popoverTemplate) {
    var PAYLOAD = 'x<img src=1 onerror="window.__reviewXss=1">';

    window.Asc = window.Asc || {};
    Asc.c_oAscRevisionsChangeType = Asc.c_oAscRevisionsChangeType ||
        {TextAdd: 0, TextRem: 1, ParaAdd: 2, ParaRem: 3, TextPr: 4, ParaPr: 5, TablePr: 6, RowsAdd: 7, RowsRem: 8};
    Asc.c_oAscRevisionsMove = Asc.c_oAscRevisionsMove || {NoMove: 0, MoveTo: 1, MoveFrom: 2};
    window.AscCommon = window.AscCommon || {};
    AscCommon.UserInfoParser = AscCommon.UserInfoParser || {
        getParsedName: function (name) { return name; },
        canEditReview: function () { return true; }
    };
    Common.Models = Common.Models || {};
    Common.Models.ReviewChange = Common.Models.ReviewChange || Backbone.Model;
    Common.UI.getId = Common.UI.getId || _.uniqueId;
    Common.UI.ExternalUsers = Common.UI.ExternalUsers || {
        getImage: function () { return null; },
        getColor: function () { return '#cfcfcf'; },
        get: function () {}
    };

    // Every Get_*() reads as "not changed" unless the test sets it.
    var props = function (values) {
        return new Proxy({}, {
            get: function (target, name) {
                return function () { return values[name]; };
            }
        });
    };

    var sdkChange = function (type, value) {
        return {
            get_Type: function () { return type; },
            get_Value: function () { return value; },
            get_MoveType: function () { return Asc.c_oAscRevisionsMove.NoMove; },
            is_MovedDown: function () { return false; },
            get_DateTime: function () { return ''; },
            get_UserId: function () { return 'uid-1'; },
            get_UserName: function () { return 'Author'; },
            get_LockUserId: function () { return null; }
        };
    };

    var readChange = function (change) {
        var ctx = Object.create(Common.Controllers.ReviewChanges.prototype);
        _.extend(ctx, {
            api: {asc_GetStyleNameById: function () { return PAYLOAD; }},
            appConfig: {lang: 'en', canReview: true},
            userCollection: {findOriginalUser: function () {}, findUser: function () {}},
            _state: {docProtection: {}},
            view: {
                appConfig: {},
                getUserName: function (name) { return Common.Utils.String.htmlEncode(name); }
            }
        });
        return ctx.readSDKChange([change])[0];
    };

    var renderPopover = function (model) {
        var el = document.createElement('div');
        el.innerHTML = _.template(popoverTemplate)(model.toJSON());
        return el;
    };

    describe('Common.Controllers.ReviewChanges.readSDKChange', function () {
        it('escapes a font name in a text formatting change', function () {
            var change = readChange(sdkChange(Asc.c_oAscRevisionsChangeType.TextPr, props({Get_FontFamily: PAYLOAD})));

            assert.include(change.get('changetext'), 'x&lt;img', 'font name reaches the HTML as text');
            var el = renderPopover(change);
            assert.equal(el.querySelectorAll('.user-message img').length, 0, 'no element is built from the name');
            assert.include(el.querySelector('.user-message').textContent, PAYLOAD, 'the name is still shown');
            assert.equal(el.querySelectorAll('.user-message b').length, 1, 'the label keeps its markup');
        });

        it('escapes a paragraph style name in a paragraph formatting change', function () {
            var change = readChange(sdkChange(Asc.c_oAscRevisionsChangeType.ParaPr, props({Get_PStyle: 'styleId'})));

            assert.include(change.get('changetext'), 'x&lt;img', 'style name reaches the HTML as text');
            var el = renderPopover(change);
            assert.equal(el.querySelectorAll('.user-message img').length, 0, 'no element is built from the name');
            assert.include(el.querySelector('.user-message').textContent, PAYLOAD, 'the name is still shown');
        });

        it('escapes inserted text', function () {
            var change = readChange(sdkChange(Asc.c_oAscRevisionsChangeType.TextAdd, [PAYLOAD]));

            assert.equal(renderPopover(change).querySelectorAll('.user-message img').length, 0);
        });
    });
});
