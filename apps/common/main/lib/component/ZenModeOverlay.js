/*
 * SPDX-License-Identifier: AGPL-3.0-only
 * SPDX-FileCopyrightText: Euro-Office contributors
 */

/**
 * ZenModeOverlay - Overlay component for Zen mode
 *
 * This component provides an overlay that appears when entering Zen mode.
 * It contains controls for exiting Zen mode and manages the exit hint attached
 * to the exit button.
 */

define([
    'common/main/lib/component/BaseView',
    'common/main/lib/component/Button',
    'common/main/lib/component/SynchronizeTip'
], function() {
    'use strict';

    Common.UI.ZenModeOverlay = Common.UI.BaseView.extend({
        className: 'zen-mode-overlay',

        initialize: function(options) {
            Common.UI.BaseView.prototype.initialize.call(this, options);
            this.options = this.options || {};
            this._exitHint = undefined;
            // same localStorage pattern as the sync tip in Toolbar.js ('de-hide-synch')
            this._showExitHint = !Common.localStorage.getBool('zenmode-exit-hint');

            var exitCaption = this.options.exitButtonCaption ||
                Common.Locale.get('textExitZenMode', {name: 'Common.Translation', default: 'Exit Zen Mode'});

            this.exitButton = new Common.UI.Button({
                id: 'zen-mode-exit-btn',
                cls: 'btn-toolbar zen-mode-exit-btn',
                iconCls: 'btn-preview-exit-fullscreen',
                caption: exitCaption,
                hint: exitCaption + Common.Utils.String.platformKey('Esc'),
                hintAnchor: 'top',
                dataHint: '0',
                dataHintDirection: 'top'
            });

            this.exitButton.on('click', this.onExitClick, this);
        },

        render: function() {
            var me = this;
            me.$el.html([
                '<div class="zen-mode-overlay-inner">',
                    '<div class="zen-mode-overlay-content"></div>',
                '</div>'
            ].join(''));

            me.exitButton && me.exitButton.render(me.$el.find('.zen-mode-overlay-content'));

            return this;
        },

        show: function() {
            Common.UI.BaseView.prototype.show.call(this);

            // Show the exit hint unless the user picked "Don't show this message again";
            // same localStorage pattern as the sync tip in Toolbar.js ('de-hide-synch')
            if (!this._showExitHint) {
                return;
            }

            // The tip is created directly (not via TooltipManager), so apply the
            // same RTL placement flip that TooltipManager._showTip does for its
            // tips: above the button, arrow pointing at it.
            const hintPlacement = Common.UI.isRTL() ? 'top-right' : 'top-left';
            this._exitHint = new Common.UI.SynchronizeTip({
                target: this.$el.find('#zen-mode-exit-btn'),
                placement: hintPlacement,
                text: Common.Locale.get('textZenModeExitHint', {name: 'Common.Translation', default: 'Press Esc or click this button to exit Zen Mode.'}),
                showLink: true, // "Don't show this message again"
                showButton: false,
                closable: true,
                extCls: 'colored',
                style: 'min-width:200px;max-width:250px;',
                automove: true
            });
            this._exitHint.on('dontshowclick', function () {
                this._showExitHint = false;
                Common.localStorage.setItem('zenmode-exit-hint', 1);
                this._exitHint && this._exitHint.hide();
            }, this);
            this._exitHint.on('closeclick', function () {
                this._exitHint && this._exitHint.hide();
            }, this);
            this._exitHint.show();
        },

        hide: function() {
            Common.UI.BaseView.prototype.hide.call(this);

            // Close the exit-hint if it is still visible
            if (this._exitHint) {
                this._exitHint.close();
                this._exitHint = undefined;
            }
        },

        onExitClick: function(e) {
            this.fireEvent('zenmode:exit', [this]);
        }
    });

    return Common.UI.ZenModeOverlay;
});
