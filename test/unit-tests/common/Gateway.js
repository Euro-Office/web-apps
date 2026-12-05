/**
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

define([
    'common/Gateway'
],function() {
    describe('Common.UserActivity', function() {
        var clock, sent, handlers, activity;

        var fire = function(type, props) {
            var e = {type: type, isTrusted: true};
            for (var k in props) e[k] = props[k];
            handlers[type](e);
        };

        beforeEach(function() {
            clock = 1000;
            sent = 0;
            handlers = {};
            var target = {
                addEventListener: function(type, handler, options) {
                    assert.isTrue(options.capture);
                    handlers[type] = handler;
                }
            };
            activity = Common.UserActivity(function() { sent++; }, function() { return clock; }, 10000);
            activity.listen(target);
        });

        it('listens for the same inputs as Nextcloud core', function() {
            assert.sameMembers(Object.keys(handlers), ['pointerdown', 'keydown', 'beforeinput', 'wheel', 'mousemove']);
        });

        it('sends on the first input, then at most once per interval', function() {
            fire('keydown');
            assert.equal(sent, 1);
            clock += 9999;
            fire('keydown');
            fire('pointerdown');
            assert.equal(sent, 1);
            clock += 1;
            fire('wheel');
            assert.equal(sent, 2);
        });

        it('sends nothing without input', function() {
            clock += 60000;
            assert.equal(sent, 0);
        });

        it('ignores script-generated events', function() {
            fire('keydown', {isTrusted: false});
            assert.equal(sent, 0);
        });

        it('ignores mousemove when the pointer has not moved', function() {
            fire('mousemove', {screenX: 10, screenY: 20});
            clock += 10000;
            fire('mousemove', {screenX: 10, screenY: 20});
            assert.equal(sent, 1);
            fire('mousemove', {screenX: 11, screenY: 20});
            assert.equal(sent, 2);
        });

        it('lets nested editors report through the same throttle', function() {
            activity.mark();
            fire('keydown');
            assert.equal(sent, 1);
        });

        it('counts input in a second window, such as the presenter view, through the same throttle', function() {
            var popup = {};
            activity.listen({addEventListener: function(type, handler) { popup[type] = handler; }});
            popup.keydown({type: 'keydown', isTrusted: true});
            fire('keydown');
            assert.equal(sent, 1);
        });
    });

    describe('Common.Gateway user activity', function() {
        // Gateway handles the message first: it registered its listener before this one
        var sendInit = function(config, then) {
            var check = function() {
                window.removeEventListener('message', check);
                then();
            };
            window.addEventListener('message', check);
            window.postMessage(JSON.stringify({command: 'init', data: {config: config}}), '*');
        };

        it('tracks activity only once init asks for it', function(done) {
            assert.isUndefined(Common.Gateway.getUserActivityHandler());
            sendInit({}, function() {
                assert.isUndefined(Common.Gateway.getUserActivityHandler());
                sendInit({canReportUserActivity: true}, function() {
                    var handler = Common.Gateway.getUserActivityHandler();
                    assert.isFunction(handler);
                    sendInit({canReportUserActivity: true}, function() {
                        assert.strictEqual(Common.Gateway.getUserActivityHandler(), handler);
                        done();
                    });
                });
            });
        });
    });

    describe('Common.Gateway requestSmartPicker', function() {
        // The test page is its own parent, so what the Gateway posts to the
        // host arrives here.
        var nextRequest = function(then) {
            var listen = function(e) {
                var msg;
                try {
                    msg = JSON.parse(e.data);
                } catch (err) {
                    return;
                }
                if (!msg || msg.event !== 'onRequestSmartPicker') return;
                window.removeEventListener('message', listen);
                then(msg.data);
            };
            window.addEventListener('message', listen);
        };

        it('sends the request as before when the editor adds nothing', function(done) {
            nextRequest(function(data) {
                assert.deepEqual(data, {selectedText: '', source: 'toolbar', providerId: 'files'});
                done();
            });
            Common.Gateway.requestSmartPicker('', 'toolbar', 'files');
        });

        it('adds what the editor says about the pick', function(done) {
            nextRequest(function(data) {
                assert.deepEqual(data, {
                    selectedText: '',
                    source: 'toolbar',
                    providerId: 'create-new-deck-card',
                    contextText: 'Send the press kit ',
                    linkLabel: true
                });
                done();
            });
            Common.Gateway.requestSmartPicker('', 'toolbar', 'create-new-deck-card', {
                contextText: 'Send the press kit ',
                linkLabel: true
            });
        });
    });
});
