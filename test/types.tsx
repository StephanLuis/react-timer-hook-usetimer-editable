import { createRef } from 'react';
import EditableTimer, { type EditableTimerHandle } from '../index.js';

const timer = createRef<EditableTimerHandle>();
<EditableTimer ref={timer} initialValue="00:00:10.000" interval={10}
    inputProps={{ noHours: true, name: 'duration', onChange: value => value.toUpperCase() }}
    onExpire={() => {}}
    renderTimerState={({ isRunning, totalMilliseconds, totalSeconds, days, hours, minutes, seconds, milliseconds }) =>
        <span>{String(isRunning)} {totalMilliseconds + totalSeconds + days + hours + minutes + seconds + milliseconds}</span>} />;
timer.current?.start();
timer.current?.pause();
timer.current?.resume();
timer.current?.restart(new Date(), false);
// @ts-expect-error The value is managed by the integration.
<EditableTimer inputProps={{ value: '00:00:10.000' }} />;
