import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createTag } from '../services/api';

const C = {
  bg: '#0A0A1A', card: '#1A1A35', primary: '#00D4FF',
  text: '#E8E8FF', muted: '#666699', border: '#1E1E3A',
};

export default function AddTagScreen({ navigation, route }) {
  const { deviceId, onDone } = route.params || {};
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [dataType, setDataType] = useState('WORD');
  const [scale, setScale] = useState('1');
  const [offset, setOffset] = useState('0');
  const [unit, setUnit] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!name.trim() || !address.trim()) {
      Alert.alert('입력 오류', '태그 이름과 주소를 입력하세요.');
      return;
    }
    setSaving(true);
    try {
      await createTag({
        device_id: deviceId,
        name: name.trim(),
        address: address.trim(),
        data_type: dataType,
        scale: parseFloat(scale) || 1,
        offset: parseFloat(offset) || 0,
        unit: unit.trim() || null,
        description: description.trim() || null,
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
        <Label>태그 이름</Label>
        <TextInput style={s.input} value={name} onChangeText={setName} placeholder="예: 온도 센서1" placeholderTextColor={C.muted} />

        <Label>주소</Label>
        <TextInput
          style={s.input} value={address} onChangeText={setAddress}
          placeholder="예: D100, M200, %MW100"
          placeholderTextColor={C.muted} autoCapitalize="characters"
        />
        <Text style={s.hint}>
          Mitsubishi: D100, M0, X0, Y0{'\n'}LS산전: %MW100, %MX0, D100
        </Text>

        <Label>데이터 타입</Label>
        <View style={s.row}>
          {['WORD', 'DWORD', 'BIT', 'FLOAT'].map((t) => (
            <TouchableOpacity
              key={t}
              style={[s.typeChip, dataType === t && s.typeChipActive]}
              onPress={() => setDataType(t)}
            >
              <Text style={[s.typeChipText, dataType === t && { color: '#000' }]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Label>스케일 (×)</Label>
            <TextInput style={s.input} value={scale} onChangeText={setScale} keyboardType="decimal-pad" />
          </View>
          <View style={{ width: 12 }} />
          <View style={{ flex: 1 }}>
            <Label>오프셋 (+)</Label>
            <TextInput style={s.input} value={offset} onChangeText={setOffset} keyboardType="decimal-pad" />
          </View>
        </View>

        <Label>단위</Label>
        <TextInput style={s.input} value={unit} onChangeText={setUnit} placeholder="예: °C, RPM, kPa" placeholderTextColor={C.muted} />

        <Label>설명 (선택)</Label>
        <TextInput style={s.input} value={description} onChangeText={setDescription} placeholder="태그 설명" placeholderTextColor={C.muted} />

        <TouchableOpacity style={[s.saveBtn, saving && { opacity: 0.6 }]} onPress={save} disabled={saving}>
          <Text style={s.saveBtnText}>{saving ? '저장 중...' : '태그 추가'}</Text>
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
  hint: { color: C.muted, fontSize: 11, marginTop: 4, lineHeight: 16 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 0 },
  typeChip: { backgroundColor: C.card, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: C.border },
  typeChipActive: { backgroundColor: C.primary, borderColor: C.primary },
  typeChipText: { color: C.text, fontSize: 13, fontWeight: '600' },
  saveBtn: { backgroundColor: C.primary, paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 32 },
  saveBtnText: { color: '#000', fontWeight: '700', fontSize: 16 },
});
