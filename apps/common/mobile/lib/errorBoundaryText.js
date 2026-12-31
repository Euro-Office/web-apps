/*
 * SPDX-License-Identifier: AGPL-3.0-only
 * SPDX-FileCopyrightText: Euro-Office contributors
 */

// Rule: the error boundary shows the error itself, then the caller's message,
// then the translated unknown-error text.
export function getErrorBoundaryText(error, message, translate) {
    if (error) {
        const text = error.toString();
        if (text) return text;
    }
    if (message) return message;
    return translate ? translate('Error.unknownErrorText') : 'Unknown error';
}
