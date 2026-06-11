import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, StyleSheet, TouchableOpacity, TextInput, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import useStore from '../store/useStore';
import { getTags } from '../services/api';

const C = {
  bg: '#0A0A1A', surface: '#141428', card: '#1A1A35',
  primary: '#00D4FF', success: '#00FF88', warning: '#FFB800',
  danger: '#FF4444', text: '#E8E8FF', muted: '#666699', border: '#1E1E3A',
};

export default function TagMonitorScreen({ navigation }) {
  const { tagValues, devices } = useStore();
  const [allTags, setAllTags] = useState([]);
  const [filter, setFilter] = useState('');
  const [selectedDevice, setSelectedDevice] = useState(null);

  useEffect(() => {
    (async () => {
      const tags = await getTags().catch(() => []);
      setAllTags(tags);
    })();
  }, []);

  const filtered = allTags.filter((tag) => {
    const matchDevice = selectedDevice == null || tag.device_id === selectedDevice;
    const matchText = !filter ||
      tag.name.toLowerCase().includes(filter.toLowerCase()) ||
      tag.address.toLowerCase().includes(filter.toLowerCase());
    return matchDevice && matchText;
  });

  return (
    <SafeAreaView style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>태그 모니터</Text>
      </View>

      {/* Device filter chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll}>
        <TouchableOpacity
          style={[s.chip, selectedDevice == null && s.chipActive]}
          onPress={() => setSelectedDevice(null)}
        >
          <Text style={[s.chipText, selectedDevice == null && s.chipTextActive]}>전체</Text>
        </TouchableOpacity>
        {devices.map((d) => (
          <TouchableOpacity
            key={d.id}
            style={[s.chip, selectedDevice === d.id && s.chipActive]}
            onPress={() => setSelectedDevice(selectedDevice === d.id ? null : d.id)}
          >
            <Text style={[s.chipText, selectedDevice === d.id && s.chipTextActive]}>{d.name}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Search */}
      <View style={s.searchBox}>
        <Text style={s.searchIcon}>🔍</Text>
        <TextInput
          style={s.searchInput}
          placeholder="태그명 또는 주소 검색..."
          placeholderTextColor={C.muted}
          value={filter}
          onChangeText={setFilter}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(t) => String(t.id)}
        ListEmptyComponent={<Text style={s.empty}>태그가 없습니다</Text>}
        renderItem={({ item: tag }) => {
          const tv = tagValues[tag.id];
          const quality = tv?.quality === 1;
          const value = tv?.value;
          const device = devices.find((d) => d.id === tag.device_id);
          return (
            <TouchableOpacity
              style={s.card}
              onPress={() => navigation.navigate('History', { tag })}
              activeOpacity={0.8}
            >
              <View style={s.cardLeft}>
                <View style={[s.qualityDot, { backgroundColor: quality ? C.success : C.muted }]} />
                <View>
                  <Text style={s.tagName}>{tag.name}</Text>
                  <Text style={s.tagMeta}>
                    {device?.name || `장치#${tag.device_id}`} · {tag.address}
                  </Text>
                  {tag.description ? <Text style={s.tagDesc}>{tag.description}</Text> : null}
                </View>
              </View>
              <View style={s.valueBox}>
                <Text style={[s.value, { color: quality ? C.primary : C.muted }]}>
                  {quality && value !== null ? Number(value).toFixed(2) : '--'}
                </Text>
                {tag.unit ? <Text style={s.unit}>{tag.unit}</Text> : null}
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: { padding: 16 },
  title: { color: C.text, fontSize: 20, fontWeight: 'bold' },
  chipScroll: { paddingHorizontal: 12, marginBottom: 8 },
  chip: { backgroundColor: C.card, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, marginRight: 8, borderWidth: 1, borderColor: C.border },
  chipActive: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { color: C.muted, fontSize: 13 },
  chipTextActive: { color: '#000', fontWeight: '700' },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, marginHorizontal: 12, marginBottom: 12, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: C.border },
  searchIcon: { fontSize: 16, marginRight: 8 },
  searchInput: { flex: 1, color: C.text, paddingVertical: 10, fontSize: 14 },
  empty: { color: C.muted, textAlign: 'center', marginTop: 40 },
  card: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: C.card, marginHorizontal: 12, marginBottom: 8, padding: 14, borderRadius: 12 },
  cardLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  qualityDot: { width: 8, height: 8, borderRadius: 4 },
  tagName: { color: C.text, fontSize: 14, fontWeight: '600' },
  tagMeta: { color: C.muted, fontSize: 11, marginTop: 2 },
  tagDesc: { color: C.muted, fontSize: 11, marginTop: 1, fontStyle: 'italic' },
  valueBox: { alignItems: 'flex-end' },
  value: { fontSize: 20, fontWeight: 'bold' },
  unit: { color: C.muted, fontSize: 11, marginTop: 1 },
});
