import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToString } from 'react-dom/server';
import EditableTimer from '../index.js';

test('renders on the server without browser globals', () => {
    const html = renderToString(React.createElement(EditableTimer));
    assert.match(html, /input-duration/);
    assert.doesNotMatch(html, /<button/);
});
