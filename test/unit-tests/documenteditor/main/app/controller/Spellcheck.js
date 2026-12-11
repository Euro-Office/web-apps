/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// The controller only needs the view module to exist; the view itself is stubbed below.
window.DE = window.DE || {};
DE.Controllers = DE.Controllers || {};
DE.Views = DE.Views || {};
define('documenteditor/main/app/view/Spellcheck', [], function () {});

define([
    'common/main/lib/util/utils',
    'documenteditor/main/app/controller/Spellcheck'
], function () {
    describe('DE.Controllers.Spellcheck', function () {
        var controller, calls;

        // sdkjs main before sdkjs#228: no asc_setSpellCheckErrorsLimit, asc_GetSpellCheckState, asc_nextWord
        function oldApi() {
            return {
                asc_registerCallback: function () {},
                asc_replaceMisspelledWord: function () { calls.push(['asc_replaceMisspelledWord']); },
                getSelectedElements: function () { return []; }
            };
        }

        function newApi() {
            var api = oldApi();
            api.asc_setSpellCheckErrorsLimit = function (limit) { calls.push(['asc_setSpellCheckErrorsLimit', limit]); };
            api.asc_GetSpellCheckState = function () {
                calls.push(['asc_GetSpellCheckState']);
                return {'Checked': 1, 'Total': 1, 'IsComplete': true, 'IsStopped': false, 'MissingLanguages': []};
            };
            api.asc_nextWord = function () { calls.push(['asc_nextWord']); return false; };
            return api;
        }

        function label() {
            return {
                value: '',
                text: function (value) { this.value = value; return this; },
                toggleClass: function () { return this; },
                addClass: function () { return this; }
            };
        }

        beforeEach(function () {
            calls = [];
            controller = Object.create(DE.Controllers.Spellcheck.prototype);
            controller.panelSpellcheck = {
                rendered: true,
                isVisible: function () { return true; },
                focus: function () {},
                lblSkipped: label(),
                txtSkippedLocked: '{0} occurrences were not changed because they are locked.',
                txtSkippedLockedOne: '1 occurrence was not changed because it is locked.'
            };
        });

        it('reports the sdkjs#228 API as missing on an older sdkjs', function () {
            controller.api = oldApi();
            assert.isFalse(controller.isSupported());
            controller.api = newApi();
            assert.isTrue(controller.isSupported());
        });

        it('checks a given API object before setApi has run', function () {
            controller.api = undefined;
            assert.isFalse(controller.isSupported(oldApi()));
            assert.isTrue(controller.isSupported(newApi()));
        });

        it('does not throw when the panel is hidden on an older sdkjs', function () {
            controller.api = oldApi();
            assert.doesNotThrow(function () { controller.onHidePanel(); });
            assert.deepEqual(calls, []);
        });

        it('does not call the new API when the panel is shown on an older sdkjs', function () {
            controller.api = oldApi();
            assert.doesNotThrow(function () { controller.onShowPanel(); });
            assert.doesNotThrow(function () { controller.findNext(); });
            assert.doesNotThrow(function () { controller.updateMissingLanguages(); });
            assert.deepEqual(calls, []);
        });

        it('restores the error limit when the panel is hidden', function () {
            controller.api = newApi();
            controller.onHidePanel();
            assert.deepEqual(calls, [['asc_setSpellCheckErrorsLimit', true]]);
        });

        it('uses the singular for one skipped occurrence', function () {
            assert.equal(controller.getSkippedText(0), '');
            assert.equal(controller.getSkippedText(1), '1 occurrence was not changed because it is locked.');
            assert.equal(controller.getSkippedText(3), '3 occurrences were not changed because they are locked.');
        });

        it('shows the skipped count in the panel', function () {
            controller.showSkipped(1);
            assert.equal(controller.panelSpellcheck.lblSkipped.value, '1 occurrence was not changed because it is locked.');
            controller.showSkipped(0);
            assert.equal(controller.panelSpellcheck.lblSkipped.value, '');
        });
    });
});
