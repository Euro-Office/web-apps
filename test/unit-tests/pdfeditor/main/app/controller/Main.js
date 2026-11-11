/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// The PDF form dialog handlers only use Common.Utils and Common.UI.alert, so
// the rest of the controller's dependencies are left out of the unit test.
(function () {
    var unused = {};
    ['irregularstack', 'common/main/lib/component/Window', 'common/main/lib/component/LoadMask',
        'common/main/lib/component/RadioBox', 'common/main/lib/component/Tooltip',
        'common/main/lib/controller/Fonts', 'common/main/lib/util/LocalStorage',
        'common/main/lib/controller/FocusManager', 'common/main/lib/controller/LaunchController',
        'common/main/lib/controller/HintManager', 'common/main/lib/controller/LayoutManager',
        'common/main/lib/controller/ExternalUsers', 'common/main/lib/view/OpenDialog',
        'common/main/lib/collection/TextArt', 'common/main/lib/view/UserNameDialog'
    ].forEach(function (id) { unused[id] = 'pdfe-unit-test-stub'; });
    define('pdfe-unit-test-stub', [], function () { return {}; });
    require.config({map: {'pdfeditor/main/app/controller/Main': unused}});
    window.PDFE = window.PDFE || {Controllers: {}};
    Common.localStorage = Common.localStorage || {setId: function () {}, setKeysFilter: function () {}, sync: function () {}};
})();

define([
    'common/main/lib/util/utils',
    'pdfeditor/main/app/controller/Main'
], function () {
    describe('PDFE.Controllers.Main PDF form dialogs', function () {
        var payload = '<img src=x onerror=alert(1)>',
            encoded = '&lt;img src=x onerror=alert(1)&gt;',
            controller, messages, previousAlert;

        beforeEach(function () {
            messages = [];
            previousAlert = Common.UI.alert;
            Common.UI.alert = function (config) {
                messages.push(config.msg);
                return {$window: $('<div></div>')};
            };
            controller = _.extend(Object.create(PDFE.Controllers.Main.prototype), {
                txtSecurityWarningLinkOk: 'link {0}',
                txtInvalidGreaterLess: 'range {0} {1} {2}',
                txtInvalidGreater: 'greater {0} {1}',
                txtInvalidLess: 'less {0} {1}',
                txtInvalidValue: 'value {0}',
                txtInvalidPdfFormat: 'format {0}',
                txtValidPdfFormat: 'expected {0}'
            });
        });

        afterEach(function () {
            Common.UI.alert = previousAlert;
        });

        it('encodes the link address', function () {
            controller.onOpenLinkPdfForm(payload, function () {}, function () {});
            assert.equal(messages[0], 'link ' + encoded);
        });

        it('encodes the field name and the range limits', function () {
            var field = {api: {name: payload}};
            controller.onValidateErrorPdfForm({target: field, greater: payload, less: payload});
            controller.onValidateErrorPdfForm({target: field, greater: payload});
            controller.onValidateErrorPdfForm({target: field, less: payload});
            controller.onValidateErrorPdfForm({target: field});
            assert.deepEqual(messages, [
                'range ' + encoded + ' ' + encoded + ' ' + encoded,
                'greater ' + encoded + ' ' + encoded,
                'less ' + encoded + ' ' + encoded,
                'value ' + encoded
            ]);
        });

        it('encodes the field name and the expected format', function () {
            controller.onFormatErrorPdfForm({target: {api: {name: payload}}, format: payload});
            assert.equal(messages[0], 'format ' + encoded + '<br>expected ' + encoded);
        });
    });
});
