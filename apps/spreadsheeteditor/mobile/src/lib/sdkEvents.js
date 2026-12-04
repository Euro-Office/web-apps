/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { bindEditorFonts } from '../../../../common/mobile/lib/editorFonts.js';
import { createCellInfoIntf, isObj } from './selectionRules.js';
import { syncChartStyles } from './chartStyles.js';

export { initThemeColors } from '../../../../common/mobile/lib/themeColors.js';

export function initEditorStyles(storeCellSettings) {
    const api = Common.EditorApi.get();
    // CStyleImage exports only its getters, so map to the plain fields the views read.
    api.asc_registerCallback('asc_onInitEditorStyles', styles => storeCellSettings.initCellStyles(
        styles.map(style => ({ name: style.asc_getName(), image: style.asc_getImage() })),
    ));
}

// The cell font page reads the font list from the cell store but its thumbnails
// from the text store, so both need the list.
export function initFonts(props) {
    bindEditorFonts([props.storeCellSettings, props.storeTextSettings]);
}

// runInAction: MobX's, passed in so this module stays loadable without the bundle.
// Runs before permissions are known, so isEdit is read when each event fires.
export function initCellInfo(props, runInAction) {
    const { storeAppOptions, storeFocusObjects, storeCellSettings, storeTextSettings, storeChartSettings } = props;
    storeFocusObjects.intf = createCellInfoIntf(storeFocusObjects);
    const api = Common.EditorApi.get();

    // Not gated on users.isDisconnected: nothing sets it back to false, and a disconnected
    // (view-only) editor still moves its selection. The edit controls gate on
    // the disconnect themselves.
    api.asc_registerCallback('asc_onSelectionChanged', info => {
        // asc_getCellInfo() is falsy before the workbook view exists.
        if (!info) return;
        // One action, so no reader sees the new focus with the old objects or the reverse.
        runInAction(() => {
            storeFocusObjects.resetFocusObjects(api.asc_getGraphicObjectProps() || []);
            storeFocusObjects.resetCellInfo(info);
            storeFocusObjects.changeFocus(isObj(info.asc_getSelectionType()));
            storeFocusObjects.setIsLocked(info);
            if (storeAppOptions.isEdit) {
                storeCellSettings.initCellSettings(info);
                storeTextSettings.initTextSettings(info);
                // An open chart panel shows these, and stays open when the
                // selection moves to another chart.
                syncChartStyles(storeChartSettings, storeFocusObjects.chartObject, api);
            }
        });
    });

    // Fired after a colour scheme change, just before asc_onSelectionChanged,
    // which then fetches the previews again for the selected chart.
    api.asc_registerCallback('asc_onUpdateChartStyles', () => storeChartSettings.invalidateChartStyles());

    api.asc_registerCallback('asc_onEditorSelectionChanged', xfs => {
        if (!storeAppOptions.isEdit) return;
        storeCellSettings.initFontSettings(xfs);
        storeTextSettings.initFontSettings(xfs);
    });
}
