import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, StyleSheet, TouchableOpacity, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import useStore from '../store/useStore';
import { getDevices, deleteDevice, getTags, deleteTag } from '../services/api';

const C = {
  bg: '#0A0A1A', surface: '#141428', card: '#1A1A35',
  primary: '#00D4FF', success: '#00FF88', warning: '#FFB800',
  danger: '#FF4444', text: '#E8E8FF', muted: '#666699', border: '#1E1E3A',
};

const TYPE_LABELS = {
  mitsubishi_q: 'Mitsubishi Q',
  mitsubishi_fx5: 'Mitsubishi FX5',
  ls_xgt: 'LS산전 XGT',
};

export default function DevicesScreen({ navigation }) {
  const { devices, setDevices } = useStore();
  const [expandedDevice, setExpandedDevice] = useState(null);
  const [deviceTags, setDeviceTags] = useState({});
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const devs = await getDevices();
      setDevices(devs);
    } catch (e) {
      Alert.alert('오류', e.message);
    }
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function toggleExpand(deviceId) {
    if (expandedDevice === deviceId) {
      setExpandedDevice(null);
      return;
    }
    setExpandedDevice(deviceId);
    if (!deviceTags[deviceId]) {
      const tags = await getTags(deviceId).catch(() => []);
      setDeviceTags((prev) => ({ ...prev, [deviceId]: tags }));
    }
  }

  function confirmDelete(device) {
    Alert.alert('삭제', `"${device.name}"을 삭제하시겠습니까?`, [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제', style: 'destructive',
        onPress: async () => {
          await deleteDevice(device.id);
          load();
        },
      },
    ]);
  }

  function confirmDeleteTag(tag, deviceId) {
    Alert.alert('태그 삭제', `"${tag.name}"을 삭제하시겠습니까?`, [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제', style: 'destructive',
        onPress: async () => {
          await deleteTag(tag.id);
          const tags = await getTags(deviceId).catch(() => []);
          setDeviceTags((prev) => ({ ...prev, [deviceId]: tags }));
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>장치 관리</Text>
        <TouchableOpacity style={s.addBtn} onPress={() => navigation.navigate('AddDevice', { onDone: load })}>
          <Text style={s.addBtnText}>+ 추가</Text>
        </TouchableOpacity>
      </View>

      {loading && <ActivityIndicator color={C.primary} style={{ marginTop: 20 }} />}

      <FlatList
        data={devices}
        keyExtractor={(d) => String(d.id)}
        ListEmptyComponent={<Text style={s.empty}>장치를 추가하세요</Text>}
        renderItem={({ item: device }) => {
          const connected = device.status?.connected;
          const expanded = expandedDevice === device.id;
          const tags = deviceTags[device.id] || [];
          return (
            <View style={s.deviceCard}>
              <TouchableOpacity onPress={() => toggleExpand(device.id)} activeOpacity={0.7}>
                <View style={s.deviceRow}>
                  <View style={[s.statusDot, { backgroundColor: connected ? C.success : C.danger }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.deviceName}>{device.name}</Text>
                    <Text style={s.deviceSub}>{TYPE_LABELS[device.type]} · {device.host}:{device.port}</Text>
                  </View>
                  <TouchableOpacity onPress={() => confirmDelete(device)} hitSlop={8}>
                    <Text style={{ color: C.danger, fontSize: 16 }}>🗑</Text>
                  </TouchableOpacity>
                  <Text style={{ color: C.muted, marginLeft: 8 }}>{expanded ? '▲' : '▼'}</Text>
                </View>
              </TouchableOpacity>

              {expanded && (
                <View style={s.tagSection}>
                  <View style={s.tagHeader}>
                    <Text style={s.tagHeaderText}>태그 목록 ({tags.length})</Text>
                    <TouchableOpacity
                      onPress={() => navigation.navigate('AddTag', {
                        deviceId: device.id,
                        onDone: async () => {
                          const t = await getTags(device.id).catch(() => []);
                          setDeviceTags((prev) => ({ ...prev, [device.id]: t }));
                        },
                      })}
                    >
                      <Text style={{ color: C.primary, fontSize: 13 }}>+ 태그 추가</Text>
                    </TouchableOpacity>
                  </View>
                  {tags.length === 0 ? (
                    <Text style={s.emptyTag}>태그 없음</Text>
                  ) : (
                    tags.map((tag) => (
                      <View key={tag.id} style={s.tagRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={s.tagName}>{tag.name}</Text>
                          <Text style={s.tagAddress}>{tag.address} · {tag.data_type} · ×{tag.scale} +{tag.offset} {tag.unit}</Text>
                        </View>
                        <TouchableOpacity onPress={() => confirmDeleteTag(tag, device.id)} hitSlop={8}>
                          <Text style={{ color: C.danger }}>✕</Text>
                        </TouchableOpacity>
                      </View>
                    ))
                  )}
                </View>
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
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
  title: { color: C.text, fontSize: 20, fontWeight: 'bold' },
  addBtn: { backgroundColor: C.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  addBtnText: { color: '#000', fontWeight: '700', fontSize: 14 },
  empty: { color: C.muted, textAlign: 'center', marginTop: 40 },
  deviceCard: { backgroundColor: C.card, marginHorizontal: 12, marginBottom: 10, borderRadius: 14, overflow: 'hidden' },
  deviceRow: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 10 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  deviceName: { color: C.text, fontSize: 15, fontWeight: '600' },
  deviceSub: { color: C.muted, fontSize: 12, marginTop: 2 },
  tagSection: { borderTopWidth: 1, borderTopColor: C.border, padding: 12 },
  tagHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  tagHeaderText: { color: C.muted, fontSize: 12, fontWeight: '600' },
  emptyTag: { color: C.muted, fontSize: 12, textAlign: 'center', padding: 8 },
  tagRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 8 },
  tagName: { color: C.text, fontSize: 13, fontWeight: '500' },
  tagAddress: { color: C.muted, fontSize: 11, marginTop: 1 },
});
