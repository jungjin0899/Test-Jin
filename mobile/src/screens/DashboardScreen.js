import React, { useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, RefreshControl, TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import useStore from '../store/useStore';
import { getDevices, getAlarmEvents, getHistorySummary } from '../services/api';
import { getSocket } from '../services/socket';

const C = {
  bg: '#0A0A1A', surface: '#141428', card: '#1A1A35',
  primary: '#00D4FF', success: '#00FF88', warning: '#FFB800',
  danger: '#FF4444', text: '#E8E8FF', muted: '#666699',
  border: '#1E1E3A',
};

export default function DashboardScreen() {
  const { devices, setDevices, tagValues, setTagValues, activeAlarms, setActiveAlarms,
          updateDeviceStatus, setTagValue, addAlarm, clearAlarm, acknowledgeAlarm,
          socketConnected, setSocketConnected } = useStore();

  const [refreshing, setRefreshing] = React.useState(false);

  async function load() {
    try {
      const [devs, alarms, summary] = await Promise.all([
        getDevices(),
        getAlarmEvents(true),
        getHistorySummary(),
      ]);
      setDevices(devs);
      setActiveAlarms(alarms);
      setTagValues(summary.filter((s) => s.value !== null));
    } catch (e) {
      console.warn('Load error:', e.message);
    }
  }

  useEffect(() => {
    load();
    const socket = getSocket();

    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));
    socket.on('tag_update', setTagValue);
    socket.on('device_status', ({ deviceId, connected, lastError }) =>
      updateDeviceStatus(deviceId, { connected, lastError })
    );
    socket.on('alarm_triggered', (alarm) => addAlarm({ ...alarm, id: alarm.eventId, active: true, acknowledged: false }));
    socket.on('alarm_cleared', ({ eventId }) => clearAlarm(eventId));
    socket.on('alarm_acknowledged', ({ eventId }) => acknowledgeAlarm(eventId));

    if (socket.connected) setSocketConnected(true);

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('tag_update');
      socket.off('device_status');
      socket.off('alarm_triggered');
      socket.off('alarm_cleared');
      socket.off('alarm_acknowledged');
    };
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const connectedDevices = devices.filter((d) => d.status?.connected).length;
  const unackAlarms = activeAlarms.filter((a) => !a.acknowledged).length;
  const tagCount = Object.keys(tagValues).length;

  return (
    <SafeAreaView style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>PLC 모니터</Text>
        <View style={[s.dot, { backgroundColor: socketConnected ? C.success : C.danger }]} />
      </View>

      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />}
      >
        {/* Summary Cards */}
        <View style={s.row}>
          <SummaryCard label="연결 장치" value={`${connectedDevices}/${devices.length}`} color={C.success} icon="🔌" />
          <SummaryCard label="모니터 태그" value={tagCount} color={C.primary} icon="📡" />
          <SummaryCard label="미확인 알람" value={unackAlarms} color={unackAlarms > 0 ? C.danger : C.muted} icon="🔔" />
        </View>

        {/* Device Status */}
        <Text style={s.sectionTitle}>장치 상태</Text>
        {devices.length === 0 ? (
          <Text style={s.empty}>등록된 장치가 없습니다</Text>
        ) : (
          devices.map((device) => (
            <DeviceCard key={device.id} device={device} />
          ))
        )}

        {/* Active Alarms */}
        {activeAlarms.length > 0 && (
          <>
            <Text style={s.sectionTitle}>활성 알람</Text>
            {activeAlarms.slice(0, 5).map((alarm) => (
              <AlarmBanner key={alarm.id || alarm.eventId} alarm={alarm} />
            ))}
          </>
        )}

        {/* Recent Tag Values */}
        <Text style={s.sectionTitle}>최근 태그 값</Text>
        {Object.values(tagValues).length === 0 ? (
          <Text style={s.empty}>데이터 없음</Text>
        ) : (
          Object.values(tagValues).slice(0, 10).map((tv) => (
            <TagRow key={tv.tagId || tv.tag_id} tv={tv} />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function SummaryCard({ label, value, color, icon }) {
  return (
    <View style={[s.summaryCard, { borderColor: color }]}>
      <Text style={s.summaryIcon}>{icon}</Text>
      <Text style={[s.summaryValue, { color }]}>{value}</Text>
      <Text style={s.summaryLabel}>{label}</Text>
    </View>
  );
}

function DeviceCard({ device }) {
  const connected = device.status?.connected;
  const typeLabel = {
    mitsubishi_q: 'Mitsubishi Q',
    mitsubishi_fx5: 'Mitsubishi FX5',
    ls_xgt: 'LS산전 XGT',
  }[device.type] || device.type;

  return (
    <View style={s.card}>
      <View style={[s.statusDot, { backgroundColor: connected ? C.success : C.danger }]} />
      <View style={{ flex: 1 }}>
        <Text style={s.cardTitle}>{device.name}</Text>
        <Text style={s.cardSub}>{typeLabel} · {device.host}:{device.port}</Text>
        {!connected && device.status?.lastError && (
          <Text style={[s.cardSub, { color: C.danger }]}>{device.status.lastError}</Text>
        )}
      </View>
      <Text style={{ color: connected ? C.success : C.danger, fontSize: 12 }}>
        {connected ? '연결됨' : '끊김'}
      </Text>
    </View>
  );
}

function AlarmBanner({ alarm }) {
  const severityColor = { CRITICAL: C.danger, WARNING: C.warning, INFO: C.primary }[alarm.severity] || C.warning;
  return (
    <View style={[s.alarmBanner, { borderLeftColor: severityColor }]}>
      <Text style={[s.alarmSeverity, { color: severityColor }]}>{alarm.severity}</Text>
      <Text style={s.alarmName}>{alarm.alarmName || alarm.alarm_name}</Text>
      <Text style={s.alarmDetail}>{alarm.tagName || alarm.tag_name} = {alarm.value?.toFixed(2)}</Text>
      {alarm.acknowledged && <Text style={[s.alarmDetail, { color: C.muted }]}>확인됨</Text>}
    </View>
  );
}

function TagRow({ tv }) {
  const quality = tv.quality === 1 || tv.quality === true;
  return (
    <View style={s.tagRow}>
      <Text style={s.tagName}>{tv.name || tv.tagName}</Text>
      <Text style={[s.tagValue, { color: quality ? C.primary : C.muted }]}>
        {quality && tv.value !== null ? `${Number(tv.value).toFixed(2)} ${tv.unit || ''}` : '--'}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
  title: { color: C.text, fontSize: 22, fontWeight: 'bold' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  row: { flexDirection: 'row', paddingHorizontal: 12, gap: 8, marginBottom: 8 },
  summaryCard: { flex: 1, backgroundColor: C.card, borderRadius: 12, padding: 12, alignItems: 'center', borderWidth: 1 },
  summaryIcon: { fontSize: 24, marginBottom: 4 },
  summaryValue: { fontSize: 22, fontWeight: 'bold' },
  summaryLabel: { color: C.muted, fontSize: 11, marginTop: 2 },
  sectionTitle: { color: C.muted, fontSize: 12, fontWeight: '600', marginHorizontal: 16, marginTop: 20, marginBottom: 8, letterSpacing: 1 },
  empty: { color: C.muted, textAlign: 'center', padding: 20 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, marginHorizontal: 12, marginBottom: 8, padding: 14, borderRadius: 12, gap: 12 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  cardTitle: { color: C.text, fontSize: 15, fontWeight: '600' },
  cardSub: { color: C.muted, fontSize: 12, marginTop: 2 },
  alarmBanner: { backgroundColor: C.card, marginHorizontal: 12, marginBottom: 6, padding: 12, borderRadius: 10, borderLeftWidth: 4 },
  alarmSeverity: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  alarmName: { color: C.text, fontSize: 14, fontWeight: '600', marginTop: 2 },
  alarmDetail: { color: C.muted, fontSize: 12, marginTop: 2 },
  tagRow: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: C.card, marginHorizontal: 12, marginBottom: 4, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8 },
  tagName: { color: C.text, fontSize: 13 },
  tagValue: { fontSize: 13, fontWeight: '600' },
});
