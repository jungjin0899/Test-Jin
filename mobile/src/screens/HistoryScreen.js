import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LineChart } from 'react-native-chart-kit';
import { getHistory, getTags } from '../services/api';
import useStore from '../store/useStore';

const C = {
  bg: '#0A0A1A', card: '#1A1A35', primary: '#00D4FF',
  success: '#00FF88', text: '#E8E8FF', muted: '#666699', border: '#1E1E3A',
};

const RANGES = [
  { label: '10분', minutes: 10 },
  { label: '1시간', minutes: 60 },
  { label: '6시간', minutes: 360 },
  { label: '24시간', minutes: 1440 },
];

const W = Dimensions.get('window').width;

export default function HistoryScreen({ route }) {
  const preselectedTag = route?.params?.tag;
  const { devices } = useStore();
  const [tags, setTags] = useState([]);
  const [selectedTag, setSelectedTag] = useState(preselectedTag || null);
  const [rangeIdx, setRangeIdx] = useState(0);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      const t = await getTags().catch(() => []);
      setTags(t);
      if (!selectedTag && t.length > 0) setSelectedTag(t[0]);
    })();
  }, []);

  useEffect(() => {
    if (!selectedTag) return;
    loadHistory();
  }, [selectedTag, rangeIdx]);

  async function loadHistory() {
    setLoading(true);
    const range = RANGES[rangeIdx];
    const to = new Date();
    const from = new Date(to.getTime() - range.minutes * 60 * 1000);
    try {
      const data = await getHistory(
        selectedTag.id,
        from.toISOString().replace('T', ' ').slice(0, 19),
        to.toISOString().replace('T', ' ').slice(0, 19),
        200
      );
      setHistory(data);
    } catch (e) {
      console.warn(e.message);
    }
    setLoading(false);
  }

  const chartData = history.filter((h) => h.value !== null && h.value !== undefined);
  const labels = chartData
    .filter((_, i) => i % Math.max(1, Math.floor(chartData.length / 5)) === 0)
    .map((h) => {
      const d = new Date(h.timestamp);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    });

  const values = chartData.map((h) => Number(h.value));
  const minVal = values.length > 0 ? Math.min(...values) : 0;
  const maxVal = values.length > 0 ? Math.max(...values) : 100;
  const avg = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  const last = values.length > 0 ? values[values.length - 1] : null;

  return (
    <SafeAreaView style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>이력 조회</Text>
      </View>

      <ScrollView>
        {/* Tag selector */}
        <Text style={s.sectionLabel}>태그 선택</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.tagScroll}>
          {tags.map((tag) => {
            const device = devices.find((d) => d.id === tag.device_id);
            const active = selectedTag?.id === tag.id;
            return (
              <TouchableOpacity
                key={tag.id}
                style={[s.tagChip, active && s.tagChipActive]}
                onPress={() => setSelectedTag(tag)}
              >
                <Text style={[s.tagChipText, active && s.tagChipTextActive]}>{tag.name}</Text>
                <Text style={[s.tagChipSub, active && { color: '#0006' }]}>{device?.name}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Range selector */}
        <View style={s.rangeRow}>
          {RANGES.map((r, i) => (
            <TouchableOpacity
              key={r.label}
              style={[s.rangeBtn, rangeIdx === i && s.rangeBtnActive]}
              onPress={() => setRangeIdx(i)}
            >
              <Text style={[s.rangeBtnText, rangeIdx === i && s.rangeBtnTextActive]}>{r.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Stats */}
        {selectedTag && (
          <View style={s.statsRow}>
            <StatBox label="최신" value={last !== null ? last.toFixed(2) : '--'} unit={selectedTag.unit} color={C.primary} />
            <StatBox label="평균" value={avg.toFixed(2)} unit={selectedTag.unit} color={C.success} />
            <StatBox label="최소" value={minVal.toFixed(2)} unit={selectedTag.unit} color='#8888FF' />
            <StatBox label="최대" value={maxVal.toFixed(2)} unit={selectedTag.unit} color='#FF8888' />
          </View>
        )}

        {/* Chart */}
        {loading ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
        ) : chartData.length < 2 ? (
          <Text style={s.empty}>데이터 부족 ({chartData.length}개)</Text>
        ) : (
          <View style={s.chartBox}>
            <LineChart
              data={{
                labels: labels.length > 0 ? labels : [''],
                datasets: [{ data: values, strokeWidth: 2 }],
              }}
              width={W - 24}
              height={220}
              chartConfig={{
                backgroundColor: C.card,
                backgroundGradientFrom: C.card,
                backgroundGradientTo: '#0A0A2A',
                decimalPlaces: 1,
                color: (opacity = 1) => `rgba(0, 212, 255, ${opacity})`,
                labelColor: () => C.muted,
                propsForDots: { r: '2', strokeWidth: '1', stroke: C.primary },
              }}
              bezier
              style={{ borderRadius: 12 }}
              withInnerLines={false}
            />
          </View>
        )}

        {/* Table */}
        {history.length > 0 && (
          <>
            <Text style={s.sectionLabel}>원시 데이터 (최근 {history.length}개)</Text>
            <View style={s.table}>
              <View style={s.tableHeader}>
                <Text style={[s.tableCell, s.tableHead, { flex: 2 }]}>시각</Text>
                <Text style={[s.tableCell, s.tableHead]}>값</Text>
                <Text style={[s.tableCell, s.tableHead]}>원시값</Text>
              </View>
              {history.slice(-20).reverse().map((row) => (
                <View key={row.id} style={s.tableRow}>
                  <Text style={[s.tableCell, { flex: 2, fontSize: 11 }]}>
                    {new Date(row.timestamp).toLocaleString('ko-KR')}
                  </Text>
                  <Text style={s.tableCell}>
                    {row.value !== null ? Number(row.value).toFixed(2) : '--'}
                  </Text>
                  <Text style={s.tableCell}>{row.raw_value ?? '--'}</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function StatBox({ label, value, unit, color }) {
  return (
    <View style={s.statBox}>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={[s.statValue, { color }]}>{value}</Text>
      {unit ? <Text style={s.statUnit}>{unit}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: { padding: 16 },
  title: { color: C.text, fontSize: 20, fontWeight: 'bold' },
  sectionLabel: { color: C.muted, fontSize: 12, fontWeight: '600', marginHorizontal: 16, marginTop: 12, marginBottom: 8, letterSpacing: 1 },
  tagScroll: { paddingHorizontal: 12, marginBottom: 8 },
  tagChip: { backgroundColor: C.card, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, marginRight: 8, borderWidth: 1, borderColor: C.border, minWidth: 80 },
  tagChipActive: { backgroundColor: C.primary, borderColor: C.primary },
  tagChipText: { color: C.text, fontSize: 13, fontWeight: '600' },
  tagChipTextActive: { color: '#000' },
  tagChipSub: { color: C.muted, fontSize: 10, marginTop: 1 },
  rangeRow: { flexDirection: 'row', marginHorizontal: 12, marginBottom: 12, gap: 8 },
  rangeBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, backgroundColor: C.card, alignItems: 'center', borderWidth: 1, borderColor: C.border },
  rangeBtnActive: { backgroundColor: C.primary, borderColor: C.primary },
  rangeBtnText: { color: C.muted, fontSize: 13 },
  rangeBtnTextActive: { color: '#000', fontWeight: '700' },
  statsRow: { flexDirection: 'row', marginHorizontal: 12, marginBottom: 12, gap: 8 },
  statBox: { flex: 1, backgroundColor: C.card, borderRadius: 10, padding: 10, alignItems: 'center' },
  statLabel: { color: C.muted, fontSize: 10, marginBottom: 4 },
  statValue: { fontSize: 16, fontWeight: 'bold' },
  statUnit: { color: C.muted, fontSize: 10, marginTop: 2 },
  chartBox: { marginHorizontal: 12, marginBottom: 16 },
  empty: { color: C.muted, textAlign: 'center', marginTop: 40, marginBottom: 20 },
  table: { marginHorizontal: 12, backgroundColor: C.card, borderRadius: 10, overflow: 'hidden', marginBottom: 20 },
  tableHeader: { flexDirection: 'row', backgroundColor: '#1E1E3A', paddingVertical: 8, paddingHorizontal: 10 },
  tableRow: { flexDirection: 'row', paddingVertical: 6, paddingHorizontal: 10, borderTopWidth: 1, borderTopColor: C.border },
  tableCell: { flex: 1, color: C.text, fontSize: 12 },
  tableHead: { color: C.muted, fontWeight: '600' },
});
