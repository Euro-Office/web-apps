/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from 'node:assert/strict';
import Notifications from '../../../../common/mobile/utils/notifications.js';
import { bindToolbarEvents } from './toolbarEvents.js';

// Like Common.Gateway: on() only, no off().
function createGateway() {
    const handlers = [];
    return {
        on: (event, handler) => handlers.push([event, handler]),
        trigger: (event, data) => handlers.filter(([e]) => e === event).forEach(([, h]) => h(data)),
        count: event => handlers.filter(([e]) => e === event).length,
    };
}

const events = {
    'toolbar:activatecontrols': 'activateControls',
    'toolbar:deactivateeditcontrols': 'deactivateEditControls',
    'goback': 'goBack',
    'close': 'onClose',
    'sheet:active': 'onApiActiveSheetChanged',
};

describe('SSE bindToolbarEvents', () => {
    let gateway, notifications, calls;
    const recordingHandlers = tag => Object.fromEntries(
        [...Object.values(events), 'loadConfig'].map(name => [name, (...args) => calls.push([tag, name, ...args])]));

    beforeEach(() => {
        gateway = createGateway();
        notifications = new Notifications();
        calls = [];
    });

    // Rule: each event reaches its toolbar handler, once.
    it('forwards Gateway init and each Notifications event to its handler, once', () => {
        const handlers = recordingHandlers('a');
        bindToolbarEvents(gateway, notifications, () => handlers);
        gateway.trigger('init', 'config');
        for (const event of Object.keys(events)) notifications.trigger(event, event);
        assert.deepEqual(calls, [
            ['a', 'loadConfig', 'config'],
            ...Object.entries(events).map(([event, name]) => ['a', name, event]),
        ]);
        assert.equal(gateway.count('init'), 1);
    });

    // Rule: registered once, the handlers still see the latest render.
    it('calls the handlers current when the event fires', () => {
        let handlers = recordingHandlers('first');
        bindToolbarEvents(gateway, notifications, () => handlers);
        handlers = recordingHandlers('latest');
        notifications.trigger('goback', true);
        gateway.trigger('init', 'config');
        assert.deepEqual(calls, [['latest', 'goBack', true], ['latest', 'loadConfig', 'config']]);
    });

    // Rule: after unbinding, no event reaches a handler.
    it('after unbinding, removes every Notifications handler and silences the Gateway one', () => {
        const handlers = recordingHandlers('a');
        const unbind = bindToolbarEvents(gateway, notifications, () => handlers);
        unbind();
        gateway.trigger('init', 'config');
        for (const event of Object.keys(events)) notifications.trigger(event);
        assert.deepEqual(calls, []);
        // Removed, not only silenced: Notifications keeps its listeners in _events.
        for (const event of Object.keys(events)) assert.deepEqual(notifications._events[event], []);
    });
});
