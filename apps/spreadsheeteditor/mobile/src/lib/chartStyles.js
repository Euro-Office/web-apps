/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Style previews for a chart type, or null for the combo types, which have
// no style list.
export function getChartStylePreviews(type, api) {
    const types = Asc.c_oAscChartTypeSettings;
    if (type === types.comboBarLine || type === types.comboBarLineSecondary ||
        type === types.comboAreaBar || type === types.comboCustom) {
        return null;
    }
    return api.asc_getChartPreviews(type);
}

// Keeps the style previews matched to the selected chart's type. They are
// replaced only when the type changes, so selecting another chart of the same
// type doesn't re-render the style list.
export function syncChartStyles(storeChartSettings, chartObject, api) {
    if (!chartObject) return;
    const type = chartObject.get_ChartProperties().getType();
    if (type === storeChartSettings.chartStylesType) return;
    let previews = null;
    try {
        previews = getChartStylePreviews(type, api);
    } catch {
        AscCommon.sendClientLog('warn', 'Could not load chart style previews', api);
    }
    storeChartSettings.setChartStyles(type, previews);
}
