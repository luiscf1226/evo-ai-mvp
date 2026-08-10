import * as SecureStore from 'expo-secure-store';
import * as Calendar from 'expo-calendar/legacy';

import {
  connectDeviceCalendar,
  disconnectDeviceCalendar,
  getDeviceCalendarState,
  setDeviceCalendarIncludeUntimed,
  syncDeviceCalendar,
  type DeviceCalendarMission,
} from './device-calendar';

jest.mock('expo-calendar/legacy', () => ({
  EntityTypes: { EVENT: 'event' },
  getCalendarPermissionsAsync: jest.fn(),
  requestCalendarPermissionsAsync: jest.fn(),
  getCalendarsAsync: jest.fn(),
  getDefaultCalendarAsync: jest.fn(),
  createCalendarAsync: jest.fn(),
  createEventAsync: jest.fn(),
  getEventAsync: jest.fn(),
  updateEventAsync: jest.fn(),
  deleteEventAsync: jest.fn(),
}));

const secureStore = SecureStore as jest.Mocked<typeof SecureStore>;
const deviceCalendar = Calendar as jest.Mocked<typeof Calendar>;

const writableCalendar = {
  id: 'calendar-1',
  title: 'Personal',
  allowsModifications: true,
  source: { name: 'iCloud', type: 'caldav' },
  color: '#FFFFFF',
} as never;

const timedMission: DeviceCalendarMission = {
  _id: 'mission-1',
  title: 'Caminar diez minutos',
  date: new Date(2026, 7, 10, 12).getTime(),
  scheduledAt: new Date(2026, 7, 10, 15, 30).getTime(),
  estimatedMinutes: 10,
  status: 'pending',
};

const untimedMission: DeviceCalendarMission = {
  _id: 'mission-2',
  title: 'Preparar botella de agua',
  date: new Date(2026, 7, 11, 12).getTime(),
  estimatedMinutes: 5,
  status: 'pending',
};

let storedValue: string | null;

describe('device calendar sync', () => {
  beforeEach(() => {
    storedValue = null;
    secureStore.getItemAsync.mockImplementation(async () => storedValue);
    secureStore.setItemAsync.mockImplementation(async (_key, value) => {
      storedValue = value;
    });
    secureStore.deleteItemAsync.mockResolvedValue(undefined);
    deviceCalendar.getCalendarPermissionsAsync.mockResolvedValue({
      granted: true,
      status: 'granted',
    } as never);
    deviceCalendar.requestCalendarPermissionsAsync.mockResolvedValue({
      granted: true,
      status: 'granted',
    } as never);
    deviceCalendar.getCalendarsAsync.mockResolvedValue([writableCalendar]);
    deviceCalendar.getDefaultCalendarAsync.mockResolvedValue(writableCalendar);
    deviceCalendar.createCalendarAsync.mockResolvedValue('evo-calendar');
    deviceCalendar.createEventAsync.mockResolvedValue('event-1');
    deviceCalendar.getEventAsync.mockResolvedValue({ id: 'event-1' } as never);
    deviceCalendar.updateEventAsync.mockResolvedValue('event-1');
    deviceCalendar.deleteEventAsync.mockResolvedValue(undefined);
  });

  it('requires an explicit permission request and connects to a writable calendar', async () => {
    const result = await connectDeviceCalendar('calendar-1');

    expect(deviceCalendar.requestCalendarPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(result.status).toBe('connected');
    expect((await getDeviceCalendarState()).calendarId).toBe('calendar-1');
  });

  it('creates stable timed events, skips untimed missions by default, and updates idempotently', async () => {
    await connectDeviceCalendar('calendar-1');

    const first = await syncDeviceCalendar([timedMission, untimedMission]);
    const second = await syncDeviceCalendar([timedMission, untimedMission]);

    expect(first.created).toBe(1);
    expect(second.created).toBe(0);
    expect(second.updated).toBe(0);
    expect(deviceCalendar.createEventAsync).toHaveBeenCalledTimes(1);
    expect(deviceCalendar.createEventAsync).toHaveBeenCalledWith(
      'calendar-1',
      expect.objectContaining({ allDay: false, title: timedMission.title, alarms: [] }),
    );

    const completed = { ...timedMission, status: 'completed' as const };
    const update = await syncDeviceCalendar([completed]);
    expect(update.updated).toBe(1);
    expect(deviceCalendar.updateEventAsync).toHaveBeenCalledWith(
      'event-1',
      expect.objectContaining({ notes: expect.stringContaining('completada') }),
    );
  });

  it('can include untimed all-day missions and removes archived mappings', async () => {
    await connectDeviceCalendar('calendar-1');
    await setDeviceCalendarIncludeUntimed(true);

    const created = await syncDeviceCalendar([timedMission, untimedMission]);
    expect(created.created).toBe(2);
    expect(deviceCalendar.createEventAsync).toHaveBeenCalledWith(
      'calendar-1',
      expect.objectContaining({ allDay: true, title: untimedMission.title }),
    );

    const archived = await syncDeviceCalendar([{ ...timedMission, status: 'archived' }]);
    expect(archived.deleted).toBe(2);
    expect(deviceCalendar.deleteEventAsync).toHaveBeenCalledTimes(2);
  });

  it('reports denied permission without reading calendars and supports removing Evo events', async () => {
    deviceCalendar.requestCalendarPermissionsAsync.mockResolvedValue({
      granted: false,
      status: 'denied',
    } as never);

    const denied = await connectDeviceCalendar('calendar-1');
    expect(denied.status).toBe('permission_denied');
    expect(deviceCalendar.getCalendarsAsync).not.toHaveBeenCalled();

    deviceCalendar.requestCalendarPermissionsAsync.mockResolvedValue({
      granted: true,
      status: 'granted',
    } as never);
    await connectDeviceCalendar('calendar-1');
    await syncDeviceCalendar([timedMission]);
    await disconnectDeviceCalendar(true);
    expect(deviceCalendar.deleteEventAsync).toHaveBeenCalledWith('event-1');
    expect((await getDeviceCalendarState()).enabled).toBe(false);
  });

  it('stops with recoverable state when calendar permission is revoked before sync', async () => {
    await connectDeviceCalendar('calendar-1');
    deviceCalendar.getCalendarPermissionsAsync.mockResolvedValue({
      granted: false,
      status: 'denied',
    } as never);

    await expect(syncDeviceCalendar([timedMission])).rejects.toThrow('permission_revoked');
    expect(deviceCalendar.createEventAsync).not.toHaveBeenCalled();
  });

  it('creates the dedicated Evo calendar when explicitly requested', async () => {
    const result = await connectDeviceCalendar(undefined, true);

    expect(deviceCalendar.createCalendarAsync).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Evo AI', entityType: 'event' }),
    );
    expect(result.calendar?.id).toBe('evo-calendar');
  });
});
