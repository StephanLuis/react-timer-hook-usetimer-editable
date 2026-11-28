import type { ForwardRefExoticComponent, ReactNode, RefAttributes } from 'react';
import type { InputDurationProps } from '@stephanluis/react-input-duration';

export interface EditableTimerHandle {
    start(): void;
    pause(): void;
    resume(): void;
    restart(expiryTimestamp: Date, autoStart?: boolean): void;
}

export interface EditableTimerState {
    isRunning: boolean;
    totalMilliseconds: number;
    totalSeconds: number;
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    milliseconds: number;
}

export interface EditableTimerProps {
    initialValue?: string;
    /** Update interval in milliseconds, default 10. */
    interval?: number;
    inputProps?: Omit<InputDurationProps, 'value' | 'defaultValue' | 'children'>;
    /** Render additional content using the underlying hook's state. */
    renderTimerState?: (state: EditableTimerState) => ReactNode;
    onStart?: () => void;
    onPause?: () => void;
    onResume?: () => void;
    onExpire?: () => void;
}

declare const EditableTimer: ForwardRefExoticComponent<EditableTimerProps & RefAttributes<EditableTimerHandle>>;
export default EditableTimer;
