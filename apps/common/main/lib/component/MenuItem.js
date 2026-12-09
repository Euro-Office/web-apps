/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * This program is a free software product. You can redistribute it and/or
 * modify it under the terms of the GNU Affero General Public License (AGPL)
 * version 3 as published by the Free Software Foundation, together with the
 * additional terms provided in the LICENSE file.
 *
 * This program is distributed WITHOUT ANY WARRANTY; without even the implied
 * warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. For
 * details, see the GNU AGPL at: https://www.gnu.org/licenses/agpl-3.0.html
 *
 * You can contact Ascensio System SIA by email at info@onlyoffice.com
 * or by postal mail at 20A-6 Ernesta Birznieka-Upisha Street, Riga,
 * LV-1050, Latvia, European Union.
 *
 * The interactive user interfaces in modified versions of the Program
 * are required to display Appropriate Legal Notices in accordance with
 * Section 5 of the GNU AGPL version 3.
 *
 * No trademark rights are granted under this License.
 *
 * All non-code elements of the Product, including illustrations,
 * icon sets, and technical writing content, are licensed under the
 * Creative Commons Attribution-ShareAlike 4.0 International License:
 * https://creativecommons.org/licenses/by-sa/4.0/legalcode
 *
 * This license applies only to such non-code elements and does not
 * modify or replace the licensing terms applicable to the Program's
 * source code, which remains licensed under the GNU Affero General
 * Public License v3.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/*
 * SPDX-FileCopyrightText: Euro-Office contributors
 * Modified by Euro-Office contributors, see MODIFICATIONS.txt
 */
/**
 *  MenuItem.js
 *
 *  A base class for all menu items that require menu-related functionality such as click handling,
 *  sub-menus, icons, etc.
 *
 *  Created on 1/27/14
 *
 */

/**
 *  Default template
 *
 *  Simple menu item:
 *  <li><a href="#">Caption</a></li>
 *
 *  Separator:
 *  <li class="divider"></li>
 *
 *  Menu item with sub-menu:
 *  <li class="dropdown-submenu">
 *      <a href="#">Sub-menu item</a>
 *      <ul class="dropdown-menu"></ul>
 *  </li>
 *
 *
 *  Example usage:
 *
 *      new Common.UI.MenuItem({
 *          caption: 'View Compact Toolbar',
 *          checkable: true,
 *          menu: {
 *              items: [
 *                  { caption: 'Menu item 1', value: 'value-1' },
 *                  { caption: 'Menu item 2', value: 'value-2' },
 *                  new Common.UI.MenuItem({ caption: 'Menu item 3', value: 'value-3' })
 *              ]
 *          }
 *      });
 *
 *  @property {Object} value
 *
 *  @property {Common.UI.Menu} menu
 *
 *
 */


if (Common === undefined)
    var Common = {};

