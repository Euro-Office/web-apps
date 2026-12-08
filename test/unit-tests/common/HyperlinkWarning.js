/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// The "open this link?" warning of the document, presentation and spreadsheet
// editors puts the link target into the message HTML, so it must arrive as text.
define(['common/main/lib/util/utils'], function () {
    var PAYLOAD = 'http://a.test/x<img src=1 onerror="window.__linkXss=1">';

    var editors = [
        {ns: 'DE', module: 'documenteditor/main/app/controller/DocumentHolderExt', handler: 'onHyperlinkClick'},
        {ns: 'PE', module: 'presentationeditor/main/app/controller/DocumentHolderExt', handler: 'onHyperlinkClick'},
        {ns: 'SSE', module: 'spreadsheeteditor/main/app/controller/DocumentHolderExt', handler: 'onApiHyperlinkClick'}
    ];

    describe('Hyperlink open warning', function () {
        var warning;

        before(function (done) {
            window.AscCommon = window.AscCommon || {};
            AscCommon.c_oAscUrlType = AscCommon.c_oAscUrlType || {Invalid: 0, Http: 1, Email: 2, Local: 3};
            window.Asc = window.Asc || {};
            Asc.c_oAscChartTypeSettings = Asc.c_oAscChartTypeSettings || {};
            editors.forEach(function (editor) {
                window[editor.ns] = window[editor.ns] || {};
                window[editor.ns].Controllers = window[editor.ns].Controllers || {};
                window[editor.ns].Controllers.DocumentHolder = window[editor.ns].Controllers.DocumentHolder || function () {};
            });
            require(editors.map(function (editor) { return editor.module; }), function () { done(); }, done);
        });

        beforeEach(function () {
            warning = Common.UI.warning;
        });

        afterEach(function () {
            Common.UI.warning = warning;
        });

        editors.forEach(function (editor) {
            it('shows the link target as text in ' + editor.ns, function (done) {
                var controller = Object.create(window[editor.ns].Controllers.DocumentHolder.prototype);
                controller.api = {asc_getUrlType: function () { return AscCommon.c_oAscUrlType.Local; }};
                controller.txtWarnUrl = 'Open {0}?';
                controller.documentHolder = {txtWarnUrl: 'Open {0}?'};

                Common.UI.warning = function (options) {
                    try {
                        var el = document.createElement('div');
                        el.innerHTML = options.msg;
                        assert.equal(el.querySelectorAll('img').length, 0, 'no element is built from the target');
                        assert.equal(el.textContent, 'Open ' + PAYLOAD + '?', 'the target is still shown');
                        done();
                    } catch (e) {
                        done(e);
                    }
                };

                controller[editor.handler](PAYLOAD);
            });

            it('offers no warning for a target that is not a web or mail address in ' + editor.ns, function (done) {
                var controller = Object.create(window[editor.ns].Controllers.DocumentHolder.prototype);
                controller.api = {asc_getUrlType: function () { return AscCommon.c_oAscUrlType.Local; }};
                controller.txtWarnUrl = 'Open {0}?';
                controller.documentHolder = {txtWarnUrl: 'Open {0}?'};
                var shown = 0, opened = 0, open = window.open;
                Common.UI.warning = function () { shown++; };
                window.open = function () { opened++; };

                controller[editor.handler]('javascript:window.__linkXss=1');
                // the warning is shown from a timeout, so wait past it
                setTimeout(function () {
                    window.open = open;
                    try {
                        assert.equal(shown, 0, 'no warning is offered');
                        assert.equal(opened, 0, 'nothing is opened');
                        done();
                    } catch (e) {
                        done(e);
                    }
                }, 50);
            });
        });
    });
});
