/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// The slide transition gallery and its options menu. The numbers below are the
// transition types and options the editor engine defines (sdkjs
// slide/apiDefines.js), limited to the ones this panel offers.
define('test/transitions-stub/slide-settings', [], function () {});

require.config({
    map: {
        'presentationeditor/main/app/view/Transitions': {
            'presentationeditor/main/app/view/SlideSettings': 'test/transitions-stub/slide-settings'
        }
    }
});

define(['common/main/lib/util/utils'], function () {
    var types = {
        None: 0,
        Fade: 1,
        Push: 2,
        Wipe: 3,
        Split: 4,
        UnCover: 5,
        Cover: 6,
        Clock: 7,
        Zoom: 8,
        Morph: 9,
        Random: 10,
        Cut: 11,
        Blinds: 12,
        Checker: 13,
        Comb: 14,
        Circle: 15,
        Diamond: 16,
        Dissolve: 17,
        Plus: 18,
        RandomBar: 19,
        BoxZoom: 20,
        Vortex: 21,
        Switch: 22,
        Flip: 23,
        Ripple: 24,
        Honeycomb: 25,
        Prism: 26,
        Doors: 27,
        Window: 28,
        Ferris: 29,
        Gallery: 30,
        Conveyor: 31,
        Pan: 32,
        Glitter: 33,
        Flythrough: 34,
        Flash: 35,
        Shred: 36,
        Reveal: 37,
        FallOver: 38,
        Drape: 39,
        Curtains: 40,
        Wind: 41,
        Prestige: 42,
        Fracture: 43,
        Crush: 44,
        PeelOff: 45,
        PageCurlDouble: 46,
        PageCurlSingle: 47,
        Airplane: 48,
        Origami: 49
    };
    var params = {
        Fade_Smoothly: 0,
        Fade_Through_Black: 1,
        Param_Left: 2,
        Param_Top: 3,
        Param_Right: 4,
        Param_Bottom: 5,
        Param_TopLeft: 6,
        Param_TopRight: 7,
        Param_BottomLeft: 8,
        Param_BottomRight: 9,
        Split_VerticalIn: 10,
        Split_VerticalOut: 11,
        Split_HorizontalIn: 12,
        Split_HorizontalOut: 13,
        Clock_Clockwise: 14,
        Clock_Counterclockwise: 15,
        Clock_Wedge: 16,
        Zoom_In: 17,
        Zoom_Out: 18,
        Zoom_AndRotate: 19,
        Morph_Objects: 20,
        Morph_Words: 21,
        Morph_Letters: 22,
        Cut_Default: 23,
        Cut_ThroughBlack: 24,
        Blinds_Horizontal: 25,
        Blinds_Vertical: 26,
        Checker_Horizontal: 27,
        Checker_Vertical: 28,
        Comb_Horizontal: 29,
        Comb_Vertical: 30,
        Circle_Default: 31,
        Diamond_Default: 32,
        Dissolve_Default: 33,
        Plus_Default: 34,
        RandomBar_Horizontal: 35,
        RandomBar_Vertical: 36,
        BoxZoom_In: 37,
        BoxZoom_Out: 38,
        Vortex_Left: 39,
        Vortex_Right: 40,
        Vortex_Up: 41,
        Vortex_Down: 42,
        Switch_Left: 43,
        Switch_Right: 44,
        Flip_Left: 45,
        Flip_Right: 46,
        Ripple_LeftUp: 47,
        Ripple_RightUp: 48,
        Ripple_LeftDown: 49,
        Ripple_RightDown: 50,
        Ripple_Center: 51,
        Honeycomb_Default: 52,
        Prism_Left: 53,
        Prism_Right: 54,
        Prism_Up: 55,
        Prism_Down: 56,
        Prism_Left_Inverted: 57,
        Prism_Right_Inverted: 58,
        Prism_Up_Inverted: 59,
        Prism_Down_Inverted: 60,
        Prism_Left_Content: 61,
        Prism_Right_Content: 62,
        Prism_Up_Content: 63,
        Prism_Down_Content: 64,
        Prism_Left_ContentInv: 65,
        Prism_Right_ContentInv: 66,
        Prism_Up_ContentInv: 67,
        Prism_Down_ContentInv: 68,
        Doors_Horizontal: 69,
        Doors_Vertical: 70,
        Window_Horizontal: 71,
        Window_Vertical: 72,
        Ferris_Left: 73,
        Ferris_Right: 74,
        Gallery_Left: 75,
        Gallery_Right: 76
    };

    describe('PE.Views.Transitions options menu', function () {
        var view, items, hidden;

        before(function (done) {
            window.Asc = window.Asc || {};
            Asc.c_oAscSlideTransitionTypes = types;
            Asc.c_oAscSlideTransitionParams = params;
            window.PE = window.PE || {};
            PE.Views = PE.Views || {};
            PE.Controllers = PE.Controllers || {};
            require(['presentationeditor/main/app/view/Transitions'], function () { done(); }, done);
        });

        beforeEach(function () {
            view = Object.create(PE.Views.Transitions.prototype);
            items = view.createParametersMenuItems().map(function (cfg) {
                var item = {value: cfg.value, visible: true, checked: false};
                item.setVisible = function (v) { item.visible = v; };
                item.setChecked = function (v) { item.checked = v; };
                return item;
            });
            view.btnParameters = {menu: {items: items, getItems: function () { return items; }}, setDisabled: function () {}};
            view.listEffects = {isDisabled: function () { return false; }};
            ['numDelay', 'btnPreview', 'numDuration', 'lblDuration'].forEach(function (n) { view[n] = {setDisabled: function () {}}; });
            view.chDelay = {getValue: function () { return 'unchecked'; }};
        });

        var shown = function () {
            return items.filter(function (i) { return i.visible; }).map(function (i) { return i.value; });
        };
        var named = function (prefix) {
            return Object.keys(params).filter(function (k) { return k.indexOf(prefix) === 0; }).map(function (k) { return params[k]; });
        };

        it('shows only the options of the chosen transition', function () {
            var expected = {
                Fade: ['Fade_'], Cut: ['Cut_'], Blinds: ['Blinds_'], Checker: ['Checker_'], Comb: ['Comb_'],
                RandomBar: ['RandomBar_'], Vortex: ['Vortex_'], Switch: ['Switch_'], Flip: ['Flip_'],
                Ripple: ['Ripple_'], Doors: ['Doors_'], Window: ['Window_'], Ferris: ['Ferris_'], Gallery: ['Gallery_'],
                Split: ['Split_'], Clock: ['Clock_'], Zoom: ['Zoom_'], Morph: ['Morph_']
            };
            Object.keys(expected).forEach(function (name) {
                view.setMenuParameters(types[name]);
                var want = [].concat.apply([], expected[name].map(named)).sort(function (a, b) { return a - b; });
                assert.deepEqual(shown().sort(function (a, b) { return a - b; }), want, name);
            });
        });

        it('keeps the option of the slide when it is one of the shown options', function () {
            assert.equal(view.setMenuParameters(types.Vortex, params.Vortex_Down), params.Vortex_Down);
            assert.equal(view.setMenuParameters(types.Ripple, params.Ripple_Center), params.Ripple_Center);
        });

        it('shows the four prism variants separately', function () {
            var variants = {
                'prism-cube': ['Prism_Left', 'Prism_Right', 'Prism_Up', 'Prism_Down'],
                'prism-box': ['Prism_Left_Inverted', 'Prism_Right_Inverted', 'Prism_Up_Inverted', 'Prism_Down_Inverted'],
                'prism-rotate': ['Prism_Left_Content', 'Prism_Right_Content', 'Prism_Up_Content', 'Prism_Down_Content'],
                'prism-orbit': ['Prism_Left_ContentInv', 'Prism_Right_ContentInv', 'Prism_Up_ContentInv', 'Prism_Down_ContentInv']
            };
            Object.keys(variants).forEach(function (id) {
                var want = variants[id].map(function (k) { return params[k]; });
                view.setMenuParameters(types.Prism, undefined, id);
                assert.deepEqual(shown(), want, id);
                variants[id].forEach(function (k) { assert.equal(view.getPrismId(params[k]), id, k); });
            });
        });

        it('offers Circle, Diamond, Plus and Box Zoom under one Shape entry', function () {
            var want = [params.Circle_Default, params.Diamond_Default, params.Plus_Default, params.BoxZoom_In, params.BoxZoom_Out];
            ['Circle', 'Diamond', 'Plus', 'BoxZoom'].forEach(function (name) {
                assert.isTrue(view.isShape(types[name]), name);
                view.setMenuParameters(types[name]);
                assert.deepEqual(shown(), want, name);
            });
            assert.isFalse(view.isShape(types.Dissolve));
        });

        it('keeps the option of a slide that uses a shape the gallery no longer lists', function () {
            assert.equal(view.setMenuParameters(types.Circle, params.Plus_Default), params.Plus_Default);
            assert.equal(view.setMenuParameters(types.Circle, params.BoxZoom_Out), params.BoxZoom_Out);
            assert.equal(view.getShapeType(params.Diamond_Default), types.Diamond);
            assert.equal(view.getShapeType(params.Plus_Default), types.Plus);
            assert.equal(view.getShapeType(params.BoxZoom_In), types.BoxZoom);
            assert.equal(view.getShapeType(params.BoxZoom_Out), types.BoxZoom);
            assert.equal(view.getShapeType(params.Circle_Default), types.Circle);
        });

        it('selects the Shape entry for each shape type', function () {
            var shape = {id: 'shape'};
            view.listEffects.store = {findWhere: function (q) { return q.value === types.Circle ? shape : null; }};
            ['Circle', 'Diamond', 'Plus', 'BoxZoom'].forEach(function (name) {
                assert.equal(view.getEffect(types[name]), shape, name);
            });
        });

        it('lists every option the gallery can set exactly once', function () {
            var values = items.map(function (i) { return i.value; });
            assert.equal(_.uniq(values).length, values.length);
            assert.deepEqual(values.slice().sort(function (x, y) { return x - y; }), _.range(values.length));
        });
    });

    // The view with its real gallery, buttons and fields, so that a wrong use of
    // them fails here.
    describe('PE.Controllers.Transitions with the real view', function () {
        var controller, view, applied, $panel, saved;

        before(function (done) {
            require([
                'presentationeditor/main/app/controller/Transitions',
                'common/main/lib/component/Menu',
                'common/main/lib/component/Label',
                'common/main/lib/component/CheckBox',
                'common/main/lib/controller/LayoutManager'
            ], function () { done(); }, done);
        });

        beforeEach(function () {
            saved = {
                props: Asc.CAscSlideProps,
                transition: Asc.CAscSlideTransition,
                enumLock: Common.enumLock,
                addControls: Common.UI.LayoutManager.addControls,
                show: Backbone.View.prototype.show,
                hide: Backbone.View.prototype.hide
            };
            Common.enumLock = {slideDeleted: 'deleted', noSlides: 'none', disableOnStart: 'start', transitLock: 'lock'};
            Common.UI.LayoutManager.addControls = function () {};
            // The running application adds these two to every view.
            Backbone.View.prototype.show = function () { this.$el.show(); };
            Backbone.View.prototype.hide = function () { this.$el.hide(); };
            Asc.CAscSlideProps = function () {
                this.put_transition = function (t) { this.transition = t; };
            };
            Asc.CAscSlideTransition = function () {
                this.put_TransitionType = function (v) { this.type = v; };
                this.put_TransitionOption = function (v) { this.option = v; };
            };

            $panel = $('<div><section id="transitions-panel" style="width: 854px;">' +
                '<div id="transit-field-effects"></div><span id="transit-button-parameters"></span>' +
                '<span id="transit-duration"></span><span id="transit-spin-duration"></span>' +
                '<span id="transit-button-preview"></span><span id="transit-checkbox-startonclick"></span>' +
                '<span id="transit-checkbox-delay"></span><div id="transit-spin-delay"></div>' +
                '<span id="transit-button-apply"></span></section></div>').appendTo(document.body);
            view = new PE.Views.Transitions({toolbar: {toolbar: {$el: $panel}}, mode: {}});
            view.getPanel();
            view.setDisabled(false);

            applied = [];
            controller = Object.create(PE.Controllers.Transitions.prototype);
            controller.view = view;
            controller.api = {SetSlideProps: function (p) { applied.push([p.transition.type, p.transition.option]); }};
            controller._state = {};
            view.listEffects.on('click', controller.onEffectSelect.bind(controller));
            view.btnParameters.menu.on('item:click', function (menu, item) { controller.onParameterClick(item.value); });
        });

        afterEach(function () {
            $panel.remove();
            Asc.CAscSlideProps = saved.props;
            Asc.CAscSlideTransition = saved.transition;
            Common.enumLock = saved.enumLock;
            Common.UI.LayoutManager.addControls = saved.addControls;
            Backbone.View.prototype.show = saved.show;
            Backbone.View.prototype.hide = saved.hide;
        });

        var conveyorLeft = 77; // sdkjs c_oAscSlideTransitionParams.Conveyor_Left
        var none = function () {};
        // What the engine reports for the selected slides. A value they do not share is undefined.
        var selectSlides = function (type, option) {
            controller.loadSettings({get_transition: function () {
                return {
                    get_TransitionType: function () { return type; },
                    get_TransitionOption: function () { return option; },
                    get_TransitionDuration: none,
                    get_SlideAdvanceDuration: none,
                    get_SlideAdvanceOnMouseClick: none,
                    get_SlideAdvanceAfter: none
                };
            }});
            controller.setSettings();
        };
        var selectedIcon = function () {
            var rec = view.listEffects.menuPicker.getSelectedRec();
            return rec && rec.get('imageUrl');
        };
        var clickEntry = function (icon) {
            var picker = view.listEffects.menuPicker;
            picker.dataViewItems[picker.store.indexOf(picker.store.findWhere({imageUrl: icon}))].$el.trigger('click');
        };
        var options = function () {
            return view.btnParameters.menu.getItems().filter(function (i) { return i.$el.css('display') !== 'none'; });
        };
        var clickOption = function (value) {
            var item = _.findWhere(options(), {value: value});
            view.btnParameters.menu.trigger('item:click', view.btnParameters.menu, item);
        };

        it('shows the transition of the slide', function () {
            selectSlides(types.Fade, params.Fade_Through_Black);
            assert.equal(selectedIcon(), 'btn-transition-fade');
            assert.include(view.btnParameters.iconCls, 'btn-transition-fade');
            assert.isFalse(view.btnParameters.isDisabled());
        });

        it('selects nothing and offers no options for a transition the gallery does not list', function () {
            selectSlides(types.Fade, params.Fade_Smoothly);
            [conveyorLeft, undefined].forEach(function (option) {
                selectSlides(types.Conveyor, option);
                assert.isUndefined(selectedIcon());
                assert.include(view.btnParameters.iconCls, 'btn-transition-none');
                assert.isTrue(view.btnParameters.isDisabled());
                assert.lengthOf(options(), 0);
            });

            clickEntry('btn-transition-fade');
            assert.deepEqual(applied, [[types.Fade, params.Fade_Smoothly]]);
            assert.isFalse(view.btnParameters.isDisabled());
        });

        it('ignores Enter in the gallery while nothing is selected', function () {
            selectSlides(types.Conveyor, conveyorLeft);
            view.listEffects.menuPicker.onKeyDown($.Event('keydown', {keyCode: Common.UI.Keys.RETURN}));
            assert.lengthOf(applied, 0);
        });

        it('applies the first option of the chosen transition, or keeps the current one if it fits', function () {
            selectSlides(types.None, -1);
            clickEntry('btn-transition-ripple');
            clickEntry('btn-transition-push');
            clickOption(params.Param_Right);
            clickEntry('btn-transition-wipe');
            clickEntry('btn-transition-cover');
            clickEntry('btn-transition-dissolve');
            assert.deepEqual(applied, [
                [types.Ripple, params.Ripple_Center],
                [types.Push, params.Param_Left],
                [types.Push, params.Param_Right],
                [types.Wipe, params.Param_Right],
                [types.Cover, params.Param_Right],
                [types.Dissolve, -1]
            ]);
        });

        it('applies the shape type that belongs to the chosen Shape option', function () {
            selectSlides(types.None, -1);
            clickEntry('btn-transition-shape');
            clickOption(params.Diamond_Default);
            clickOption(params.Plus_Default);
            clickOption(params.BoxZoom_In);
            clickOption(params.BoxZoom_Out);
            clickOption(params.Circle_Default);
            assert.deepEqual(applied, [
                [types.Circle, params.Circle_Default],
                [types.Diamond, params.Diamond_Default],
                [types.Plus, params.Plus_Default],
                [types.BoxZoom, params.BoxZoom_In],
                [types.BoxZoom, params.BoxZoom_Out],
                [types.Circle, params.Circle_Default]
            ]);
        });

        it('keeps the shape of the slide when Shape is chosen again', function () {
            selectSlides(types.Diamond, params.Diamond_Default);
            assert.equal(selectedIcon(), 'btn-transition-shape');
            clickEntry('btn-transition-shape');
            assert.deepEqual(applied, [[types.Diamond, params.Diamond_Default]]);
        });

        it('switches between the four entries that share the prism type', function () {
            selectSlides(types.Prism, params.Prism_Up);
            assert.equal(selectedIcon(), 'btn-transition-cube');
            clickEntry('btn-transition-box');
            clickEntry('btn-transition-rotate');
            clickEntry('btn-transition-orbit');
            clickEntry('btn-transition-cube');
            assert.deepEqual(applied, [
                [types.Prism, params.Prism_Left_Inverted],
                [types.Prism, params.Prism_Left_Content],
                [types.Prism, params.Prism_Left_ContentInv],
                [types.Prism, params.Prism_Left]
            ]);
        });

        it('applies Cube to a selection of a Cube and a Box slide', function () {
            selectSlides(types.Prism, params.Prism_Left_Inverted);
            selectSlides(types.Prism, undefined);
            assert.isUndefined(selectedIcon());
            assert.isTrue(view.btnParameters.isDisabled());

            clickEntry('btn-transition-cube');
            assert.deepEqual(applied, [[types.Prism, params.Prism_Left]]);
            assert.isFalse(view.btnParameters.isDisabled());
        });

        it('lets the gallery grow to 350px', function () {
            assert.equal(view.listEffects.menuPicker.$el.find('.inner').addBack().filter('.inner').css('max-height'), '350px');
        });
    });
});
