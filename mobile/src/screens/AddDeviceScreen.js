import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createDevice } from '../services/api';

const C = {
  bg: '#0A0A1A', card: '#1A1A35', primary: '#00D4FF',
  text: '#E8E8FF', muted: '#666699', border: '#1E1E3A', danger: '#FF4444',
};

const TYPES = [
  { value: 'mitsubishi_q', label: 'Mitsubishi Q 시리즈', port: 5007 },
  { value: 'mitsubishi_fx5', label: 'Mitsubishi FX5 시리즈', port: 5007 },
  { value: 'ls_xgt', label: 'LS산전 XGT 시리즈', port: 2004 },
];

export default function AddDeviceScreen({ navigation, route }) {
  const { onDone } = route.params || {};
  const [name, setName] = useState('');
  const [type, setType] = useState(TYPES[0].value);
  const [host, setHost] = useState('');
  const [port, setPort] = useState(String(TYPES[0].port));
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!name.trim() || !host.trim()) {
      Alert.alert('입력 오류', '이름과 IP 주소를 입력하세요.');
      return;
    }
    setSaving(true);
    try {
      await createDevice({ name: name.trim(), type, host: host.trim(), port: parseInt(port) });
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
        <Label>장치 이름</Label>
        <TextInput style={s.input} value={name} onChangeText={setName} placeholder="예: 라인1 PLC" placeholderTextColor={C.muted} />

        <Label>장치 유형</Label>
        {TYPES.map((t) => (
          <TouchableOpacity
            key={t.value}
            style={[s.typeBtn, type === t.value && s.typeBtnActive]}
            onPress={() => { setType(t.value); setPort(String(t.port)); }}
          >
            <View style={[s.radio, type === t.value && s.radioActive]} />
            <View>
              <Text style={[s.typeBtnText, type === t.value && { color: C.primary }]}>{t.label}</Text>
              <Text style={s.typePort}>기본 포트: {t.port}</Text>
            </View>
          </TouchableOpacity>
        ))}

        <Label>IP 주소</Label>
        <TextInput
          style={s.input} value={host} onChangeText={setHost}
          placeholder="예: 192.168.1.10" placeholderTextColor={C.muted}
          keyboardType="decimal-pad"
        />

        <Label>포트</Label>
        <TextInput
          style={s.input} value={port} onChangeText={setPort}
          keyboardType="number-pad" placeholderTextColor={C.muted}
        />

        <TouchableOpacity style={[s.saveBtn, saving && { opacity: 0.6 }]} onPress={save} disabled={saving}>
          <Text style={s.saveBtnText}>{saving ? '저장 중...' : '장치 추가'}</Text>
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
  typeBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, padding: 14, borderRadius: 10, marginBottom: 8, gap: 12, borderWidth: 1, borderColor: C.border },
  typeBtnActive: { borderColor: C.primary },
  typeBtnText: { color: C.text, fontSize: 14, fontWeight: '600' },
  typePort: { color: C.muted, fontSize: 11, marginTop: 2 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: C.muted },
  radioActive: { borderColor: C.primary, backgroundColor: C.primary },
  saveBtn: { backgroundColor: C.primary, paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 32 },
  saveBtnText: { color: '#000', fontWeight: '700', fontSize: 16 },
});
