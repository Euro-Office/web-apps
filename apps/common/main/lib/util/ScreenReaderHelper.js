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


const helper = function() {
    let $elem;

    const set_enabled = function(enabled) {
        if ( enabled ) {
            if ( !$elem ) {
                if ( ($elem = $('div[aria-live]')).length == 0 ) {
                    // role="status" implies aria-live="polite" + aria-atomic="true"; the explicit
                    // aria-live attribute stays because set_enabled finds the region via div[aria-live].
                    // Polite, so status messages (e.g. "Press Esc to exit Zen Mode.") don't interrupt speech.
                    const tmpl = '<div role="status" aria-live="polite" class="sr-only" style=""></div>'
                    $elem = $(tmpl).appendTo($('body'));
                }
            }
        } else {
            if ( $elem ) {
                $elem.remove($elem);
                $elem = undefined;
            }
        }
    }

    const set_text_to_speech = function(text) {
        if ( !$elem ){
            set_enabled(true);
        }

        $elem.text('');
        setTimeout(function(e) {
            $elem.text(text);
        }, 0);
    }

    return {
        setEnabled: set_enabled,
        disable: function() { set_enabled(false); },
        speech: set_text_to_speech,
    }
}

!window.Common && (window.Common = {});
!Common.Utils && (Common.Utils = {});

Common.Utils.ScreenReaderHelper = new helper();

// Create the aria-live region up front (on DOM ready). If it were only created
// lazily by the first speech() call, that first text set would be treated as the
// region's initial content and not announced (Chromium/WebKit); with the region
// already in the DOM, the first speech is a real change and gets announced.
var enableOnReady = function() { Common.Utils.ScreenReaderHelper.setEnabled(true); };
if (document.readyState === 'loading') {
    // once: the listener removes itself after firing — it is only needed until DOM ready
    document.addEventListener('DOMContentLoaded', enableOnReady, { once: true });
} else {
    enableOnReady();
}