define([
    'common/main/lib/component/BaseView',
    'common/main/lib/component/ToggleManager'
], function () {
    'use strict';
    /**
     * Icon markup for a menu item.
     *
     * Sprite icons are drawn from the symbol sheet, the way Common.UI.Button
     * does it. The <span> this used to emit was painted by a CSS background
     * from apps/<editor>/main/resources/less/sprites -- files that no longer
     * exist, generating PNG sprites the build no longer produces -- so every
     * menu icon in every editor came out as an empty box. The artwork was
     * never missing: the symbols are all in the shipped icons.svg.
     *
     * A class that is not a sprite name still gets the span: ColorButton's
     * swatches and the border-colour pickers use one as a coloured block, not
     * as an icon.
     *
     * uni-scale is what tells bigscaling.less this svg is valid at any device
     * pixel ratio, which is also how Button marks its own icons.
     *
     * @param {String} iconCls the item's iconCls
     * @return {String} markup for the icon element
     */
    Common.UI.menuItemIconMarkup = function (iconCls) {
        var cls = iconCls || '',
            match = /btn-[^\s]+/.exec(cls);
        return match
            ? '<svg class="menu-item-icon uni-scale ' + cls + '"><use href="#' + match[0] + '"></use></svg>'
            : '<span class="menu-item-icon ' + cls + '"></span>';
    };


    Common.UI.MenuItem = Common.UI.BaseView.extend({
        options : {
            id          : null,
            cls         : '',
            style       : '',
            hint        : false,
            checkable   : false,
            checked     : false,
            allowDepress: false,
            disabled    : false,
            visible     : true,
            value       : null,
            toggleGroup : null,
            iconCls     : '',
            menu        : null,
            canFocused  : true,
            dataHint    : '',
            dataHintDirection: '',
            dataHintOffset: '',
            dataHintTitle: '',
            scaling: true,
            header      : ''
        },

        tagName : 'li',

        template: _.template([
            '<% if (header) { %><span class="menu-item-header"><%- header %></span><% } %><% if (caption) { %><a id="<%= id %>" class="menu-item" <% if (_.isEmpty(iconCls)) { %> data-no-icon <% } %> style="<%= style %>" <% if(options.canFocused) { %> tabindex="-1" type="menuitem" <% }; if(!_.isUndefined(options.stopPropagation)) { %> data-stopPropagation="true" <% }; if(!_.isUndefined(options.dataHint)) { %> data-hint="<%= options.dataHint %>" <% }; if(!_.isUndefined(options.dataHintDirection)) { %> data-hint-direction="<%= options.dataHintDirection %>" <% }; if(!_.isUndefined(options.dataHintOffset)) { %> data-hint-offset="<%= options.dataHintOffset %>" <% }; if(options.dataHintTitle) { %> data-hint-title="<%= options.dataHintTitle %>" <% }; %> >',
                '<% if (!_.isEmpty(iconCls)) { %>',
                    '<%= Common.UI.menuItemIconMarkup(iconCls) %>',
                '<% } else if (!_.isEmpty(iconImg)) { %>',
                    '<img src="<%= iconImg %>" class="menu-item-icon">',
                '<% } %>',
                '<%- caption %>',
            '</a>',
            '<% } %>'
        ].join('')),

        initialize : function(options) {
            Common.UI.BaseView.prototype.initialize.call(this, options);

            var me = this;

            this.id             = me.options.id || Common.UI.getId();
            this.cls            = me.options.cls;
            this.style          = me.options.style;
            this.caption        = me.options.caption;
            this.menu           = me.options.menu || null;
            this.checkable      = me.options.checkable;
            this.checked        = me.options.checked;
            me.allowDepress     = me.options.allowDepress;
            this.disabled       = me.options.disabled;
            this.visible        = me.options.visible;
            this.value          = me.options.value;
            this.toggleGroup    = me.options.toggleGroup;
            this.template       = me.options.template || this.template;
            this.iconCls        = me.options.iconCls;
            this.iconImg        = me.options.iconImg;
            this.hint           = me.options.hint;
            this.rendered       = false;
            this.header         = me.options.header;

            if (this.menu !== null && !(this.menu instanceof Common.UI.Menu) && !(this.menu instanceof Common.UI.MenuSimple)) {
                this.menu = new Common.UI.Menu(_.extend({}, me.options.menu));
            }

            if (me.options.el)
                this.render();
        },

        render: function() {
            var me = this,
                el = me.$el || $(this.el);

            me.cmpEl = el;
            me.trigger('render:before', me);

            if (me.caption === '--') {
                el.addClass('divider');
            } else {
                if (!this.rendered) {
                    el.off('click');
                    Common.UI.ToggleManager.unregister(me);

                    el.html(this.template({
                        id      : me.id,
                        caption : me.caption,
                        iconCls : me.iconCls,
                        iconImg : me.iconImg,
                        style   : me.style,
                        options : me.options,
                        header  : me.header 
                    }));

                    if (me.menu) {
                        el.addClass('dropdown-submenu');

                        me.menu.render(el);
                        el.mouseenter(_.bind(me.menu.alignPosition, me.menu));
//                        el.focusin(_.bind(me.onFocusItem, me));
                        el.focusout(_.bind(me.onBlurItem, me));
                        el.hover(
                            _.bind(me.onHoverItem, me),
                            _.bind(me.onUnHoverItem, me)
                        );
                    }

                    var firstChild = el.children(':first');

                    if (this.checkable && firstChild) {
                        firstChild.toggleClass('checkable', this.checkable);
                        firstChild.toggleClass('no-checkmark', this.options.checkmark===false);
                        firstChild.toggleClass('checked', this.checked);
                        if (!_.isEmpty(this.iconCls)) {
                            firstChild.css('background-image', 'none');
                        }
                    }

                    if (me.options.hint) {
                        this.createHint();
                    }

                    if (this.cls)
                        el.addClass(this.cls);

                    if (this.disabled)
                        el.toggleClass('disabled', this.disabled);

                    el.on('click',      _.bind(this.onItemClick, this));
                    el.on('mousedown',  _.bind(this.onItemMouseDown, this));

                    Common.UI.ToggleManager.register(me);

                    if (me.options.scaling !== false && me.iconCls) {
                        el.attr('ratio', 'ratio');
                        me.applyScaling(Common.UI.Scaling.currentRatio());

                        el.on('app:scaling', function (e, info) {
                            if ( me.options.scaling != info.ratio ) {
                                me.applyScaling(info.ratio);
                            }
                        });
                    }
                }
            }
            if (!this.visible)
                this.setVisible(this.visible);

            me.rendered = true;

            me.trigger('render:after', me);

            return this;
        },

        createHint: function() {
            if(!this.cmpEl) return;

            this.cmpEl.attr('data-toggle', 'tooltip');
            this.cmpEl.tooltip({
                title       : this.options.hint,
                placement   : this.options.hintAnchor||function(tip, element) {
                    var pos = Common.Utils.getBoundingClientRect(element),
                        actualWidth = tip.offsetWidth,
                        actualHeight = tip.offsetHeight,
                        innerWidth = Common.Utils.innerWidth(),
                        innerHeight = Common.Utils.innerHeight();
                    var top = pos.top,
                        left = pos.left + pos.width + 2;
                    if (top + actualHeight > innerHeight) {
                        top = innerHeight - actualHeight - 2;
                    }
                    if (left + actualWidth > innerWidth) {
                        left = pos.left - actualWidth - 2;
                    }
                    Common.Utils.setOffset($(tip),{top: top,left: left}).addClass('in');
                }
            });
        },

        updateHint: function(hint) {
            this.options.hint = hint;
            if (!this.rendered) return;

            this.cmpEl.tooltip('destroy');
            this.createHint();
        },

        setCaption: function(caption) {
            this.caption = caption;

            if (this.rendered)
                this.cmpEl.find('> a').contents().last()[0].textContent = caption;
        },

        setIconCls: function(iconCls) {
            if (this.rendered) {
                var firstChild = this.cmpEl.children(':first');
                if (firstChild.length) {
                    // Guarding on this.iconCls instead would strand an item
                    // the first time it is set empty: DocumentHolderExt calls
                    // setIconCls('') when the selection has no shape, and the
                    // btn-* it passes on the next selection would never reach
                    // the DOM again. MenuItemCustom's <img> is left out -- a
                    // plugin icon is not ours to swap.
                    var iconEl = firstChild.find('span.menu-item-icon, svg.menu-item-icon'),
                        wasSprite = iconEl.length > 0 && iconEl[0].nodeName.toLowerCase() === 'svg',
                        isSprite = /btn-[^\s]+/.test(iconCls || '');

                    if (iconEl.length && (iconEl.length > 1 || wasSprite !== isSprite)) {
                        // The element kind follows the class: a sprite name is
                        // an <svg><use> into icons.svg, anything else a <span>
                        // the colour pickers paint as a swatch. Crossing from
                        // one to the other has to replace the element -- a
                        // span has no <use> to repoint, and an svg left
                        // holding a swatch class draws nothing at all.
                        // More than one of them means applyScaling injected an
                        // svg beside the span a hand-written template printed.
                        // wasSprite reads the first in document order, which is
                        // that span, so the pair looks unchanged on the way to
                        // a swatch class and the leftover svg would keep its
                        // <use> and draw an empty box. Collapse to one element
                        // whenever there is more than one, whatever the kind.
                        iconEl.first().replaceWith(Common.UI.menuItemIconMarkup(iconCls));
                        iconEl.slice(1).remove();
                    } else {
                        iconEl.removeClass(this.iconCls).addClass(iconCls);
                        // Neither <use> carries a class, the template's
                        // nor the one applyScaling injects, so match on the
                        // icon element that holds it.
                        var svgIcon = firstChild.find('.menu-item-icon use');
                        if (svgIcon.length) {
                            var re_icon_name = /btn-[^\s]+/.exec(iconCls),
                                icon_name = re_icon_name ? re_icon_name[0] : "null";
                            svgIcon.attr('href', '#' + icon_name);
                        }
                    }
                }
            }
            this.iconCls = iconCls;
        },

        setChecked: function(check, suppressEvent) {
            this.toggle(check, suppressEvent);
        },

        isChecked: function() {
            return this.checked;
        },

        setDisabled: function(disabled) {
            this.disabled = !!disabled;

            if (this.rendered)
                this.cmpEl.toggleClass('disabled', this.disabled);
        },

        isDisabled: function() {
            return this.disabled;
        },

        toggle: function(toggle, suppressEvent) {
            var state = toggle === undefined ? !this.checked : !!toggle;

            if (this.checkable) {
                this.checked = state;

                if (this.rendered) {
                    var firstChild = this.cmpEl.children(':first');

                    if (firstChild) {
                        firstChild.toggleClass('checked', this.checked);
                        if (!_.isEmpty(this.iconCls)) {
                            firstChild.css('background-image', 'none');
                        }
                    }
                }

                if (!suppressEvent)
                    this.trigger('toggle', this, state);
            }
        },

        onItemMouseDown: function(e) {
            Common.UI.HintManager && Common.UI.HintManager.isHintVisible() && Common.UI.HintManager.clearHints(false, true);
            if (e.which != 1) {
                e.preventDefault();
                e.stopPropagation();

                return false;
            }
            e.stopPropagation();
        },

        onItemClick: function(e) {
            if (e.which != 1 && (e.which !== undefined || this.menu))
                return false;

            if (!this.disabled && (this.allowDepress || !(this.checked && this.toggleGroup)) && !this.menu)
                this.setChecked(!this.checked);

            if (this.menu) {
                if (e.target.id == this.id) {
                    this._doHover(e);
                    return false;
                }

                if (!this.menu.isOver)
                    this.cmpEl.removeClass('over');

                return;
            }

            if (!this.disabled) {
                this.trigger('click', this, e);
            } else {
                return false;
            }
        },

        onHoverItem: function(e) {
            this._doHover(e);
//            $('a', this.cmpEl).focus();
        },

        onUnHoverItem: function(e) {
            this._doUnHover(e);
//            $('a', this.cmpEl).blur();
        },

//        onFocusItem: function(e) {
//            this._doHover(e);
//        },

        onBlurItem: function(e) {
            this._doUnHover(e);
        },

        _doHover: function(e) {
            var me = this;

            if (me.menu && !me.disabled) {
                clearTimeout(me.hideMenuTimer);

                me.cmpEl.trigger('show.bs.dropdown');
                me.expandMenuTimer = _.delay(function(){
                    me.cmpEl.addClass('over');
                    me.cmpEl.trigger('shown.bs.dropdown');
                }, 200);
            }
        },

        _doUnHover: function(e) {
            var me = this;
            if (me.cmpEl.hasClass('dropdown-submenu') && me.cmpEl.hasClass('over') &&
               (e && e.relatedTarget && me.cmpEl.find(e.relatedTarget).length>0 || me.cmpEl.hasClass('focused-submenu'))) {
                // When focus go from menuItem to it's submenu don't hide this submenu
                me.cmpEl.removeClass('focused-submenu');
                return;
            }
            if (me.menu && !me.disabled) {
                clearTimeout(me.expandMenuTimer);

                me.hideMenuTimer = _.delay(function(){
                    if (!me.menu.isOver)
                        me.cmpEl.removeClass('over');
                }, 200);

                if (e && e.type !== 'focusout') { // when mouseleave from clicked menu item with submenu
                    var focused = me.cmpEl.children(':focus');
                    if (focused.length>0) {
                        focused.blur();
                        me.cmpEl.closest('ul').focus();
                    }
                }
            }
        },

        setMenu: function (m) {
            if (m && _.isObject(m) && _.isFunction(m.render)){
                if (this.rendered) {
                    if (this.menu && (this.menu instanceof Common.UI.Menu || this.menu instanceof Common.UI.MenuSimple)) {
                        Common.UI.Menu.Manager.unregister(this.menu);
                        this.menu.cmpEl && this.menu.cmpEl.remove();
                    }
                    this.menu = m;
                    var el = this.cmpEl;
                    el.addClass('dropdown-submenu');
                    this.menu.render(el);
                    el.mouseenter(_.bind(this.menu.alignPosition, this.menu));
                    el.focusout(_.bind(this.onBlurItem, this));
                    el.hover(
                        _.bind(this.onHoverItem, this),
                        _.bind(this.onUnHoverItem, this)
                    );
                } else
                    this.menu = m;
            }
        },

        applyScaling: function (ratio) {
            var me = this;
            if (me.options.scaling != ratio) {
                me.options.scaling = ratio;
                var firstChild = this.cmpEl.children(':first');

                if (ratio > 2) {
                    // Only a sprite name has a symbol to point at. A class
                    // that is not one is a colour swatch, and injecting an
                    // <svg><use href="#null"> beside it drew an empty box over
                    // the colour. Sprite items already carry the svg the
                    // template printed, so nothing is injected for them
                    // either; this is left for a hand-written template that
                    // still emits the old <span class="menu-item-icon btn-">.
                    // The markup is the helper's, so the shape of a menu icon
                    // is written down in exactly one place.
                    if (/btn-[^\s]+/.test(me.iconCls || '') && !firstChild.find('svg.menu-item-icon').length) {
                        firstChild.find('span.menu-item-icon').after(Common.UI.menuItemIconMarkup(me.iconCls));
                    }
                }
            }
        }
    });

    Common.UI.MenuItemSeparator = function(options) {
        options = options || {};
        options.caption = '--';
        return new Common.UI.MenuItem(options);
    };

    Common.UI.MenuItemCustom = Common.UI.MenuItem.extend(_.extend({
        initialize : function(options) {
            Common.UI.MenuItem.prototype.initialize.call(this, options);

            this.isCustomItem = true;
            this.baseUrl = options.baseUrl || '';
            this.iconsSet = Common.UI.iconsStr2IconsObj(options.iconsSet || ['']);
            var icons = Common.UI.getSuitableIcons(this.iconsSet);
            this.iconImg = this.baseUrl + icons['normal'];
        },

        render: function () {
            Common.UI.MenuItem.prototype.render.call(this);

            if (this.options.scaling !== false) {
                var me = this;
                me.cmpEl.attr('ratio', 'ratio');
                me.cmpEl.on('app:scaling', function (e, info) {
                    me.applyScaling(info.ratio);
                });
            }

            this.updateIcon();
            Common.NotificationCenter.on('uitheme:changed', this.updateIcons.bind(this));
            return this;
        },

        updateIcons: function() {
            var icons = Common.UI.getSuitableIcons(this.iconsSet);
            this.iconImg = this.baseUrl + icons['normal'];
            this.updateIcon();
        },

        updateIcon: function() {
            this.cmpEl && this.cmpEl.find('img.menu-item-icon').attr('src', this.iconImg).addClass('custom-icon');
        },

        applyScaling: function (ratio) {
            if ( this.options.scaling !== ratio ) {
                this.options.scaling = ratio;
                this.updateIcons();
            }
        }
    }, Common.UI.MenuItemCustom || {}));
});