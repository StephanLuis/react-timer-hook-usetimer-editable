import React, { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import EditableTimer from './index.js';
import source from './demo.js?raw';

const h = React.createElement;

function Demo() {
    const timer = useRef(null);
    const [running, setRunning] = useState(false);
    const [status, setStatus] = useState('Ready.');

    function toggle() {
        try {
            if (running) timer.current.pause();
            else timer.current.start();
        } catch (error) {
            setStatus(error.message);
        }
    }

    return h(React.Fragment, null,
        h('div', { className: 'scroll' },
            h('div', { className: 'display' },
                h('div', { className: 'labels', 'aria-hidden': true },
                    ['Hours', 'Minutes', 'Seconds', 'Milliseconds'].map(label => h('span', { key: label }, label))),
                h(EditableTimer, {
                    ref: timer,
                    initialValue: '00:00:10.000',
                    inputProps: {
                        hoursDivider: ':', minutesDivider: ':', secondsDivider: ':',
                        microsecondsDivider: '', tabThrough: true, 'aria-label': 'Timer duration',
                    },
                    onStart: () => { setRunning(true); setStatus('Countdown running. Press Pause to edit the remaining time.'); },
                    onPause: () => { setRunning(false); setStatus('Countdown paused. Edit the remaining time or press Start.'); },
                    onExpire: () => { setRunning(false); setStatus('Countdown complete. Enter a duration to start again.'); },
                }))),
        h('button', { type: 'button', onClick: toggle }, running ? 'Pause' : 'Start'),
        h('p', { role: 'status' }, status));
}

document.querySelector('#demo-source').textContent = source;
createRoot(document.querySelector('#app')).render(h(Demo));
