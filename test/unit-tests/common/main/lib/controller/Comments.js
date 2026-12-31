/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

define([
    'unit-tests/loadEditorModule',
    'common/main/lib/util/utils',
    'common/main/lib/collection/Comments'
], function (loader) {
    describe('Common.Controllers.Comments.onApiAddComment', function () {
        var controller;

        before(function () {
            return loader.load('common/main/lib/controller/Comments', ['core', 'common/main/lib/view/Comments', 'common/main/lib/view/ReviewPopover']);
        });

        beforeEach(function () {
            controller = _.extend(Object.create(Common.Controllers.Comments.prototype), {
                collection: new Common.Collections.Comments(),
                groupCollection: {},
                updateComments: function () {},
                readSDKComment: function (id, data) {
                    return new Common.Models.Comment({id: _.uniqueId(), uid: id, guid: data.guid, groupName: data.groupName});
                }
            });
            controller.collection.groups = ['doc'];
        });

        it('updates the id of a comment that is added again', function () {
            controller.onApiAddComment('1', {guid: 'a'});
            controller.onApiAddComment('2', {guid: 'a'});
            controller.onApiAddComment('3', {guid: 'b'});

            assert.deepEqual(controller.collection.pluck('uid'), ['2', '3']);
        });

        it('does the same for a comment in a group', function () {
            controller.collection.groups = [];
            controller.onApiAddComment('doc_1', {guid: 'a', groupName: 'doc'});
            controller.onApiAddComment('doc_2', {guid: 'a', groupName: 'doc'});

            assert.deepEqual(controller.groupCollection.doc.pluck('uid'), ['doc_2']);
        });

        ['', undefined].forEach(function (guid) {
            it('keeps every comment when the guid is ' + JSON.stringify(guid), function () {
                controller.onApiAddComment('1', {guid: guid});
                controller.onApiAddComment('2', {guid: guid});
                controller.onApiAddComment('doc_1', {guid: guid, groupName: 'doc'});
                controller.onApiAddComment('doc_2', {guid: guid, groupName: 'doc'});

                assert.deepEqual(controller.collection.pluck('uid'), ['1', '2', 'doc_1', 'doc_2']);
                assert.deepEqual(controller.groupCollection.doc.pluck('uid'), ['doc_1', 'doc_2']);
            });
        });
    });
});
