import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import EditableTimer from '../index.js';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost', pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.customElements = dom.window.customElements;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
Object.defineProperty(HTMLElement.prototype, 'attachInternals', {
    configurable: true,
    value() { return { setValidity() {}, setFormValue() {}, checkValidity: () => true }; },
});
const container = document.createElement('div');
document.body.appendChild(container);
const root = createRoot(container);

async function waitForInput(value) {
    for (let i = 0; i < 100; i++) {
        await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)); });
        const element = container.querySelector('input-duration');
        if (element?.shadowRoot && element.value === value) return element;
    }
    throw new Error(`Input did not initialize to ${value}`);
}

after(async () => { await act(async () => root.unmount()); dom.window.close(); });

test('starts, updates, pauses, and rejects zero', async () => {
    const ref = React.createRef();
    const events = [];
    await act(async () => root.render(React.createElement(EditableTimer, {
        ref, initialValue: '00:00:02.000', onStart: () => events.push('start'), onPause: () => events.push('pause'),
    })));
    await waitForInput('00:00:02.000');
    assert.equal(container.querySelector('button'), null);
    await act(async () => { ref.current.start(); ref.current.start(); });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 120)); });
    assert.equal(container.querySelector('input-duration').disabled, true);
    assert.match(container.querySelector('input-duration').value, /^00:00:01\.\d{3}$/);
    await act(async () => { ref.current.pause(); ref.current.pause(); });
    const input = container.querySelector('input-duration');
    assert.equal(input.disabled, false);
    assert.match(input.value, /^00:00:01\.\d{3}$/);
    await act(async () => { input.value = '00:00:00.000'; });
    assert.throws(() => ref.current.start(), /greater than zero/);
    assert.deepEqual(events, ['start', 'pause']);
});

test('expires once and pause after the deadline expires instead of pausing', async () => {
    const ref = React.createRef();
    const events = [];
    await act(async () => root.render(React.createElement(EditableTimer, {
        key: 'expire', ref, initialValue: '00:00:00.100',
        onExpire: () => events.push('complete'), onPause: () => events.push('pause'),
    })));
    await waitForInput('00:00:00.100');
    await act(async () => ref.current.start());
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 250)); });
    await waitForInput('00:00:00.000');
    assert.deepEqual(events, ['complete']);
    ref.current.pause();
    await act(async () => root.render(React.createElement(EditableTimer, {
        key: 'late', ref, initialValue: '00:00:10.000',
        onExpire: () => events.push('complete'), onPause: () => events.push('pause'),
    })));
    await waitForInput('00:00:10.000');
    await act(async () => ref.current.start());
    const now = Date.now;
    try {
        Date.now = () => now() + 11000;
        await act(async () => ref.current.pause());
    } finally { Date.now = now; }
    assert.deepEqual(events, ['complete', 'complete']);
});

test('forwards input options and preserves whole-second precision when paused', async () => {
    const ref = React.createRef();
    await act(async () => root.render(React.createElement(EditableTimer, {
        key: 'options', ref, initialValue: '00:00:10.000',
        inputProps: { noHours: true, noMicroseconds: true, minutesDivider: 'm', name: 'duration' },
    })));
    const input = await waitForInput('00:00:10.000');
    assert.equal(input.getAttribute('name'), 'duration');
    assert.equal(input.hasAttribute('no-hours'), true);
    assert.equal(input.shadowRoot.querySelector('.bds-m').textContent, 'm');
    const now = Date.now;
    try {
        const start = now(); Date.now = () => start;
        await act(async () => ref.current.start());
        Date.now = () => start + 1900;
        await act(async () => ref.current.pause());
    } finally { Date.now = now; }
    await waitForInput('00:00:09.000');
});

test('expires even if the deadline passes before the timer starts running', async () => {
    const ref = React.createRef();
    let completed = 0;
    await act(async () => root.render(React.createElement(EditableTimer, {
        key: 'before-mount', ref, initialValue: '00:00:00.001',
        onExpire: () => { completed++; },
    })));
    await waitForInput('00:00:00.001');
    const now = Date.now;
    try {
        const start = now(); Date.now = () => start;
        await act(async () => {
            ref.current.start();
            Date.now = () => start + 5;
        });
    } finally { Date.now = now; }
    await waitForInput('00:00:00.000');
    assert.equal(completed, 1);
    ref.current.pause();
});

