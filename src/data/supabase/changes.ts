import EventEmitter from 'eventemitter3';
import { AppState } from 'react-native';
import type { StoreEvent } from '../repositories';
import { setChangeListener } from './repositories';
import { currentSession } from './client';

const emitter = new EventEmitter();
const allEvents: StoreEvent[] = [
  'agents:changed','customers:changed','products:changed','orders:changed',
  'leaves:changed','holidays:changed','bills:changed','payments:changed',
  'notifications:changed','settings:changed',
];
let subscriptionCount = 0;
let interval: ReturnType<typeof setInterval> | undefined;
let appState: ReturnType<typeof AppState.addEventListener> | undefined;

function invalidate(events: StoreEvent[]) {
  for (const event of events) emitter.emit(event);
}

setChangeListener(invalidate);

// One foreground refresh for all mounted queries across devices.
async function refresh() {
  const session = await currentSession();
  if (session) invalidate(allEvents);
}

export function subscribeHostedChanges(events: StoreEvent[], listener: () => void) {
  for (const event of events) emitter.on(event, listener);
  if (++subscriptionCount === 1) {
    interval = setInterval(() => {
      if (AppState.currentState === 'active') void refresh().catch(() => undefined);
    }, 20_000);
    appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh().catch(() => undefined);
    });
  }
  return () => {
    for (const event of events) emitter.off(event, listener);
    if (--subscriptionCount === 0) {
      clearInterval(interval);
      appState?.remove();
    }
  };
}
