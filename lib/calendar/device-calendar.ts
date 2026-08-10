import * as SecureStore from 'expo-secure-store';
import * as Calendar from 'expo-calendar/legacy';
import { Platform } from 'react-native';

import { addLocalDays, startOfLocalDay } from './calendar-date';

const STATE_KEY = 'evo.device-calendar.sync.v1';
const EVO_CALENDAR_TITLE = 'Evo AI';
const EVO_COLOR = '#4FD6B5';
const EVENT_NOTE = 'Creado por Evo AI. Evo sigue siendo la fuente de verdad.';

export type DeviceCalendarPermission = 'granted' | 'denied' | 'undetermined' | 'unavailable';

export type DeviceCalendarInfo = {
  id: string;
  title: string;
  allowsModifications: boolean;
  sourceName?: string;
};

export type DeviceCalendarMission = {
  _id: string;
  title: string;
  date: number;
  scheduledAt?: number;
  estimatedMinutes: number;
  status: 'active_today' | 'pending' | 'postponed' | 'completed' | 'skipped' | 'archived';
};

export type DeviceCalendarState = {
  enabled: boolean;
  calendarId?: string;
  calendarTitle?: string;
  includeUntimed: boolean;
  mappings: Record<string, { eventId: string; fingerprint: string }>;
};

export type DeviceCalendarSyncResult = {
  created: number;
  updated: number;
  deleted: number;
  failed: number;
  state: DeviceCalendarState;
};

type PermissionResponse = { granted?: boolean; status?: string };

const emptyState = (): DeviceCalendarState => ({
  enabled: false,
  includeUntimed: false,
  mappings: {},
});

function isNative() {
  return Platform.OS === 'ios' || Platform.OS === 'android';
}

function permissionFromResponse(response: PermissionResponse): DeviceCalendarPermission {
  if (!isNative()) return 'unavailable';
  if (response.granted || response.status === 'granted') return 'granted';
  if (response.status === 'undetermined') return 'undetermined';
  return 'denied';
}

function normalizeState(value: unknown): DeviceCalendarState {
  if (!value || typeof value !== 'object') return emptyState();
  const candidate = value as Partial<DeviceCalendarState>;
  return {
    enabled: candidate.enabled === true,
    calendarId: typeof candidate.calendarId === 'string' ? candidate.calendarId : undefined,
    calendarTitle:
      typeof candidate.calendarTitle === 'string' ? candidate.calendarTitle : undefined,
    includeUntimed: candidate.includeUntimed === true,
    mappings:
      candidate.mappings && typeof candidate.mappings === 'object' ? candidate.mappings : {},
  };
}

async function readState() {
  try {
    const raw = await SecureStore.getItemAsync(STATE_KEY);
    return raw ? normalizeState(JSON.parse(raw)) : emptyState();
  } catch {
    return emptyState();
  }
}

async function writeState(state: DeviceCalendarState) {
  await SecureStore.setItemAsync(STATE_KEY, JSON.stringify(state));
  return state;
}

function toCalendarInfo(calendar: Calendar.Calendar): DeviceCalendarInfo {
  return {
    id: calendar.id,
    title: calendar.title,
    allowsModifications: calendar.allowsModifications,
    sourceName: calendar.source?.name,
  };
}

function eventDates(mission: DeviceCalendarMission) {
  if (mission.scheduledAt !== undefined) {
    const start = new Date(mission.scheduledAt);
    return {
      startDate: start,
      endDate: new Date(start.getTime() + Math.max(1, mission.estimatedMinutes) * 60_000),
      allDay: false,
    };
  }

  const start = startOfLocalDay(mission.date);
  return { startDate: start, endDate: addLocalDays(start, 1), allDay: true };
}

function eventDetails(mission: DeviceCalendarMission) {
  const dates = eventDates(mission);
  const status = mission.status === 'completed' ? 'completada' : 'pendiente';
  return {
    title: mission.title,
    notes: `${EVENT_NOTE}\nEstado: ${status}`,
    startDate: dates.startDate,
    endDate: dates.endDate,
    allDay: dates.allDay,
    alarms: [],
  };
}

function fingerprint(mission: DeviceCalendarMission) {
  const dates = eventDates(mission);
  return [
    mission._id,
    mission.title,
    dates.startDate.getTime(),
    dates.endDate.getTime(),
    dates.allDay,
    mission.status === 'completed' ? 'completed' : 'pending',
  ].join('|');
}

export async function getDeviceCalendarPermission(): Promise<DeviceCalendarPermission> {
  if (!isNative()) return 'unavailable';
  try {
    const response = await Calendar.getCalendarPermissionsAsync();
    return permissionFromResponse(response);
  } catch {
    return 'unavailable';
  }
}

export async function requestDeviceCalendarPermission(): Promise<DeviceCalendarPermission> {
  if (!isNative()) return 'unavailable';
  try {
    const response = await Calendar.requestCalendarPermissionsAsync();
    return permissionFromResponse(response);
  } catch {
    return 'unavailable';
  }
}

export async function getDeviceCalendarState() {
  return readState();
}

