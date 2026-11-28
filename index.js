import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import InputDuration from '@stephanluis/react-input-duration';
import * as timerModule from 'react-timer-hook';

const h = React.createElement;
const { useTimer } = timerModule.useTimer ? timerModule : timerModule.default;

function durationValue(total) {
    const pad = (value, width) => String(value).padStart(width, '0');
    const days = Math.floor(total / 86400000);
    const hours = Math.floor(total % 86400000 / 3600000);
    const minutes = Math.floor(total % 3600000 / 60000);
    const seconds = Math.floor(total % 60000 / 1000);
    return `${days}:${pad(hours, 2)}:${pad(minutes, 2)}:${pad(seconds, 2)}.${pad(total % 1000, 3)}`;
}

const EditableTimer = forwardRef(function EditableTimer({
    initialValue = '00:00:10.000', interval = 10, inputProps, renderTimerState, onStart, onPause, onResume, onExpire,
}, ref) {
    if (!Number.isFinite(interval) || interval <= 0) throw new RangeError('Interval must be a positive number.');
    const [value, setValue] = useState(initialValue);
    const [running, setRunning] = useState(false);
    const inputRef = useRef(null);
    const active = useRef(null);
    const initialExpiry = useRef(new Date());

    function complete() {
        if (active.current === null || Date.now() < active.current) return;
        active.current = null;
        setRunning(false);
        setValue(durationValue(0));
        onExpire?.();
    }

    const timer = useTimer({ expiryTimestamp: initialExpiry.current, autoStart: false, interval, onExpire: complete });

    useEffect(() => {
        if (active.current === null || !timer.isRunning) return;
        if (timer.totalMilliseconds <= 0) complete();
        else setValue(durationValue(timer.totalMilliseconds));
    }, [timer.totalMilliseconds, timer.isRunning]);

    function inputDuration() {
        const element = inputRef.current;
        if (!element || typeof element.checkValidity !== 'function') throw new Error('The duration input is still loading.');
        if (element.disabled) throw new Error('The duration input is disabled.');
        if (!element.checkValidity()) throw new Error('Enter a complete duration.');
        let total;
        try {
            total = element.valueAsMilliseconds;
        } catch (error) {
            if (!(error instanceof RangeError)) throw error;
            throw new Error('Enter a duration greater than zero and within the supported date range.');
        }
        const target = Date.now() + total;
        if (!Number.isSafeInteger(total) || total <= 0 || !Number.isFinite(new Date(target).getTime())) {
            throw new Error('Enter a duration greater than zero and within the supported date range.');
        }
        setValue(element.value);
        return target;
    }

    function startFromInput(callback) {
        if (active.current !== null) return;
        const target = inputDuration();
        active.current = target;
        setRunning(true);
        timer.restart(new Date(target), true);
        callback?.();
    }

    useImperativeHandle(ref, () => ({
        start() { startFromInput(onStart); },
        pause() {
            const current = active.current;
            if (current === null) return;
            const remaining = Math.max(0, current - Date.now());
            if (remaining === 0) {
                timer.pause();
                complete();
                return;
            }
            active.current = null;
            timer.pause();
            setRunning(false);
            setValue(durationValue(inputProps?.noMicroseconds ? Math.ceil(remaining / 1000) * 1000 : remaining));
            onPause?.();
        },
        resume() { startFromInput(onResume); },
        restart(expiryTimestamp, autoStart = true) {
            const target = expiryTimestamp instanceof Date ? expiryTimestamp.getTime() : NaN;
            const remaining = target - Date.now();
            if (!Number.isFinite(target) || !Number.isSafeInteger(remaining) || remaining <= 0) {
                throw new RangeError('Expiry must be a valid future date within the supported range.');
            }
            const wasRunning = active.current !== null;
            timer.restart(new Date(target), autoStart);
            active.current = autoStart ? target : null;
            setRunning(autoStart);
            setValue(durationValue(remaining));
            if (autoStart) onStart?.();
            else if (wasRunning) onPause?.();
        },
    }));

    const { isRunning, totalMilliseconds, totalSeconds, days, hours, minutes, seconds, milliseconds } = timer;
    return h(React.Fragment, null,
        h(InputDuration, {
            ...inputProps,
            ref: inputRef,
            value,
            onChange: nextValue => { setValue(nextValue); inputProps?.onChange?.(nextValue); },
            disabled: running || Boolean(inputProps?.disabled),
            'aria-label': inputProps?.['aria-label'] ?? (running ? 'Time remaining' : 'Set duration'),
        }),
        renderTimerState?.({ isRunning, totalMilliseconds, totalSeconds, days, hours, minutes, seconds, milliseconds }));
});

export default EditableTimer;
