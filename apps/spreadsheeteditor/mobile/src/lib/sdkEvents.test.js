/*!
 * SPDX-FileCopyrightText: 2026 Euro-Office contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { runInAction } from 'mobx';
import { initThemeColors, initEditorStyles, initFonts, initCellInfo } from './sdkEvents.js';
import { syncChartStyles } from './chartStyles.js';
import { getEditGateSelection, isEditDisabled } from './selectionRules.js';
import { storeFocusObjects } from '../store/focusObjects.js';
import { storeChartSettings } from '../store/chartSettings.js';
import { createApi, installAsc, installCommon, selectElementTypes, selectedObject, chartTypes } from '../../../../../test/unit-tests/mobile/ascStub.js';

// sdkjs common/commonDefines.js c_oAscSelectionType (the values used here).
const S = { RangeCells: 1, RangeImage: 5, RangeChart: 6, RangeShape: 7, RangeSlicer: 8 };

describe('SSE sdkEvents', () => {
    let api, uninstallCommon, uninstallAsc;
    beforeEach(() => {
        api = createApi();
        uninstallCommon = installCommon({ api, themeColor: { setColors() {} } });
        uninstallAsc = installAsc({
            c_oAscSelectionType: S, c_oAscTypeSelectElement: selectElementTypes, c_oAscChartTypeSettings: chartTypes,
        });
    });
    afterEach(() => { uninstallCommon(); uninstallAsc(); });

    describe('SSE initThemeColors', () => {
        it('registers exactly one asc_onSendThemeColors callback', () => {
            initThemeColors();
            assert.equal(api.callbacks('asc_onSendThemeColors').length, 1);
        });
    });

    describe('SSE initEditorStyles', () => {
        it('maps each CStyleImage through its getters to {name, image}', () => {
            const calls = [];
            initEditorStyles({ initCellStyles: styles => calls.push(styles) });
            api.emit('asc_onInitEditorStyles', [
                { asc_getName: () => 'Normal', asc_getImage: () => 'img1' },
                { asc_getName: () => 'Bad', asc_getImage: () => 'img2' },
            ]);
            assert.deepEqual(calls, [[{ name: 'Normal', image: 'img1' }, { name: 'Bad', image: 'img2' }]]);
        });
    });

    describe('SSE initFonts', () => {
        it('feeds the raw font list to both the cell and the text store', () => {
            const order = [];
            const store = name => ({ initEditorFonts: (...args) => order.push([name, ...args]) });
            const fonts = [];
            initFonts({ storeCellSettings: store('cell'), storeTextSettings: store('text') });
            api.emit('asc_onInitEditorFonts', fonts);
            assert.deepEqual(order, [['cell', fonts, undefined], ['text', fonts, undefined]]);
        });
    });

    // Rules: registration, the selection handler (one action) and the xfs handler.
    describe('SSE initCellInfo', () => {
        let log, depth, props;
        const runInAction = fn => { depth++; try { return fn(); } finally { depth--; } };
        const store = (name, methods, fields = {}) => {
            const s = { ...fields };
            for (const m of methods) s[m] = arg => log.push([`${name}.${m}`, depth > 0, arg]);
            return s;
        };

        beforeEach(() => {
            log = [];
            depth = 0;
            props = {
                users: { isDisconnected: false },
                storeAppOptions: { isEdit: true },
                storeFocusObjects: store('focus', ['resetFocusObjects', 'resetCellInfo', 'changeFocus', 'setIsLocked'],
                    { _focusObjects: [], _cellInfo: undefined }),
                storeCellSettings: store('cell', ['initCellSettings', 'initFontSettings']),
                storeTextSettings: store('text', ['initTextSettings', 'initFontSettings']),
            };
            api.asc_getGraphicObjectProps = () => [];
        });

        const info = selectionType => ({ asc_getSelectionType: () => selectionType, asc_getHyperlink: () => null });

        it('assigns intf synchronously, before any event', () => {
            initCellInfo(props, runInAction);
            assert.deepEqual(Object.keys(props.storeFocusObjects.intf).sort(),
                ['getChartObject', 'getImageObject', 'getParagraphObject', 'getSelections', 'getShapeObject']);
            assert.deepEqual(props.storeFocusObjects.intf.getSelections(), []);
        });

        it('registers the two selection events and not asc_onFocusObject', () => {
            initCellInfo(props, runInAction);
            assert.equal(api.callbacks('asc_onSelectionChanged').length, 1);
            assert.equal(api.callbacks('asc_onEditorSelectionChanged').length, 1);
            assert.equal(api.callbacks('asc_onFocusObject').length, 0);
        });

        it('the selection handler updates focus objects, cell info, focus, locks, then cell and text settings, all inside one action', () => {
            const objects = [];
            api.asc_getGraphicObjectProps = () => objects;
            const sel = info(S.RangeImage);
            initCellInfo(props, runInAction);
            api.emit('asc_onSelectionChanged', sel);
            assert.deepEqual(log, [
                ['focus.resetFocusObjects', true, objects],
                ['focus.resetCellInfo', true, sel],
                ['focus.changeFocus', true, true],
                ['focus.setIsLocked', true, sel],
                ['cell.initCellSettings', true, sel],
                ['text.initTextSettings', true, sel],
            ]);
        });

        it('the selection handler counts a slicer selection as an object and a cell selection as not', () => {
            initCellInfo(props, runInAction);
            api.emit('asc_onSelectionChanged', info(S.RangeSlicer));
            api.emit('asc_onSelectionChanged', info(S.RangeCells));
            assert.deepEqual(log.filter(([name]) => name === 'focus.changeFocus').map(([, , arg]) => arg), [true, false]);
        });

        it('the selection handler ignores an event without cell info', () => {
            initCellInfo(props, runInAction);
            assert.doesNotThrow(() => api.emit('asc_onSelectionChanged', undefined));
            assert.deepEqual(log, []);
        });

        it('the selection handler stores [] when the SDK has no graphic object props', () => {
            api.asc_getGraphicObjectProps = () => null;
            initCellInfo(props, runInAction);
            api.emit('asc_onSelectionChanged', info(S.RangeCells));
            assert.deepEqual(log[0], ['focus.resetFocusObjects', true, []]);
        });

        // Rule: leaving a shape for a cell clears the selected shape, so the
        // shape panels must cope with having none.
        it('clears the selected shape when the selection moves from a shape to a cell', () => {
            const focus = {
                _focusObjects: [], _cellInfo: undefined,
                resetFocusObjects(objects) { this._focusObjects = objects; },
                resetCellInfo(cellInfo) { this._cellInfo = cellInfo; },
                changeFocus() {}, setIsLocked() {},
            };
            props.storeFocusObjects = focus;
            const shape = { get_ShapeProperties: () => ({ asc_getFromChart: () => false }), get_ChartProperties: () => null };
            initCellInfo(props, runInAction);

            api.asc_getGraphicObjectProps = () => [selectedObject(selectElementTypes.Image, shape)];
            api.emit('asc_onSelectionChanged', info(S.RangeShape));
            assert.equal(focus.intf.getShapeObject(), shape);
            assert.deepEqual(focus.intf.getSelections(), ['shape']);

            api.asc_getGraphicObjectProps = () => null;
            api.emit('asc_onSelectionChanged', info(S.RangeCells));
            assert.equal(focus.intf.getShapeObject(), undefined);
            assert.deepEqual(focus.intf.getSelections(), ['cell']);
        });

        // Rule: a disconnect is never undone, and the editor stays usable for
        // viewing, so the selection keeps reaching the stores after it.
        it('the selection handler keeps updating the stores after a disconnect', () => {
            const sel = info(S.RangeCells);
            initCellInfo(props, runInAction);
            props.users.isDisconnected = true;
            api.emit('asc_onSelectionChanged', sel);
            assert.deepEqual(log, [
                ['focus.resetFocusObjects', true, []],
                ['focus.resetCellInfo', true, sel],
                ['focus.changeFocus', true, false],
                ['focus.setIsLocked', true, sel],
                ['cell.initCellSettings', true, sel],
                ['text.initTextSettings', true, sel],
            ]);
        });

        it('the selection handler skips the cell and text settings outside edit mode, reading isEdit when the event fires', () => {
            props.storeAppOptions.isEdit = false;
            initCellInfo(props, runInAction);
            api.emit('asc_onSelectionChanged', info(S.RangeCells));
            assert.deepEqual(log.map(([name]) => name),
                ['focus.resetFocusObjects', 'focus.resetCellInfo', 'focus.changeFocus', 'focus.setIsLocked']);
            log = [];
            props.storeAppOptions.isEdit = true;
            api.emit('asc_onSelectionChanged', info(S.RangeCells));
            assert.equal(log.length, 6);
        });

        it('the xfs handler feeds xfs to the cell then the text store, in edit mode only', () => {
            const xfs = {};
            initCellInfo(props, runInAction);
            props.storeAppOptions.isEdit = false;
            api.emit('asc_onEditorSelectionChanged', xfs);
            assert.deepEqual(log, []);
            props.storeAppOptions.isEdit = true;
            api.emit('asc_onEditorSelectionChanged', xfs);
            assert.deepEqual(log, [['cell.initFontSettings', false, xfs], ['text.initFontSettings', false, xfs]]);
        });
    });

    // Rule: the chart style previews always belong to the selected chart's type,
    // so a chart panel left open while the selection moves to another chart
    // never shows, or applies, another type's styles.
    describe('SSE chart style previews on selection', () => {
        let props, requested;
        const cellInfo = selectionType => ({
            asc_getSelectionType: () => selectionType, asc_getHyperlink: () => null, asc_getLocked: () => false,
        });
        const chart = type => selectedObject(selectElementTypes.Image, {
            get_ChartProperties: () => ({ getType: () => type }),
            get_ShapeProperties: () => null,
            asc_getLocked: () => false, asc_getProtectionLocked: () => false, asc_getProtectionLockText: () => null,
        });
        const selectChart = type => {
            api.asc_getGraphicObjectProps = () => [chart(type)];
            api.emit('asc_onSelectionChanged', cellInfo(S.RangeChart));
        };
        const selectCell = () => {
            api.asc_getGraphicObjectProps = () => null;
            api.emit('asc_onSelectionChanged', cellInfo(S.RangeCells));
        };

        beforeEach(() => {
            requested = [];
            api.asc_getChartPreviews = type => { requested.push(type); return [`previews of ${type}`]; };
            props = {
                users: { isDisconnected: false },
                storeAppOptions: { isEdit: true },
                storeFocusObjects: new storeFocusObjects(),
                storeChartSettings: new storeChartSettings(),
                storeCellSettings: { initCellSettings() {} },
                storeTextSettings: { initTextSettings() {} },
            };
            initCellInfo(props, runInAction);
        });

        it('requests the pie previews when the selection moves from a bar chart to a pie chart', () => {
            selectChart(chartTypes.barNormal);
            selectChart(chartTypes.pie);
            assert.deepEqual(requested, [chartTypes.barNormal, chartTypes.pie]);
            assert.deepEqual(props.storeChartSettings.chartStyles, [`previews of ${chartTypes.pie}`]);
        });

        it('does not request them again for a chart of the type they were made for', () => {
            selectChart(chartTypes.barNormal);
            selectCell();
            selectChart(chartTypes.barNormal);
            assert.deepEqual(requested, [chartTypes.barNormal]);
        });

        it('clears stale previews and waits for invalidation after a preview request fails', () => {
            selectChart(chartTypes.barNormal);
            const getPreviews = api.asc_getChartPreviews;
            api.asc_getChartPreviews = type => {
                requested.push(type);
                throw new Error('Preview unavailable');
            };

            const sendClientLog = mock.fn();
            const previous = globalThis.AscCommon;
            globalThis.AscCommon = { sendClientLog };
            try {
                assert.doesNotThrow(() => selectChart(chartTypes.pie));
                selectChart(chartTypes.pie);
            } finally {
                if (previous === undefined) delete globalThis.AscCommon;
                else globalThis.AscCommon = previous;
            }
            assert.equal(sendClientLog.mock.callCount(), 1);
            assert.deepEqual(sendClientLog.mock.calls[0].arguments,
                ['warn', 'Could not load chart style previews', api]);
            assert.deepEqual(requested, [chartTypes.barNormal, chartTypes.pie]);
            assert.equal(props.storeChartSettings.chartStylesType, chartTypes.pie);
            assert.equal(props.storeChartSettings.chartStyles, null);

            api.asc_getChartPreviews = getPreviews;
            api.emit('asc_onUpdateChartStyles');
            selectChart(chartTypes.pie);
            assert.deepEqual(requested, [chartTypes.barNormal, chartTypes.pie, chartTypes.pie]);
            assert.deepEqual(props.storeChartSettings.chartStyles, [`previews of ${chartTypes.pie}`]);
        });

        it('clears them, without a request, for a combo chart', () => {
            selectChart(chartTypes.barNormal);
            selectChart(chartTypes.comboBarLine);
            assert.deepEqual(requested, [chartTypes.barNormal]);
            assert.equal(props.storeChartSettings.chartStyles, null);
        });

        it('does not request them again when the panel opens on the chart they were made for', () => {
            selectChart(chartTypes.pie);
            syncChartStyles(props.storeChartSettings, props.storeFocusObjects.chartObject, api);
            assert.deepEqual(requested, [chartTypes.pie]);
        });

        it('requests them again for the selected chart after a colour scheme change', () => {
            selectChart(chartTypes.pie);
            api.emit('asc_onUpdateChartStyles');
            selectChart(chartTypes.pie);
            assert.deepEqual(requested, [chartTypes.pie, chartTypes.pie]);
        });

        it('requests none outside edit mode', () => {
            props.storeAppOptions.isEdit = false;
            selectChart(chartTypes.pie);
            assert.deepEqual(requested, []);
        });
    });

    // Rule: a protection-locked picture or chart can't be tapped on a sheet
    // with Objects protected, but co-editing or undo can still select it. Edit
    // stays off for it however the selection arrives.
    describe('SSE isEditDisabled after a selection event', () => {
        let props;
        const drawing = ({ chartType, protectionLocked }) => selectedObject(selectElementTypes.Image, {
            get_ChartProperties: () => (chartType === undefined ? null : { getType: () => chartType }),
            get_ShapeProperties: () => null,
            asc_getLocked: () => false,
            asc_getProtectionLocked: () => protectionLocked,
            // Pictures and charts have no text lock.
            asc_getProtectionLockText: () => null,
        });
        const select = (selectionType, object) => {
            api.asc_getGraphicObjectProps = () => [object];
            api.emit('asc_onSelectionChanged', {
                asc_getSelectionType: () => selectionType, asc_getHyperlink: () => null, asc_getLocked: () => false,
            });
        };
        // Read through the toolbar's own mapping. The toolbar also ORs its
        // control and cell-edit flags into disabled; with those off, as here,
        // disabled is isObjectLocked alone.
        const editDisabled = wsProps => {
            const selection = getEditGateSelection(props.storeFocusObjects);
            return isEditDisabled({ ...selection, disabled: selection.isObjectLocked, wsProps });
        };

        beforeEach(() => {
            api.asc_getChartPreviews = () => [];
            props = {
                users: { isDisconnected: false },
                storeAppOptions: { isEdit: true },
                storeFocusObjects: new storeFocusObjects(),
                storeChartSettings: new storeChartSettings(),
                storeCellSettings: { initCellSettings() {} },
                storeTextSettings: { initTextSettings() {} },
            };
            initCellInfo(props, runInAction);
        });

        it('disables Edit for a protection-locked picture selected by an event', () => {
            select(S.RangeImage, drawing({ protectionLocked: true }));
            assert.equal(editDisabled({ Objects: true }), true);
        });

        it('disables Edit for a protection-locked chart selected by an event', () => {
            select(S.RangeChart, drawing({ chartType: chartTypes.barNormal, protectionLocked: true }));
            assert.equal(editDisabled({ Objects: true }), true);
        });

        it('keeps Edit enabled for the same drawings when they are not protection-locked or Objects is not protected', () => {
            select(S.RangeImage, drawing({ protectionLocked: false }));
            assert.equal(editDisabled({ Objects: true }), false);
            select(S.RangeChart, drawing({ chartType: chartTypes.barNormal, protectionLocked: true }));
            assert.equal(editDisabled({ Objects: false }), false);
        });
    });
});