export async function listWritableDeviceCalendars(): Promise<DeviceCalendarInfo[]> {
  if (!isNative()) return [];
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  return calendars.filter((calendar) => calendar.allowsModifications).map(toCalendarInfo);
}

async function createEvoCalendar(calendars: Calendar.Calendar[]) {
  const sourceCalendar = calendars[0] ?? (await Calendar.getDefaultCalendarAsync());
  const id = await Calendar.createCalendarAsync({
    title: EVO_CALENDAR_TITLE,
    name: EVO_CALENDAR_TITLE,
    color: EVO_COLOR,
    entityType: Calendar.EntityTypes.EVENT,
    source: sourceCalendar.source,
  });
  return { id, title: EVO_CALENDAR_TITLE, allowsModifications: true };
}

export async function connectDeviceCalendar(
  preferredCalendarId?: string,
  createDedicated = false,
): Promise<{
  status: 'connected' | 'permission_denied' | 'no_writable_calendar' | 'unavailable';
  permission: DeviceCalendarPermission;
  calendar?: DeviceCalendarInfo;
  calendars: DeviceCalendarInfo[];
}> {
  const permission = await requestDeviceCalendarPermission();
  if (permission !== 'granted') {
    return {
      status: permission === 'unavailable' ? 'unavailable' : 'permission_denied',
      permission,
      calendars: [],
    };
  }

  let writable: DeviceCalendarInfo[] = [];
  try {
    writable = await listWritableDeviceCalendars();
  } catch {
    return { status: 'unavailable', permission, calendars: [] };
  }

  let calendar = preferredCalendarId
    ? writable.find((item) => item.id === preferredCalendarId)
    : undefined;
  if (!calendar && createDedicated) {
    try {
      const records = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
      calendar = await createEvoCalendar(records.filter((item) => item.allowsModifications));
      writable = [...writable, calendar];
    } catch {
      return { status: 'no_writable_calendar', permission, calendars: writable };
    }
  }
  calendar ??= writable[0];
  if (!calendar) return { status: 'no_writable_calendar', permission, calendars: writable };

  const previous = await readState();
  await writeState({
    ...previous,
    enabled: true,
    calendarId: calendar.id,
    calendarTitle: calendar.title,
  });
  return { status: 'connected', permission, calendar, calendars: writable };
}

export async function setDeviceCalendarIncludeUntimed(includeUntimed: boolean) {
  const state = await readState();
  return writeState({ ...state, includeUntimed });
}

export async function disconnectDeviceCalendar(removeEvents: boolean) {
  const state = await readState();
  if (removeEvents && isNative()) {
    await Promise.all(
      Object.values(state.mappings).map(async ({ eventId }) => {
        try {
          await Calendar.deleteEventAsync(eventId);
        } catch {
          // The user may already have removed an event from the device calendar.
        }
      }),
    );
  }
  return writeState(emptyState());
}

export async function syncDeviceCalendar(
  missions: DeviceCalendarMission[],
): Promise<DeviceCalendarSyncResult> {
  const state = await readState();
  if (!isNative() || !state.enabled || !state.calendarId) {
    return { created: 0, updated: 0, deleted: 0, failed: 0, state };
  }

  const permission = await getDeviceCalendarPermission();
  if (permission !== 'granted') throw new Error('permission_revoked');

  const writable = await listWritableDeviceCalendars();
  const target = writable.find((calendar) => calendar.id === state.calendarId);
  if (!target) throw new Error('calendar_missing');

  const desired = missions.filter(
    (mission) =>
      mission.status !== 'archived' && (mission.scheduledAt !== undefined || state.includeUntimed),
  );
  const nextMappings = { ...state.mappings };
  let created = 0;
  let updated = 0;
  let deleted = 0;
  let failed = 0;

  for (const mission of desired) {
    const nextFingerprint = fingerprint(mission);
    const mapping = nextMappings[mission._id];
    try {
      if (mapping?.fingerprint === nextFingerprint) continue;
      if (mapping) {
        try {
          await Calendar.getEventAsync(mapping.eventId);
          await Calendar.updateEventAsync(mapping.eventId, eventDetails(mission));
          updated += 1;
        } catch {
          const eventId = await Calendar.createEventAsync(state.calendarId, eventDetails(mission));
          nextMappings[mission._id] = { eventId, fingerprint: nextFingerprint };
          created += 1;
          continue;
        }
        nextMappings[mission._id] = { ...mapping, fingerprint: nextFingerprint };
      } else {
        const eventId = await Calendar.createEventAsync(state.calendarId, eventDetails(mission));
        nextMappings[mission._id] = { eventId, fingerprint: nextFingerprint };
        created += 1;
      }
    } catch {
      failed += 1;
    }
  }

  const desiredIds = new Set(desired.map((mission) => mission._id));
  for (const [missionId, mapping] of Object.entries(nextMappings)) {
    if (desiredIds.has(missionId)) continue;
    try {
      await Calendar.deleteEventAsync(mapping.eventId);
      deleted += 1;
    } catch {
      // Missing events are already reconciled from Evo's point of view.
    }
    delete nextMappings[missionId];
  }

  const nextState = await writeState({ ...state, mappings: nextMappings });
  return { created, updated, deleted, failed, state: nextState };
}
