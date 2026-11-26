/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Loaded by `npm run test:mobile` (--import). The bundle resolves the app's
// packages (mobx) from the vendor install; plain Node looks only in the
// importing file's ancestors, which don't include build/node_modules.
import { register } from 'node:module';

register('./resolveFromBuildHooks.mjs', import.meta.url);
