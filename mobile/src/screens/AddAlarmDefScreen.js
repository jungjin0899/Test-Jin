import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getTags, createTagAlarm } from '../services/api';

const C = {
  bg: '#0A0A1A', card: '#1A1A35', primary: '#00D4FF',
  warning: '#FFB800', danger: '#FF4444',
  text: '#E8E8FF', muted: '#666699', border: '#1E1E3A',
};

const CONDITIONS = ['>', '>=', '<', '<=', '=', '!='];
const SEVERITIES = [
  { value: 'INFO', color: C.primary },
  { value: 'WARNING', color: C.warning },
  { value: 'CRITICAL', color: C.danger },
];

export default function AddAlarmDefScreen({ navigation, route }) {
  const { tagId, onDone } = route.params || {};
  const [tags, setTags] = useState([]);
  const [selectedTagId, setSelectedTagId] = useState(tagId || null);
  const [name, setName] = useState('');
  const [condition, setCondition] = useState('>');
  const [threshold, setThreshold] = useState('');
  const [severity, setSeverity] = useState('WARNING');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!tagId) {
      getTags().then(setTags).catch(() => {});
    }
  }, []);

  async function save() {
    if (!selectedTagId || !name.trim() || threshold === '') {
      Alert.alert('입력 오류', '태그, 알람명, 임계값을 입력하세요.');
      return;
    }
    setSaving(true);
    try {
      await createTagAlarm(selectedTagId, {
        name: name.trim(),
        condition,
        threshold: parseFloat(threshold),
        severity,
        message: message.trim() || null,
      });
      onDone?.();
      navigation.goBack();
    } catch (e) {
      Alert.alert('오류', e.message);
    }
    setSaving(false);
  }

  return (
    <SafeAreaView style={s.container}>
      <ScrollView contentContainerStyle={s.content}>
        {!tagId && (
          <>
            <Label>태그 선택</Label>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {tags.map((t) => (
                <TouchableOpacity
                  key={t.id}
                  style={[s.chip, selectedTagId === t.id && s.chipActive]}
                  onPress={() => setSelectedTagId(t.id)}
                >
                  <Text style={[s.chipText, selectedTagId === t.id && { color: '#000' }]}>{t.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        <Label>알람 이름</Label>
        <TextInput style={s.input} value={name} onChangeText={setName} placeholder="예: 온도 상한 초과" placeholderTextColor={C.muted} />

        <Label>조건</Label>
        <View style={s.row}>
          {CONDITIONS.map((c) => (
            <TouchableOpacity
              key={c}
              style={[s.chip, condition === c && s.chipActive]}
              onPress={() => setCondition(c)}
            >
              <Text style={[s.chipText, condition === c && { color: '#000' }]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Label>임계값</Label>
        <TextInput
          style={s.input} value={threshold} onChangeText={setThreshold}
          keyboardType="decimal-pad" placeholder="예: 85.0" placeholderTextColor={C.muted}
        />

        <Label>심각도</Label>
        <View style={s.row}>
          {SEVERITIES.map((sv) => (
            <TouchableOpacity
              key={sv.value}
              style={[s.chip, severity === sv.value && { ...s.chipActive, backgroundColor: sv.color, borderColor: sv.color }]}
              onPress={() => setSeverity(sv.value)}
            >
              <Text style={[s.chipText, severity === sv.value && { color: '#000' }]}>{sv.value}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Label>메시지 (선택)</Label>
        <TextInput style={s.input} value={message} onChangeText={setMessage} placeholder="알람 발생 시 표시할 메시지" placeholderTextColor={C.muted} />

        <TouchableOpacity style={[s.saveBtn, saving && { opacity: 0.6 }]} onPress={save} disabled={saving}>
          <Text style={s.saveBtnText}>{saving ? '저장 중...' : '알람 설정 추가'}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

function Label({ children }) {
  return <Text style={{ color: C.muted, fontSize: 12, fontWeight: '600', marginTop: 16, marginBottom: 6, letterSpacing: 1 }}>{children}</Text>;
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16 },
  input: { backgroundColor: C.card, color: C.text, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, borderWidth: 1, borderColor: C.border },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { backgroundColor: C.card, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: C.border },
  chipActive: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { color: C.text, fontSize: 13, fontWeight: '600' },
  saveBtn: { backgroundColor: C.primary, paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 32 },
  saveBtnText: { color: '#000', fontWeight: '700', fontSize: 16 },
});
