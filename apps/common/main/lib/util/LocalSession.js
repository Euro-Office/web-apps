/*
 * SPDX-FileCopyrightText: Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 *  LocalSession.js
 *
 *  A local session replaces the DocService: the document bytes come from the
 *  host page, x2t runs in the browser (WebAssembly) and the sdkjs co-editing
 *  socket is served by the transport object built here. With the 'self'
 *  transport the session answers like a DocService with a single editor; with
 *  the 'host' transport the co-editing messages are relayed to the host page,
 *  which arbitrates locks and changes between its users.
 *
 *  The modules live in localsession/ and have no dependencies on the
 *  application bootstrap so they can be unit tested; this file publishes them
 *  on Common.LocalSession. See DocumentServer/docs/client-only-editor.md.
 */

// window.Common, not `var Common`: the mobile apps bundle this file as a
// module, where a var would stay local and Common.LocalSession never global.
if (window.Common === undefined)
    window.Common = {};

Common.LocalSession = Common.LocalSession || {};

define([
    './localsession/helpers',
    './localsession/Session',
    './localsession/Host'
], function (helpers, Session, Host) { 'use strict';

    Common.LocalSession.Session = Session;
    Common.LocalSession.Host = Host;
    Common.LocalSession.ERRORS = helpers.ERRORS;
    Common.LocalSession.fileExtension = helpers.fileExtension;
    Common.LocalSession.saveFormat = helpers.saveFormat;
    Common.LocalSession.changeRecords = helpers.changeRecords;
    Common.LocalSession.isLocalSessionConfig = helpers.isLocalSessionConfig;
    Common.LocalSession.sessionTransport = helpers.sessionTransport;
    Common.LocalSession.restrictPermissions = helpers.restrictPermissions;
    Common.LocalSession.canCoAuthoring = helpers.canCoAuthoring;
    Common.LocalSession.applyAppOptions = helpers.applyAppOptions;

    return Common.LocalSession;
});
