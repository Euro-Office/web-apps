/*
 * SPDX-License-Identifier: AGPL-3.0-only
 * SPDX-FileCopyrightText: Euro-Office contributors
 */

import React from 'react';
import i18next from 'i18next';
import { getErrorBoundaryText } from '../errorBoundaryText.js';

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, errorText: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, errorText: error ? error.toString() : null };
    }

    handleClose() {
        if (typeof Common !== 'undefined' && Common.Gateway?.requestClose) {
            Common.Gateway.requestClose();
        } else {
            window.location.href = '/';
        }
    }

    render() {
        if (!this.state.hasError) {
            return this.props.children;
        }

        // The fallback replaces the Framework7 app root that unmounted with
        // the rest of the tree, so it must not depend on Framework7 dialogs or
        // on the stores. React inserts the error text as text, not as HTML.
        const text = getErrorBoundaryText(
            this.state.errorText,
            this.props.message,
            (key) => i18next.t(key)
        );
        return (
            <div className="error-fallback" role="alert">
                <div className="error-fallback__title">{i18next.t('Error.criticalErrorTitle')}</div>
                <div className="error-fallback__code">{text}</div>
                <button type="button" className="error-fallback__button" onClick={() => this.handleClose()}>
                    {i18next.t('Error.textOk')}
                </button>
            </div>
        );
    }
}

export default ErrorBoundary;
