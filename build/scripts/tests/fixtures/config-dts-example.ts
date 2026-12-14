// SPDX-FileCopyrightText: 2026 Euro-Office contributors
// SPDX-License-Identifier: AGPL-3.0-only

// Compiled by config-dts.test.mjs with tsc --strict: values the editor accepts must type-check
import type { Config } from '../../../../apps/api/documents/config';

export const minimal: Config = { editorConfig: { callbackUrl: 'https://example.com/callback' } };

export const full: Config = {
    editorConfig: {
        callbackUrl: 'https://example.com/callback',
        customization: {
            uiTheme: 'theme-system',
            submitForm: { resultMessage: 'Thanks, the form was sent' },
            reviewPermissions: { Group1: ['Group2'], Group3: [''] },
        },
        plugins: { options: { all: {}, 'asc.{38E022EA-AD92-45FC-B22B-49DF39746DB4}': { keyYoutube: 'value' } } },
    },
    events: {
        onRequestUsers: (event) => {
            const page: [number?, number?, string?] = [event.data?.from, event.data?.count, event.data?.search];
            void page;
        },
        onRequestSendNotify: (event) => {
            const commentId: string | undefined = event.data?.actionId;
            void commentId;
        },
    },
};

export const gray: Config = { editorConfig: { callbackUrl: 'https://example.com/callback', customization: { uiTheme: 'theme-gray' } } };

// @ts-expect-error an unknown theme is rejected
export const unknownTheme: Config = { editorConfig: { callbackUrl: 'https://example.com/callback', customization: { uiTheme: 'theme-unknown' } } };
