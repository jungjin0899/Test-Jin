const MitsubishiSLMP = require('./drivers/MitsubishiSLMP');
const LSElectricXGT = require('./drivers/LSElectricXGT');

class PLCManager {
  constructor() {
    // deviceId -> driver instance
    this._drivers = new Map();
    // deviceId -> { connected, lastError, lastConnectAttempt }
    this._status = new Map();
  }

  _createDriver(device) {
    switch (device.type) {
      case 'mitsubishi_q':
      case 'mitsubishi_fx5':
        return new MitsubishiSLMP(device.host, device.port || 5007);
      case 'ls_xgt':
        return new LSElectricXGT(device.host, device.port || 2004);
      default:
        throw new Error(`Unknown device type: ${device.type}`);
    }
  }

  async ensureConnected(device) {
    const id = device.id;
    let driver = this._drivers.get(id);

    if (!driver || !driver.connected) {
      if (driver) {
        try { driver.disconnect(); } catch (_) {}
      }
      driver = this._createDriver(device);
      this._drivers.set(id, driver);

      try {
        await driver.connect();
        this._status.set(id, { connected: true, lastError: null });
      } catch (err) {
        this._status.set(id, { connected: false, lastError: err.message });
        throw err;
      }
    }
    return driver;
  }

  async readTag(device, tag) {
    try {
      const driver = await this.ensureConnected(device);
      const result = await driver.readTag(tag.address, tag.scale, tag.offset);
      if (result !== null) {
        this._status.set(device.id, { connected: true, lastError: null });
      }
      return result;
    } catch (err) {
      this._status.set(device.id, { connected: false, lastError: err.message });
      throw err;
    }
  }

  getStatus(deviceId) {
    return this._status.get(deviceId) || { connected: false, lastError: 'Not initialized' };
  }

  disconnectDevice(deviceId) {
    const driver = this._drivers.get(deviceId);
    if (driver) {
      driver.disconnect();
      this._drivers.delete(deviceId);
    }
    this._status.delete(deviceId);
  }

  disconnectAll() {
    for (const [id, driver] of this._drivers) {
      try { driver.disconnect(); } catch (_) {}
    }
    this._drivers.clear();
    this._status.clear();
  }
}

module.exports = new PLCManager();
