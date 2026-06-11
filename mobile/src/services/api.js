import { API_URL } from '../config';

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  if (res.status === 204) return null;
  return res.json();
}

// Devices
export const getDevices = () => request('/devices');
export const createDevice = (data) => request('/devices', { method: 'POST', body: data });
export const updateDevice = (id, data) => request(`/devices/${id}`, { method: 'PUT', body: data });
export const deleteDevice = (id) => request(`/devices/${id}`, { method: 'DELETE' });

// Tags
export const getTags = (deviceId) => request(`/tags${deviceId ? `?device_id=${deviceId}` : ''}`);
export const createTag = (data) => request('/tags', { method: 'POST', body: data });
export const updateTag = (id, data) => request(`/tags/${id}`, { method: 'PUT', body: data });
export const deleteTag = (id) => request(`/tags/${id}`, { method: 'DELETE' });

// Alarm definitions
export const getTagAlarms = (tagId) => request(`/tags/${tagId}/alarms`);
export const createTagAlarm = (tagId, data) => request(`/tags/${tagId}/alarms`, { method: 'POST', body: data });
export const getAlarmDefinitions = () => request('/alarms/definitions');
export const updateAlarmDef = (id, data) => request(`/alarms/definitions/${id}`, { method: 'PUT', body: data });
export const deleteAlarmDef = (id) => request(`/alarms/definitions/${id}`, { method: 'DELETE' });

// Alarm events
export const getAlarmEvents = (active) =>
  request(`/alarms/events${active !== undefined ? `?active=${active}` : ''}`);
export const acknowledgeAlarm = (id, ackBy) =>
  request(`/alarms/events/${id}/acknowledge`, { method: 'POST', body: { ack_by: ackBy } });

// History
export const getHistory = (tagId, from, to, limit = 200) => {
  const params = new URLSearchParams({ tag_id: tagId, limit });
  if (from) params.set('from', from);
  if (to)   params.set('to', to);
  return request(`/history?${params.toString()}`);
};
export const getHistorySummary = (deviceId) =>
  request(`/history/summary${deviceId ? `?device_id=${deviceId}` : ''}`);