test('resume uses edited duration and restart supports paused and running timers', async () => {
    const ref = React.createRef();
    const events = [];
    await act(async () => root.render(React.createElement(EditableTimer, {
        key: 'resume', ref, initialValue: '00:00:10.000',
        onStart: () => events.push('start'), onPause: () => events.push('pause'),
        onResume: () => events.push('resume'),
    })));
    await waitForInput('00:00:10.000');
    await act(async () => ref.current.start());
    await act(async () => ref.current.pause());
    const input = container.querySelector('input-duration');
    await act(async () => { input.value = '00:00:05.000'; });
    await act(async () => ref.current.resume());
    assert.equal(input.disabled, true);
    assert.ok(input.valueAsMilliseconds <= 5000 && input.valueAsMilliseconds > 4000);
    assert.deepEqual(events, ['start', 'pause', 'resume']);
    await act(async () => ref.current.restart(new Date(Date.now() + 20000), false));
    assert.equal(input.disabled, false);
    assert.ok(input.valueAsMilliseconds <= 20000 && input.valueAsMilliseconds > 19000);
    assert.deepEqual(events, ['start', 'pause', 'resume', 'pause']);
    await act(async () => ref.current.restart(new Date(Date.now() + 30000)));
    assert.equal(input.disabled, true);
    assert.throws(() => ref.current.restart(new Date(0)), /future date/);
    await act(async () => ref.current.pause());
    assert.deepEqual(events, ['start', 'pause', 'resume', 'pause', 'start', 'pause']);
});

test('render function exposes hook state as it runs, pauses, and resumes', async () => {
    const ref = React.createRef();
    let state;
    await act(async () => root.render(React.createElement(EditableTimer, {
        key: 'state', ref, initialValue: '00:00:02.000',
        renderTimerState: next => {
            state = next;
            return React.createElement('output', null, `${next.isRunning}:${next.totalMilliseconds}`);
        },
    })));
    await waitForInput('00:00:02.000');
    assert.deepEqual(state, {
        isRunning: false, totalMilliseconds: 0, totalSeconds: 0,
        days: 0, hours: 0, minutes: 0, seconds: 0, milliseconds: 0,
    });
    await act(async () => ref.current.start());
    assert.equal(state.isRunning, true);
    assert.ok(state.totalMilliseconds > 0 && state.totalMilliseconds <= 2000);
    assert.equal(state.totalSeconds, Math.ceil(state.totalMilliseconds / 1000));
    assert.equal(state.milliseconds, state.totalMilliseconds % 1000);
    assert.match(container.querySelector('output').textContent, /^true:/);
    const initial = state.totalMilliseconds;
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 80)); });
    assert.ok(state.totalMilliseconds < initial);
    await act(async () => ref.current.pause());
    assert.equal(state.isRunning, false);
    const paused = state.totalMilliseconds;
    const input = container.querySelector('input-duration');
    await act(async () => { input.value = '00:00:05.000'; input.dispatchEvent(new window.Event('change')); });
    assert.equal(state.totalMilliseconds, paused);
    await act(async () => ref.current.resume());
    assert.equal(state.isRunning, true);
    assert.ok(state.totalMilliseconds > 4900 && state.totalMilliseconds <= 5000);
    await act(async () => ref.current.restart(new Date(Date.now() + 93784005), false));
    assert.equal(state.isRunning, false);
    assert.equal(state.days, 1);
    assert.equal(state.hours, 2);
    assert.equal(state.minutes, 3);
    assert.ok(state.seconds >= 4 && state.seconds <= 5);
    await act(async () => ref.current.restart(new Date(Date.now() + 100)));
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 250)); });
    assert.equal(state.isRunning, false);
    assert.equal(state.totalMilliseconds, 0);
    assert.equal(state.totalSeconds, 0);
});
