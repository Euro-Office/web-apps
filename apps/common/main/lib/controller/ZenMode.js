/*
 * SPDX-License-Identifier: AGPL-3.0-only
 * SPDX-FileCopyrightText: Euro-Office contributors
 */

/**
 * ZenMode Controller
 *
 * Manages Zen mode for the editor. When activated, it hides all toolbars
 * (header, left menu, right menu, statusbar) and rulers to provide a clean,
 * distraction-free view of the document.
 *
 * Elements to be hidden in Zen mode should have the class 'zen-mode-hideable'.
 * The controller toggles the 'zen-mode' class on body, and CSS handles
 * hiding all elements with '.zen-mode-hideable' via:
 *   .zen-mode .zen-mode-hideable { display: none !important; }
 *
 * Events (Common.NotificationCenter):
 *   'zenmode:request' - command: request entering (true) or leaving (false) Zen mode
 *   'zenmode:changed' - status: broadcast after Zen mode was entered (true) or left (false)
 */

if (Common === undefined)
    var Common = {};
Common.Controllers = Common.Controllers || {};

define([
    'core',
    'jquery',
    'underscore',
    'backbone',
    'common/main/lib/util/Shortcuts',
    'common/main/lib/component/ZenModeOverlay',
    'common/main/lib/util/ScreenReaderHelper'
], function (core, $, _, Backbone) {
    'use strict';

    Common.Controllers.ZenMode = Backbone.Controller.extend(_.extend({
        initialize: function() {
            this._isZenMode = false;
            this._overlay = undefined;
            this._api = undefined;
            this._rulersShownBeforeZenMode = undefined;
            this._hiddenRulersSetting = undefined;

            // Listen for Zen mode requests
            Common.NotificationCenter.on('zenmode:request', _.bind(this._onZenModeRequest, this));

            // Shortcut registration
            var shortcuts = { [this._getToggleShortcutKeys()]: _.bind(this._onToggleShortcut, this) };
            Common.util.Shortcuts.delegateShortcuts({shortcuts: shortcuts});

            // Escape exits Zen mode; the handler is bound while Zen mode is active
            // so that handlers registered earlier (the editor itself) see the key first
            this._onKeyDown = _.bind(this._onKeyDown, this);
        },

        setApi: function(api) {
            this._api = api;
        },

        // Single source of truth for the Zen mode toggle shortcut: the keymaster
        // binding is derived from it and the ViewTab button hint is rendered from it
        _toggleShortcut: 'Ctrl+Shift+Z',

        /**
         * Keymaster key string(s) for the toggle shortcut, e.g. 'command+shift+z,ctrl+shift+z'
         */
        _getToggleShortcutKeys: function() {
            var keys = this._toggleShortcut.toLowerCase(); // 'ctrl+shift+z'
            return Common.Utils.isMac ? keys.replace('ctrl', 'command') + ',' + keys : keys;
        },

        /**
         * Platform-formatted hint suffix for the toggle shortcut, e.g. ' (Ctrl+Shift+Z)' / ' (⌘⇧Z)'
         */
        getToggleShortcutHint: function() {
            return Common.Utils.String.platformKey(this._toggleShortcut);
        },

        onLaunch: function() {
            // Create the Zen mode overlay
            this._overlay = new Common.UI.ZenModeOverlay();
            this._overlay.on('zenmode:exit', _.bind(this._onOverlayExit, this));
            this._overlay.render();
            $('body').append(this._overlay.$el);
        },

        /**
         * Handler for Zen mode requests
         * @param {boolean} active - true to enter, false to exit
         */
        _onZenModeRequest: function(active) {
            if (active) {
                this.enter();
            } else {
                this.exit();
            }
        },

        /**
         * Handler for the Ctrl+Shift+Z / Cmd+Shift+Z shortcut: toggles Zen mode.
         * Ignored in several situations (returns true, so keymaster leaves the event
         * alone and the browser's native handling applies):
         * - the event comes from a text field outside the editor (search panel,
         *   chat, comment boxes): Ctrl+Shift+Z is the browser's own redo there;
         * - a slideshow is running: #pe-preview covers the whole editor, so the
         *   toggle would only change state behind the overlay;
         * - a full-view panel is open (File menu, About): entering Zen mode would
         *   hide the panel and, for the File menu, leave the editor's key events
         *   disabled (FileMenu.show turns them off), so typing would do nothing.
         *   Opening a panel from Zen mode already exits Zen mode
         *   (LeftMenu.showMenu), so only entering needs this guard.
         * - the document is not ready yet: the View tab button is locked with
         *   Common.enumLock.disableOnStart until then, and setApi() runs in
         *   onDocumentContentReady (every editor), the same moment
         *   activateControls() releases that lock — gating on the api keeps the
         *   shortcut in sync with the button.
         */
        _onToggleShortcut: function(e) {
            if (!this._api) {
                return true;
            }
            // A slideshow is running: checked in the DOM, like the full-view
            // panel check below, so no controller wiring is needed
            if (window.PE && window.PE.getController('DocumentHolder').isPreviewVisible) {
                return true;
            }
            if (e) {
                var target = e.target;
                // The editor's own keyboard input (sdkjs textarea#area_id and
                // plugin frames) must still toggle while typing in the document.
                var isTextField = /^(INPUT|TEXTAREA)$/.test(target.tagName) || target.isContentEditable;
                var inEditor = target.id === 'area_id' ||
                    (target.id && window.g_asc_plugins && window.g_asc_plugins.checkRunnedFrameId(target.id));
                if (isTextField && !inEditor) {
                    return true;
                }
                e.preventDefault();
                e.stopPropagation();
            }
            // Checked in the DOM, like the Esc handler checks .modals-mask and
            // .asc-window: the full-view panel classes come from the shared
            // Viewport.template of every editor, so no controller wiring is
            // needed and any panel using these classes is covered.
            if (!this._isZenMode &&
                $('.toolbar-fullview-panel:visible, .left-menu-full-ct:visible').length) {
                return true;
            }
            this._onZenModeRequest(!this._isZenMode);
            return false;
        },

        /**
         * Enter Zen mode
         */
        enter: function() {
            if (this._isZenMode) return;

            this._isZenMode = true;

            // Exit on Escape while Zen mode is active
            $(document).on('keydown.zenmode', this._onKeyDown);

            // Hide the rulers through the api as well: the CSS hiding alone leaves the
            // viewer (sdkjs) positioning the document with the ruler offsets, so the
            // rulers' space is not reclaimed. The user's setting is restored on exit.
            if (this._api && this._api.asc_GetViewRulers && this._api.asc_SetViewRulers) {
                this._rulersShownBeforeZenMode = this._api.asc_GetViewRulers();
                this._api.asc_SetViewRulers(false);
            }

            // Keep the positioning flag in sync: while the rulers are hidden, the
            // paste button and equation toolbar must not be shifted by the ruler
            // size (DocumentHolderExt reads this flag). In-memory only, restored on exit.
            this._hiddenRulersSetting = Common.Utils.InternalSettings.get("de-hidden-rulers");
            Common.Utils.InternalSettings.set("de-hidden-rulers", true);

            // Collapse an open toolbar "More" panel (narrow screens) so it does not
            // stay expanded after the toolbars are hidden and Zen mode is left again
            var toolbarController = this.getApplication().getController('Toolbar');
            toolbarController && toolbarController.toolbar && toolbarController.toolbar.hideMoreBtns &&
                toolbarController.toolbar.hideMoreBtns();

            // Add Zen mode class to body for complete coverage
            $('body').addClass('zen-mode');

            // Show the Zen mode overlay
            if (this._overlay) {
                this._overlay.show();
            }

            // Trigger window resize event to ensure all UI components update their layout
            $(window).trigger('resize');

            // Announce the state change to screen readers (WCAG 2.1, 4.1.3)
            this._announceScreenReader(true);

            // Notify that Zen mode has been entered
            Common.NotificationCenter.trigger('zenmode:changed', true);

            // Return the focus to the document: the Zen Mode button keeps it and is then hidden
            Common.NotificationCenter.trigger('edit:complete');
        },

        /**
         * Exit Zen mode
         */
        exit: function() {
            if (!this._isZenMode) return;

            this._isZenMode = false;

            // Stop listening for Escape
            $(document).off('keydown.zenmode', this._onKeyDown);

            // Hide the Zen mode overlay first
            if (this._overlay) {
                this._overlay.hide();
            }

            // Remove Zen mode class from body
            $('body').removeClass('zen-mode');

            // Restore the ruler state from before Zen mode
            if (this._api && this._api.asc_SetViewRulers && this._rulersShownBeforeZenMode !== undefined) {
                this._api.asc_SetViewRulers(this._rulersShownBeforeZenMode);
                this._rulersShownBeforeZenMode = undefined;
            }

            // Restore the positioning flag saved on enter
            if (this._hiddenRulersSetting !== undefined) {
                Common.Utils.InternalSettings.set("de-hidden-rulers", this._hiddenRulersSetting);
                this._hiddenRulersSetting = undefined;
            }

            // Trigger window resize event to ensure all UI components update their layout
            $(window).trigger('resize');

            // Announce the state change to screen readers (WCAG 2.1, 4.1.3)
            this._announceScreenReader(false);

            // Notify that Zen mode has been exited
            Common.NotificationCenter.trigger('zenmode:changed', false);
        },

        /**
         * Send the Zen mode state change to the screen reader.
         * @param {boolean} active - true when entering, false when leaving
         */
        _announceScreenReader: function(active) {
            var text = active
                ? Common.Locale.get('textZenModeEntered', {name: 'Common.Translation', default: 'Press Esc to exit Zen Mode.'})
                : Common.Locale.get('textZenModeExited', {name: 'Common.Translation', default: 'Zen Mode exited'});
            Common.Utils.ScreenReaderHelper && Common.Utils.ScreenReaderHelper.speech(text);
        },

        /**
         * The overlay exit button hides itself when leaving Zen mode; hand the
         * focus it still holds back to the document. Fired here and not inside
         * exit() so the LeftMenu.showMenu exit path keeps the focus on the
         * File menu or panel that is opening.
         */
        _onOverlayExit: function() {
            this.exit();
            Common.NotificationCenter.trigger('edit:complete');
        },

        /**
         * Handler for keyboard events (ESC to exit Zen mode)
         */
        _onKeyDown: function(e) {
            if (e.keyCode !== Common.UI.Keys.ESC) return;

            // An Esc the editor consumed for its own special mode (draw table, draw
            // shape, format painter, marker format, ink drawer, eyedropper, shape
            // deselection, cell edit, slideshow navigation, ...) never reaches this
            // handler: sdkjs sets the keydownresult_PreventPropagation bit in the
            // OnKeyDown return value for a consumed Esc, and the target-phase glue
            // (HtmlPage.js) stopPropagation()s the native event, so it does not
            // bubble to document. Zen mode stays on a consumed Esc; only the next,
            // plain one exits.

            // a modal window is open: its own Esc handling (closing the dialog) wins
            if (parseInt($('.modals-mask').attr('counter') || '0', 10) > 0) return;

            // a non-modal window (search bar, SSE filter dropdown, comment popover)
            // has the focus: it handles Esc itself, so Zen mode stays
            if ($(e.target).closest('.asc-window').length) return;

            // keymaster (Common.util.Shortcuts) preventDefaults every Esc that matches a
            // registered shortcut, so an already-prevented event is not a signal that the
            // editor consumed the key; Zen mode always exits on plain Esc instead
            this.exit();
            e.preventDefault();
            e.stopPropagation();
        }

    }, Common.Controllers.ZenMode || {}));

    return Common.Controllers.ZenMode;
});
