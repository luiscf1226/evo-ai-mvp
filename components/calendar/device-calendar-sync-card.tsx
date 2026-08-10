import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { AppButton, AppText, GlassCard } from '@/components/ui';
import {
  connectDeviceCalendar,
  disconnectDeviceCalendar,
  getDeviceCalendarPermission,
  getDeviceCalendarState,
  listWritableDeviceCalendars,
  requestDeviceCalendarPermission,
  setDeviceCalendarIncludeUntimed,
  syncDeviceCalendar,
  type DeviceCalendarInfo,
  type DeviceCalendarMission,
  type DeviceCalendarPermission,
  type DeviceCalendarState,
} from '@/lib/calendar/device-calendar';
import { colors, radius, spacing } from '@/lib/theme';

function permissionCopy(permission: DeviceCalendarPermission) {
  if (permission === 'granted') return 'Permiso concedido en este dispositivo.';
  if (permission === 'denied') return 'Permiso bloqueado. Puedes habilitarlo desde Ajustes.';
  if (permission === 'unavailable') return 'No disponible en este entorno.';
  return 'Aún no conectado.';
}

function errorCopy(error: unknown) {
  if (error instanceof Error && error.message === 'permission_revoked') {
    return 'El permiso del calendario cambió. Habilítalo desde Ajustes y vuelve a sincronizar.';
  }
  if (error instanceof Error && error.message === 'calendar_missing') {
    return 'Ese calendario ya no está disponible. Elige otro para continuar.';
  }
  return 'No pudimos sincronizar. Revisa el permiso del calendario e inténtalo de nuevo.';
}

