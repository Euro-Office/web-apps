/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from 'node:assert/strict';
import { autorun } from 'mobx';
import { storeFocusObjects } from './focusObjects.js';
import { installAsc, selectElementTypes, selectedObject } from '../../../../../test/unit-tests/mobile/ascStub.js';

describe('SSE storeFocusObjects', () => {
    let uninstallAsc;
    beforeEach(() => { uninstallAsc = installAsc({ c_oAscTypeSelectElement: selectElementTypes }); });
    afterEach(() => uninstallAsc());

    const paragraph = () => selectedObject(selectElementTypes.Paragraph, {});
    const picture = () => selectedObject(selectElementTypes.Image, {
        get_ChartProperties: () => null, get_ShapeProperties: () => null,
    });

    // Rule: hasText says whether the selection has text.
    describe('hasText', () => {
        it('is true when the selection has a paragraph and false when it has none', () => {
            const store = new storeFocusObjects();
            assert.equal(store.hasText, false);
            store.resetFocusObjects([picture(), paragraph()]);
            assert.equal(store.hasText, true);
            store.resetFocusObjects([picture()]);
            assert.equal(store.hasText, false);
        });

        // Rule: a reader of hasText (the toolbar) is notified only when the
        // answer changes, not on every selection change.
        it('notifies its readers only when its value changes', () => {
            const store = new storeFocusObjects();
            const seen = [];
            const dispose = autorun(() => seen.push(store.hasText));
            try {
                store.resetFocusObjects([paragraph()]);
                store.resetFocusObjects([paragraph(), picture()]);
                store.resetFocusObjects([paragraph()]);
                store.resetFocusObjects([picture()]);
            } finally {
                dispose();
            }
            assert.deepEqual(seen, [false, true, false]);
        });
    });
});
