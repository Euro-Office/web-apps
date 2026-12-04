/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 *  WordCountOptions.js
 *
 *  The options of the word count menu in the status bar. The status bar and
 *  File > Info both read them from here, so the two counts cannot drift apart
 *  when an option is added.
 *
 */

define([], function () {
    'use strict';

    DE.Views.WordCountOptions = new(function() {
        // name: the key startGetDocInfo() reads in sdkjs; storageKey: where the user's choice is kept
        var options = [
            {name: 'includeHdrFtr',      storageKey: 'de-settings-count-hdrftr'},
            {name: 'includeComments',    storageKey: 'de-settings-count-comments'},
            {name: 'dashSeparatesWords', storageKey: 'de-settings-count-dashes'}
        ];

        var _find = function(name) {
            return _.findWhere(options, {name: name});
        };

        var _isChecked = function(name) {
            var option = _find(name);
            return !!option && Common.localStorage.getBool(option.storageKey, false);
        };

        var _set = function(name, value) {
            var option = _find(name);
            option && Common.localStorage.setBool(option.storageKey, !!value);
        };

        // the object handed to api.startGetDocInfo() and api.asc_GetSelectionDocInfo()
        var _get = function() {
            var result = {};
            options.forEach(function(option) {
                result[option.name] = Common.localStorage.getBool(option.storageKey, false);
            });
            return result;
        };

        return {
            isChecked: _isChecked,
            set: _set,
            get: _get
        };
    })();

    return DE.Views.WordCountOptions;
});
