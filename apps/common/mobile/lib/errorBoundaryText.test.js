/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from 'node:assert/strict';
import { getErrorBoundaryText } from './errorBoundaryText.js';

describe('getErrorBoundaryText', () => {
    const translate = (key) => `translated:${key}`;

    it('shows the error itself first', () => {
        assert.equal(getErrorBoundaryText(new TypeError('boom'), 'message', translate), 'TypeError: boom');
    });

    it('falls back to the message when the error stringifies to nothing', () => {
        const empty = { toString: () => '' };
        assert.equal(getErrorBoundaryText(empty, 'message', translate), 'message');
    });

    it('falls back to the translated unknown-error text last', () => {
        assert.equal(getErrorBoundaryText(null, null, translate), 'translated:Error.unknownErrorText');
        assert.equal(getErrorBoundaryText(null, null, null), 'Unknown error');
    });
});
