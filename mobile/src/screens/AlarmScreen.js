import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, TouchableOpacity, Alert, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import useStore from '../store/useStore';
import { getAlarmEvents, acknowledgeAlarm } from '../services/api';

const C = {
  bg: '#0A0A1A', card: '#1A1A35', primary: '#00D4FF',
  success: '#00FF88', warning: '#FFB800', danger: '#FF4444',
  text: '#E8E8FF', muted: '#666699', border: '#1E1E3A',
};

const SEV_COLOR = { CRITICAL: C.danger, WARNING: C.warning, INFO: C.primary };

export default function AlarmScreen() {
  const { activeAlarms, setActiveAlarms, acknowledgeAlarm: ackInStore } = useStore();
  const [showAll, setShowAll] = useState(false);
  const [allEvents, setAllEvents] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    try {
      const active = await getAlarmEvents(true);
      setActiveAlarms(active);
      if (showAll) {
        const all = await getAlarmEvents();
        setAllEvents(all);
      }
    } catch (e) {
      console.warn(e.message);
    }
  }

  useEffect(() => { load(); }, [showAll]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [showAll]);

  const displayedAlarms = showAll ? allEvents : activeAlarms;

  async function onAck(eventId) {
    await acknowledgeAlarm(eventId, 'operator');
    ackInStore(eventId);
    load();
  }

  function confirmAck(alarm) {
    Alert.alert(
      '알람 확인',
      `"${alarm.alarm_name || alarm.alarmName}" 알람을 확인 처리하시겠습니까?`,
      [
        { text: '취소', style: 'cancel' },
        { text: '확인', onPress: () => onAck(alarm.id || alarm.eventId) },
      ]
    );
  }

  const unackCount = activeAlarms.filter((a) => !a.acknowledged).length;

  return (
    <SafeAreaView style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>알람</Text>
        {unackCount > 0 && (
          <View style={s.badge}>
            <Text style={s.badgeText}>{unackCount}</Text>
          </View>
        )}
      </View>

      {/* Tabs */}
      <View style={s.tabs}>
        <TouchableOpacity style={[s.tab, !showAll && s.tabActive]} onPress={() => setShowAll(false)}>
          <Text style={[s.tabText, !showAll && s.tabTextActive]}>활성 ({activeAlarms.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.tab, showAll && s.tabActive]} onPress={() => setShowAll(true)}>
          <Text style={[s.tabText, showAll && s.tabTextActive]}>전체 이력</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={displayedAlarms}
        keyExtractor={(a) => String(a.id || a.eventId)}
        ListEmptyComponent={<Text style={s.empty}>알람 없음</Text>}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />}
        renderItem={({ item: alarm }) => {
          const color = SEV_COLOR[alarm.severity] || C.warning;
          const acked = alarm.acknowledged;
          const isActive = alarm.active !== false && alarm.active !== 0;
          return (
            <View style={[s.card, { borderLeftColor: color, opacity: !isActive ? 0.6 : 1 }]}>
              <View style={{ flex: 1 }}>
                <View style={s.row}>
                  <Text style={[s.severity, { color }]}>{alarm.severity}</Text>
                  {!isActive && <Text style={[s.severity, { color: C.success }]}>복구됨</Text>}
                  {acked && <Text style={[s.severity, { color: C.muted }]}>확인됨</Text>}
                </View>
                <Text style={s.alarmName}>{alarm.alarm_name || alarm.alarmName}</Text>
                <Text style={s.alarmDetail}>
                  {alarm.tag_name || alarm.tagName} = {Number(alarm.value || 0).toFixed(2)} {alarm.unit || ''}
                </Text>
                {alarm.message ? <Text style={s.message}>{alarm.message}</Text> : null}
                <Text style={s.time}>
                  발생: {new Date(alarm.triggered_at || alarm.triggeredAt).toLocaleString('ko-KR')}
                </Text>
                {alarm.cleared_at && (
                  <Text style={s.time}>복구: {new Date(alarm.cleared_at).toLocaleString('ko-KR')}</Text>
                )}
              </View>
              {isActive && !acked && (
                <TouchableOpacity style={s.ackBtn} onPress={() => confirmAck(alarm)}>
                  <Text style={s.ackBtnText}>확인</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 10 },
  title: { color: C.text, fontSize: 20, fontWeight: 'bold' },
  badge: { backgroundColor: C.danger, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  tabs: { flexDirection: 'row', marginHorizontal: 12, marginBottom: 12, backgroundColor: '#1A1A35', borderRadius: 10, padding: 4 },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  tabActive: { backgroundColor: C.primary },
  tabText: { color: C.muted, fontSize: 13, fontWeight: '600' },
  tabTextActive: { color: '#000' },
  empty: { color: C.muted, textAlign: 'center', marginTop: 40 },
  card: { backgroundColor: C.card, marginHorizontal: 12, marginBottom: 8, padding: 14, borderRadius: 12, borderLeftWidth: 4, flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  severity: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  alarmName: { color: C.text, fontSize: 15, fontWeight: '600' },
  alarmDetail: { color: C.muted, fontSize: 13, marginTop: 2 },
  message: { color: C.warning, fontSize: 12, marginTop: 4, fontStyle: 'italic' },
  time: { color: C.muted, fontSize: 11, marginTop: 4 },
  ackBtn: { backgroundColor: C.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  ackBtnText: { color: '#000', fontWeight: '700', fontSize: 13 },
});
