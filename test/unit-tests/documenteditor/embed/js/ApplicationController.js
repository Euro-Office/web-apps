/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// The embedded viewer controller is a plain script that sets itself up from
// globals, so stub the few it touches while it creates its api, and collect
// the warnings it shows.
(function () {
    window.DE = window.DE || {};
    window.common = window.common || {};
    common.localStorage = common.localStorage || {setId: function () {}, setKeysFilter: function () {}, sync: function () {}};
    common.controller = common.controller || {};
    common.controller.SearchBar = common.controller.SearchBar || {init: function () {}, setApi: function () {}};
    common.controller.modals = common.controller.modals || {init: function () {}};
})();

define([
    'common/embed/lib/util/utils',
    'documenteditor/embed/js/ApplicationController'
], function () {
    describe('DE.ApplicationController PDF link question (embedded viewer)', function () {
        var callbacks = {},
            warnings, previousShowWarning;

        before(function () {
            var previous = {Asc: window.Asc, Gateway: Common.Gateway, onbeforeunload: window.onbeforeunload},
                url = window.location.href;
            // create() also hooks window resize and modal events to the api for good.
            window.Asc = {PDFEditorApi: function () {
                return {
                    asc_registerCallback: function (name, fn) { callbacks[name] = fn; },
                    asc_enableKeyEvents: function () {},
                    Resize: function () {}
                };
            }};
            Common.Gateway = {on: function () {}, appReady: function () {}};
            // The controller only registers the PDF callbacks for a PDF.
            history.replaceState(history.state, '', '?fileType=pdf');
            try {
                DE.ApplicationController.create();
            } finally {
                history.replaceState(history.state, '', url);
                window.Asc = previous.Asc;
                Common.Gateway = previous.Gateway;
                window.onbeforeunload = previous.onbeforeunload;
            }
        });

        beforeEach(function () {
            warnings = [];
            previousShowWarning = common.controller.modals.showWarning;
            common.controller.modals.showWarning = function (config) { warnings.push(config); };
        });

        afterEach(function () {
            common.controller.modals.showWarning = previousShowWarning;
        });

        it('offers to open web and mail addresses only', function () {
            var onOpenLinkPdfForm = callbacks['asc_onOpenLinkPdfForm'],
                allowed = 0, cancelled = 0,
                onAllow = function () { allowed++; },
                onCancel = function () { cancelled++; };
            assert.isFunction(onOpenLinkPdfForm);
            ['javascript:alert(1)', 'JavaScript:alert(1)', ' javascript:alert(1)', 'javascript:alert(1)//mailto:',
                'data:text/html,<b>x</b>', 'vbscript:x', 'file:///etc/passwd', 'x', ''
            ].forEach(function (uri) {
                onOpenLinkPdfForm(uri, onAllow, onCancel);
            });
            assert.equal(warnings.length, 0);
            assert.equal(cancelled, 9);

            onOpenLinkPdfForm('https://a.test/<img src=x onerror=alert(1)>', onAllow, onCancel);
            assert.equal(warnings.length, 1);
            assert.include(warnings[0].message, 'connect to https://a.test/&lt;img src=x onerror=alert(1)&gt;.');
            warnings[0].callback(DE.ApplicationController.textOk);
            assert.equal(allowed, 1);
            assert.equal(cancelled, 9);
        });
    });
});
