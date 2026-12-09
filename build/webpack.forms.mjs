/*
 * SPDX-License-Identifier: AGPL-3.0-only
 * SPDX-FileCopyrightText: Euro-Office contributors
 */

import { editorConfig } from './webpack.editor.factory.mjs';

export default editorConfig('documenteditor', {
    subpath:   'forms',
    lessEntry: 'documenteditor/forms/resources/less/application.less',
});
