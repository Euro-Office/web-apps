/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 *  AssistantInsert.js
 *
 *  Unit test
 */
define(['common/main/lib/util/AssistantInsert'], function () {
    'use strict';

    describe('Common.Utils.AssistantInsert', function () {
        var RESULT = {html: '<p>answer</p>', text: 'answer'};
        var added;

        // What sdkjs's PasteHtml leaves behind: the frame it parses the HTML
        // in, which it keeps, and while a paste runs, the element in that frame.
        function pasteFrame(running) {
            var frame = document.createElement('iframe');
            frame.id = 'pmpastehtmlframe';
            document.body.appendChild(frame);
            added.push(frame);
            var doc = frame.contentWindow.document;
            if (running) {
                var elem = doc.createElement('div');
                elem.id = 'pmpastehtml';
                doc.body.appendChild(elem);
                return elem;
            }
        }

        // Ends the running paste a little later and expects the HTML only after that.
        function expectHtmlAfterPaste(elem, done) {
            var running = true;
            setTimeout(function () {
                running = false;
                elem.parentNode && elem.parentNode.removeChild(elem);
            }, 250);
            return {
                pluginMethod_PasteHtml: function (html) {
                    try {
                        assert.isFalse(running, 'the running paste would drop it');
                        assert.equal(html, RESULT.html);
                        done();
                    } catch (e) {
                        done(e);
                    }
                },
                pluginMethod_PasteText: function () {
                    done(new Error('fell back to plain text'));
                }
            };
        }

        beforeEach(function () {
            added = [];
        });

        afterEach(function () {
            added.forEach(function (el) { el.parentNode && el.parentNode.removeChild(el); });
        });

        it('pastes at once when the paste frame is idle', function () {
            pasteFrame(false);
            var pasted = [];
            Common.Utils.AssistantInsert.insert({
                pluginMethod_PasteHtml: function (html) { pasted.push(html); }
            }, RESULT);
            assert.deepEqual(pasted, [RESULT.html]);
        });

        it('waits for a paste that sdkjs is still parsing in its frame', function (done) {
            var elem = pasteFrame(true);
            Common.Utils.AssistantInsert.insert(expectHtmlAfterPaste(elem, done), RESULT);
        });

        it('waits for a paste element on the page itself, as older sdkjs leaves it', function (done) {
            var elem = document.createElement('div');
            elem.id = 'pmpastehtml';
            document.body.appendChild(elem);
            added.push(elem);
            Common.Utils.AssistantInsert.insert(expectHtmlAfterPaste(elem, done), RESULT);
        });
    });
});
