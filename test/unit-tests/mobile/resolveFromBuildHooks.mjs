/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Packages that app modules import but only the bundle can resolve. The hook
// resolves them as if imported from build/, so the tests load them from
// build/node_modules. Any other package resolves as Node normally would, and
// fails if it's missing.
const fromBuild = new Set(['mobx']);
const buildDir = new URL('../../../build/package.json', import.meta.url).href;

export async function resolve(specifier, context, nextResolve) {
    if (!fromBuild.has(specifier)) return nextResolve(specifier, context);
    return nextResolve(specifier, { ...context, parentURL: buildDir });
}