export function DeviceCalendarSyncCard({ missions }: { missions: DeviceCalendarMission[] }) {
  const [permission, setPermission] = useState<DeviceCalendarPermission>('undetermined');
  const [state, setState] = useState<DeviceCalendarState | null>(null);
  const [calendars, setCalendars] = useState<DeviceCalendarInfo[]>([]);
  const [selectedCalendarId, setSelectedCalendarId] = useState<string | undefined>();
  const [busy, setBusy] = useState<'connect' | 'sync' | 'disconnect' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const syncingRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    void Promise.all([getDeviceCalendarState(), getDeviceCalendarPermission()]).then(
      async ([saved, currentPermission]) => {
        if (!mounted) return;
        setState(saved);
        setPermission(currentPermission);
        if (currentPermission === 'granted') {
          try {
            const options = await listWritableDeviceCalendars();
            if (mounted) {
              setCalendars(options);
              setSelectedCalendarId(saved.calendarId ?? options[0]?.id);
            }
          } catch {
            if (mounted) setMessage('No pudimos leer tus calendarios disponibles.');
          }
        }
      },
    );
    return () => {
      mounted = false;
    };
  }, []);

  const loadCalendars = async () => {
    const options = await listWritableDeviceCalendars();
    setCalendars(options);
    setSelectedCalendarId((current) => current ?? options[0]?.id);
    return options;
  };

  const requestAccess = async () => {
    setBusy('connect');
    setMessage(null);
    try {
      const currentPermission = await requestDeviceCalendarPermission();
      setPermission(currentPermission);
      if (currentPermission === 'granted') {
        const options = await loadCalendars();
        setMessage(
          options.length
            ? 'Elige dónde quieres que Evo mantenga tus misiones.'
            : 'No encontramos un calendario editable. Puedes crear uno de Evo AI.',
        );
      } else if (currentPermission === 'denied') {
        setMessage('El permiso quedó bloqueado. Habilítalo desde Ajustes si cambias de opinión.');
      }
    } catch {
      setMessage('No pudimos solicitar el permiso del calendario.');
    } finally {
      setBusy(null);
    }
  };

  const connect = async (createDedicated: boolean) => {
    setBusy('connect');
    setMessage(null);
    try {
      const result = await connectDeviceCalendar(selectedCalendarId, createDedicated);
      setPermission(result.permission);
      setCalendars(result.calendars);
      if (result.status !== 'connected' || !result.calendar) {
        setMessage(
          result.status === 'no_writable_calendar'
            ? 'No hay un calendario editable. Crea uno desde la app Calendario del dispositivo.'
            : 'No pudimos conectar ese calendario.',
        );
        return;
      }
      const saved = await getDeviceCalendarState();
      setState(saved);
      setSelectedCalendarId(result.calendar.id);
      setMessage(`Conectado a ${result.calendar.title}.`);
    } catch {
      setMessage('No pudimos conectar el calendario. Inténtalo de nuevo.');
    } finally {
      setBusy(null);
    }
  };

  const sync = async () => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    setBusy('sync');
    setMessage(null);
    try {
      const result = await syncDeviceCalendar(missions);
      setState(result.state);
      setMessage(
        result.failed
          ? `Sincronización parcial: ${result.failed} misión no pudo actualizarse.`
          : `Calendario actualizado: ${result.created} añadidas, ${result.updated} actualizadas.`,
      );
    } catch (error) {
      if (error instanceof Error && error.message === 'permission_revoked') {
        setPermission('denied');
      }
      setMessage(errorCopy(error));
    } finally {
      syncingRef.current = false;
      setBusy(null);
    }
  };

  const toggleUntimed = async (includeUntimed: boolean) => {
    const saved = await setDeviceCalendarIncludeUntimed(includeUntimed);
    setState(saved);
    if (saved.enabled) void sync();
  };

  const disconnect = async (removeEvents: boolean) => {
    setBusy('disconnect');
    setMessage(null);
    try {
      await disconnectDeviceCalendar(removeEvents);
      setState(await getDeviceCalendarState());
      setMessage(
        removeEvents
          ? 'Desconectado y eventos de Evo eliminados.'
          : 'Desconectado. Tus eventos se conservaron.',
      );
    } catch {
      setMessage('No pudimos desconectar el calendario.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <GlassCard
      accessibilityLabel="Sincronización con calendario del dispositivo"
      style={styles.card}
      tone="sky"
    >
      <View style={styles.heading}>
        <View style={styles.headingCopy}>
          <AppText tone="sky" variant="overline">
            CALENDARIO DEL DISPOSITIVO
          </AppText>
          <AppText variant="h3">Lleva tus misiones contigo</AppText>
        </View>
        <View style={styles.dot} />
      </View>
      <AppText tone="muted" variant="caption">
        Solo añadiremos y actualizaremos las misiones que elijas. Evo no lee ni modifica eventos
        ajenos.
      </AppText>

      {Platform.OS === 'web' ? (
        <AppText tone="muted" variant="caption">
          Disponible en la app móvil para iOS y Android.
        </AppText>
      ) : null}

      <AppText
        accessibilityLiveRegion="polite"
        tone={permission === 'denied' ? 'coral' : 'muted'}
        variant="caption"
      >
        {permissionCopy(permission)}
      </AppText>

      {!state?.enabled ? (
        <>
          {permission !== 'granted' ? (
            <AppButton
              disabled={busy !== null || Platform.OS === 'web'}
              label="Conectar calendario"
              loading={busy === 'connect'}
              onPress={() => void requestAccess()}
              variant="secondary"
            />
          ) : null}
          {permission === 'granted' ? (
            <>
              <View style={styles.calendarOptions}>
                {calendars.map((calendar) => (
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ selected: selectedCalendarId === calendar.id }}
                    key={calendar.id}
                    onPress={() => setSelectedCalendarId(calendar.id)}
                    style={[
                      styles.calendarOption,
                      selectedCalendarId === calendar.id && styles.calendarOptionSelected,
                    ]}
                  >
                    <AppText variant="bodyStrong">{calendar.title}</AppText>
                    <AppText tone="muted" variant="caption">
                      {calendar.sourceName ?? 'Calendario editable'}
                    </AppText>
                  </Pressable>
                ))}
              </View>
              <View style={styles.actions}>
                {calendars.length ? (
                  <AppButton
                    disabled={busy !== null || !selectedCalendarId}
                    label="Usar calendario elegido"
                    loading={busy === 'connect'}
                    onPress={() => void connect(false)}
                    size="compact"
                    style={styles.flexButton}
                    variant="primary"
                  />
                ) : null}
                <AppButton
                  disabled={busy !== null}
                  label="Crear Evo AI"
                  loading={busy === 'connect' && !calendars.length}
                  onPress={() => void connect(true)}
                  size="compact"
                  style={styles.flexButton}
                  variant="ghost"
                />
              </View>
            </>
          ) : null}
        </>
      ) : (
        <>
          <View style={styles.connectedRow}>
            <View style={styles.headingCopy}>
              <AppText variant="bodyStrong">
                {state.calendarTitle ?? 'Calendario conectado'}
              </AppText>
              <AppText tone="mint" variant="caption">
                Sincronización opt-in activa
              </AppText>
            </View>
            <Switch
              accessibilityLabel="Incluir misiones sin hora como todo el día"
              onValueChange={(value) => void toggleUntimed(value)}
              thumbColor={colors.white}
              trackColor={{ false: colors.borderStrong, true: colors.mintDeep }}
              value={state.includeUntimed}
            />
          </View>
          <AppText tone="muted" variant="caption">
            Misiones sin hora: {state.includeUntimed ? 'todo el día' : 'no se exportan'}.
          </AppText>
          <AppButton
            disabled={busy !== null}
            label="Sincronizar ahora"
            loading={busy === 'sync'}
            onPress={() => void sync()}
            variant="primary"
          />
          <View style={styles.actions}>
            <AppButton
              disabled={busy !== null}
              label="Desconectar y conservar"
              loading={busy === 'disconnect'}
              onPress={() => void disconnect(false)}
              size="compact"
              style={styles.flexButton}
              variant="secondary"
            />
            <AppButton
              disabled={busy !== null}
              label="Quitar eventos de Evo"
              onPress={() => void disconnect(true)}
              size="compact"
              style={styles.flexButton}
              variant="ghost"
            />
          </View>
        </>
      )}
      {message ? (
        <AppText accessibilityLiveRegion="polite" tone="muted" variant="caption">
          {message}
        </AppText>
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headingCopy: { flex: 1, gap: spacing.xxs },
  dot: { width: 12, height: 12, borderRadius: radius.round, backgroundColor: colors.sky },
  calendarOptions: { gap: spacing.xs },
  calendarOption: {
    gap: spacing.xxs,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  calendarOptionSelected: { borderColor: colors.sky, backgroundColor: colors.skySoft },
  actions: { flexDirection: 'row', gap: spacing.xs },
  flexButton: { flex: 1 },
  connectedRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
