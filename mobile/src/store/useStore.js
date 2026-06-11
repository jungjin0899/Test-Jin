import { create } from 'zustand';

const useStore = create((set, get) => ({
  // Devices
  devices: [],
  setDevices: (devices) => set({ devices }),
  updateDeviceStatus: (deviceId, status) =>
    set((s) => ({
      devices: s.devices.map((d) =>
        d.id === deviceId ? { ...d, status } : d
      ),
    })),

  // Tags: { [tagId]: { tagId, deviceId, name, address, value, rawValue, unit, quality, timestamp } }
  tagValues: {},
  setTagValue: (update) =>
    set((s) => ({
      tagValues: { ...s.tagValues, [update.tagId]: update },
    })),
  setTagValues: (updates) =>
    set((s) => {
      const next = { ...s.tagValues };
      for (const u of updates) next[u.tag_id] = u;
      return { tagValues: next };
    }),

  // Alarms
  activeAlarms: [],
  setActiveAlarms: (alarms) => set({ activeAlarms: alarms }),
  addAlarm: (alarm) =>
    set((s) => ({ activeAlarms: [alarm, ...s.activeAlarms] })),
  clearAlarm: (eventId) =>
    set((s) => ({
      activeAlarms: s.activeAlarms.filter((a) => a.id !== eventId),
    })),
  acknowledgeAlarm: (eventId) =>
    set((s) => ({
      activeAlarms: s.activeAlarms.map((a) =>
        a.id === eventId ? { ...a, acknowledged: true } : a
      ),
    })),

  // Connection status
  socketConnected: false,
  setSocketConnected: (v) => set({ socketConnected: v }),
}));

export default useStore;
