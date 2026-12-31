/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Page Overview only uses the left menu, its thumbnails button and panel, and the thumbnails controller, so the
// views the controller loads are left out of the unit test and the left menu is a small fake.
(function () {
    var unused = {};
    ['common/main/lib/util/Shortcuts', 'pdfeditor/main/app/view/LeftMenu', 'pdfeditor/main/app/view/FileMenu',
        'pdfeditor/main/app/view/ViewTab'
    ].forEach(function (id) { unused[id] = 'pdfe-leftmenu-unit-test-stub'; });
    define('pdfe-leftmenu-unit-test-stub', [], function () { return {}; });
    require.config({map: {'pdfeditor/main/app/controller/LeftMenu': unused}});
    window.PDFE = window.PDFE || {Controllers: {}};
    PDFE.Controllers = PDFE.Controllers || {};
})();

define([
    'core',
    'pdfeditor/main/app/controller/LeftMenu'
], function () {
    describe('PDFE.Controllers.LeftMenu Page Overview', function () {
        var SCALE_MIN = 40, MENU_SCALE_PART = 300,
            controller, leftMenu, thumbs, overviewBtn, apiCalls, stored, $host, prevTrigger, prevHideAll;

        // a button with the pressed state, and the toggle event unless suppressed, like Common.UI.Button
        function button() {
            return _.extend({
                pressed: false,
                toggle: function (state, suppress) {
                    this.pressed = state === undefined ? !this.pressed : !!state;
                    !suppress && this.trigger('toggle', this, this.pressed);
                },
                isVisible: function () { return true; },
                isDisabled: function () { return false; }
            }, Backbone.Events);
        }

        function panel() {
            return _.extend({
                visible: false,
                show: function () { this.visible = true; this.trigger('show', this); },
                hide: function () { var was = this.visible; this.visible = false; was && this.trigger('hide', this); },
                isVisible: function () { return this.visible; }
            }, Backbone.Events);
        }

        // the parts of the left menu view the overview goes through, with the same width rules
        function fakeLeftMenu() {
            var menu = {
                $el: $('<div></div>').appendTo($host).width(SCALE_MIN),
                btnThumbnails: button(),
                btnComments: button(),
                panelThumbnails: panel(),
                panelComments: panel(),
                isButtonInMoreMenu: function () { return false; },
                isVisible: function () { return true; },
                onBtnMenuClick: function (btn) {
                    if (btn.pressed) {
                        if (!(this.$el.width() > SCALE_MIN))
                            this.$el.width(stored || MENU_SCALE_PART);
                    } else {
                        var width = this.$el.width();
                        width > SCALE_MIN && (stored = width);
                        this.$el.width(SCALE_MIN);
                    }
                    this.panelThumbnails[this.btnThumbnails.pressed ? 'show' : 'hide']();
                    this.panelComments[this.btnComments.pressed ? 'show' : 'hide']();
                },
                showMenu: function (name) {
                    var btn = name === 'thumbnails' ? this.btnThumbnails : this.btnComments;
                    if (!btn.pressed) {
                        btn.toggle(true);
                        this.onBtnMenuClick(btn);
                    }
                },
                // the left-menu button of a panel is clicked: toggle first, then the click
                click: function (btn) {
                    btn.toggle();
                    this.onBtnMenuClick(btn);
                },
                close: function () {
                    this.$el.width(SCALE_MIN);
                    this.panelComments.hide();
                    this.btnComments.toggle(false, true);
                    this.panelThumbnails.hide();
                    this.btnThumbnails.toggle(false, true);
                }
            };
            // only one panel at a time, like the toggle group of the left menu
            [menu.btnThumbnails, menu.btnComments].forEach(function (btn) {
                btn.on('toggle', function (b, state) {
                    state && [menu.btnThumbnails, menu.btnComments].forEach(function (other) {
                        other !== b && other.pressed && other.toggle(false);
                    });
                });
            });
            return menu;
        }

        beforeEach(function () {
            $host = $('<div style="width:1600px"></div>').appendTo('body');
            stored = undefined;
            apiCalls = [];
            leftMenu = fakeLeftMenu();
            overviewBtn = button();
            thumbs = {
                thumbnailsSize: 67,
                onChangeSize: function (field, value) {
                    this.thumbnailsSize = value;
                    apiCalls.push(['zoom', value / 100]);
                }
            };
            leftMenu.panelThumbnails.on('show', function () {
                if (thumbs.pendingSize !== undefined) {
                    var size = thumbs.pendingSize;
                    thumbs.pendingSize = undefined;
                    thumbs.onChangeSize(null, size);
                }
            });
            controller = _.extend(Object.create(PDFE.Controllers.LeftMenu.prototype), {
                leftMenu: leftMenu,
                mode: {},
                api: {asc_viewerThumbnailsResize: function () { apiCalls.push(['resize']); }},
                tryToShowLeftMenu: function () {},
                getApplication: function () {
                    return {
                        getController: function (name) {
                            if (name === 'PageThumbnails') return thumbs;
                            if (name === 'ViewTab') return {view: {btnPageOverview: overviewBtn}};
                            return {getView: function () { return null; }};
                        }
                    };
                }
            });
            prevTrigger = Common.NotificationCenter.trigger;
            Common.NotificationCenter.trigger = function () {};
            Common.UI.Menu = Common.UI.Menu || {};
            prevHideAll = Common.UI.Menu.Manager;
            Common.UI.Menu.Manager = {hideAll: function () {}};
        });

        afterEach(function () {
            Common.NotificationCenter.trigger = prevTrigger;
            Common.UI.Menu.Manager = prevHideAll;
            $host.remove();
        });

        function pressOverview(state) {
            overviewBtn.pressed = state;
            controller.onPageOverview(state);
        }

        it('opens a wide page panel with small pages, and pressed again puts it back', function () {
            pressOverview(true);
            assert.isTrue(leftMenu.panelThumbnails.isVisible());
            assert.isAbove(leftMenu.$el.width(), 1000);
            assert.deepEqual(_.last(apiCalls), ['zoom', 0.05]);
            assert.include(_.map(apiCalls, _.first), 'resize', 'the zoom range is set for the wide panel first');

            pressOverview(false);
            assert.isFalse(leftMenu.btnThumbnails.pressed);
            assert.isFalse(leftMenu.panelThumbnails.isVisible());
            assert.strictEqual(leftMenu.$el.width(), SCALE_MIN);
            assert.strictEqual(stored, MENU_SCALE_PART, 'the normal width is stored, not the wide one');
            assert.strictEqual(thumbs.pendingSize, 67, 'the page size comes back when the panel is shown');
        });

        it('replaces another open panel instead of stretching it', function () {
            leftMenu.showMenu('comments');
            assert.strictEqual(leftMenu.$el.width(), MENU_SCALE_PART);

            pressOverview(true);
            assert.isFalse(leftMenu.btnComments.pressed);
            assert.isFalse(leftMenu.panelComments.isVisible());
            assert.isTrue(leftMenu.panelThumbnails.isVisible());

            leftMenu.click(leftMenu.btnThumbnails);
            assert.strictEqual(stored, MENU_SCALE_PART, 'closing the panel stores the width from before');
            assert.isFalse(overviewBtn.pressed);
        });

        it('ends when another panel is opened, and that panel gets the normal width', function () {
            pressOverview(true);
            leftMenu.click(leftMenu.btnComments);
            assert.isFalse(overviewBtn.pressed);
            assert.strictEqual(leftMenu.$el.width(), MENU_SCALE_PART);
        });

        it('ends when the left panel is closed without events (Left Panel unticked, lost connection, a plugin)', function () {
            pressOverview(true);
            leftMenu.close();
            assert.isFalse(overviewBtn.pressed);
            assert.isUndefined(stored, 'the wide width is not stored');

            leftMenu.click(leftMenu.btnThumbnails);
            assert.deepEqual(_.last(apiCalls), ['zoom', 0.67], 'the page size from before, once the panel is shown');
            assert.strictEqual(leftMenu.$el.width(), MENU_SCALE_PART);
        });

        it('keeps the page panel open when it was open before, at its width and page size', function () {
            leftMenu.showMenu('thumbnails');
            pressOverview(true);
            pressOverview(false);
            assert.isTrue(leftMenu.panelThumbnails.isVisible());
            assert.strictEqual(leftMenu.$el.width(), MENU_SCALE_PART);
            assert.deepEqual(apiCalls.slice(-2), [['resize'], ['zoom', 0.67]]);
        });

        it('keeps a page size of 0', function () {
            thumbs.thumbnailsSize = 0;
            leftMenu.showMenu('thumbnails');
            pressOverview(true);
            pressOverview(false);
            assert.deepEqual(_.last(apiCalls), ['zoom', 0]);
        });
    });
});
