/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

const notificationEvents = {
    'toolbar:activatecontrols': 'activateControls',
    'toolbar:deactivateeditcontrols': 'deactivateEditControls',
    'goback': 'goBack',
    'close': 'onClose',
    'sheet:active': 'onApiActiveSheetChanged',
};

// Registers the toolbar's Gateway and Notifications handlers and returns the
// function that removes them. getHandlers is called when an event fires, so
// the handlers of the latest render run. Gateway has no off() (it wraps the
// handler it is given), so its handler stays registered but does nothing
// once removed.
export function bindToolbarEvents(gateway, notifications, getHandlers) {
    let current = getHandlers;
    const forward = name => (...args) => { if (current) current()[name](...args); };

    const subscriptions = Object.entries(notificationEvents).map(([event, name]) => [event, forward(name)]);
    gateway.on('init', forward('loadConfig'));
    for (const [event, handler] of subscriptions) notifications.on(event, handler);

    return () => {
        current = null;
        for (const [event, handler] of subscriptions) notifications.off(event, handler);
    };
}
