/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

define([], function () {
    describe('PE.Controllers.Toolbar insertLink (Smart Picker reply)', function () {
        var controller, calls, canAdd, elements, savedAsc, savedInsert;

        var SLIDE = 1, SHAPE = 2, PARAGRAPH = 3, HYPERLINK = 4, TABLE = 5, CHART = 6, IMAGE = 7;
        var element = function (type) { return {get_ObjectType: function () { return type; }}; };

        before(function (done) {
            // Only insertLink is under test: stub the editor bootstrap the
            // controller module pulls in.
            define('pe-toolbar-stub', [], function () {});
            var stub = {};
            ['core', 'common/main/lib/component/Window', 'common/main/lib/util/SmartPicker',
             'common/main/lib/view/SmartPickerMenu', 'presentationeditor/main/app/collection/SlideThemes',
             'presentationeditor/main/app/controller/Transitions', 'presentationeditor/main/app/controller/Animation',
             'presentationeditor/main/app/view/Toolbar', 'presentationeditor/main/app/view/SlideSizeSettings',
             'presentationeditor/main/app/view/define'
            ].forEach(function (id) { stub[id] = 'pe-toolbar-stub'; });
            require.config({map: {'presentationeditor/main/app/controller/Toolbar': stub}});

            window.PE = window.PE || {};
            PE.Controllers = PE.Controllers || {};
            Backbone.Controller = Backbone.Controller || {extend: Backbone.Model.extend};
            require(['presentationeditor/main/app/controller/Toolbar'], function () { done(); }, done);
        });

        beforeEach(function () {
            calls = [];
            canAdd = '';
            elements = [element(SLIDE)];

            savedAsc = window.Asc;
            window.Asc = {
                c_oAscTypeSelectElement: {Slide: SLIDE, Shape: SHAPE, Paragraph: PARAGRAPH, Hyperlink: HYPERLINK, Table: TABLE, Chart: CHART, Image: IMAGE},
                CHyperlinkProperty: function () {
                    var props = {};
                    this.put_Value = function (v) { props.value = v; };
                    this.put_Bookmark = function () {};
                    this.put_Text = function (v) { props.text = v; };
                    this.props = props;
                }
            };
            Common.Utils.AssistantInsert = Common.Utils.AssistantInsert || {};
            savedInsert = Common.Utils.AssistantInsert.insert;
            Common.Utils.AssistantInsert.insert = function (api, result) { calls.push(['paste', result.html, result.text]); };

            controller = Object.create(PE.Controllers.Toolbar.prototype);
            controller._smartPicker = {consume: function () { return null; }};
            controller.api = {
                can_AddHyperlink: function () { return canAdd; },
                getSelectedElements: function () { return elements; },
                add_Hyperlink: function (props) { calls.push(['add_Hyperlink', props.props.value]); }
            };
        });

        afterEach(function () {
            window.Asc = savedAsc;
            Common.Utils.AssistantInsert.insert = savedInsert;
        });

        // can_AddHyperlink and getSelectedElements as the editor reports them
        // for each selection (element order matters, see hasTextCursor).
        var LINK = 'https://cloud.example/f/1';
        [
            ['a text cursor', '', [SLIDE, SHAPE, PARAGRAPH], 'add_Hyperlink'],
            ['a text cursor in a table cell', '', [SLIDE, TABLE, PARAGRAPH], 'add_Hyperlink'],
            ['the cursor inside a link', false, [SLIDE, SHAPE, PARAGRAPH, HYPERLINK], 'add_Hyperlink'],
            ['the cursor in a chart title', false, [SLIDE, SHAPE, CHART, PARAGRAPH], 'add_Hyperlink'],
            ['the cursor in slide master text', false, [SLIDE, SHAPE, PARAGRAPH], 'add_Hyperlink'],
            ['a whole shape', null, [SLIDE, PARAGRAPH, SHAPE], 'add_Hyperlink'],
            ['a whole shape with a link of its own', false, [SLIDE, PARAGRAPH, SHAPE, HYPERLINK], 'add_Hyperlink'],
            ['a whole picture', null, [SLIDE, IMAGE], 'add_Hyperlink'],
            ['a whole picture with a link of its own', false, [SLIDE, IMAGE, HYPERLINK], 'add_Hyperlink'],
            ['nothing selected', false, [SLIDE], 'paste'],
            ['a whole table', false, [SLIDE, PARAGRAPH, TABLE], 'paste'],
            ['a whole chart', false, [SLIDE, SHAPE, CHART], 'paste'],
            ['two shapes', false, [SLIDE, PARAGRAPH, SHAPE], 'paste']
        ].forEach(function (c) {
            it((c[3] === 'paste' ? 'pastes the link as a new text box with ' : 'links the selection with ') + c[0], function () {
                canAdd = c[1];
                elements = c[2].map(element);
                controller.insertLink(LINK);
                assert.equal(calls.length, 1);
                if (c[3] === 'paste') {
                    assert.deepEqual(calls[0], ['paste', '<a href="' + LINK + '">' + LINK + '</a>', LINK]);
                } else {
                    assert.deepEqual(calls[0], ['add_Hyperlink', LINK]);
                }
            });
        });

        it('escapes the link before pasting it as HTML', function () {
            canAdd = false;
            elements = [element(SLIDE)];
            controller.insertLink('https://cloud.example/?a=1&b="x"<y>');
            assert.equal(calls[0][1],
                '<a href="https://cloud.example/?a=1&amp;b=&quot;x&quot;&lt;y&gt;">https://cloud.example/?a=1&amp;b=&quot;x&quot;&lt;y&gt;</a>');
            assert.equal(calls[0][2], 'https://cloud.example/?a=1&b="x"<y>');
        });
    });
});
