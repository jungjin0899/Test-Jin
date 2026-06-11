const net = require('net');

// SLMP 3E binary frame protocol for Mitsubishi Q/FX5 series
const DEVICE_CODES = {
  X: 0x9C, // Input
  Y: 0x9E, // Output
  M: 0x90, // Internal relay
  D: 0xA8, // Data register
  W: 0xB4, // Link register
  R: 0xAF, // File register
  L: 0x92, // Latch relay
  B: 0xA0, // Link relay
};

const SUBHEADER = 0x0050;
const RESPONSE_SUBHEADER = 0x00D0;
const CMD_BATCH_READ_WORD = 0x0401;
const SUBCMD_WORD = 0x0000;

function parseAddress(address) {
  // e.g. "D100", "M200", "X0"
  const match = address.trim().toUpperCase().match(/^([A-Z]+)(\d+)$/);
  if (!match) throw new Error(`Invalid address: ${address}`);
  const deviceType = match[1];
  const deviceNum = parseInt(match[2], 10);
  const deviceCode = DEVICE_CODES[deviceType];
  if (deviceCode === undefined) throw new Error(`Unknown device type: ${deviceType}`);
  const isBit = ['X', 'Y', 'M', 'L', 'B'].includes(deviceType);
  return { deviceType, deviceNum, deviceCode, isBit };
}

function buildBatchReadRequest(address, count = 1) {
  const { deviceNum, deviceCode } = parseAddress(address);

  // Data portion: timer(2) + cmd(2) + subcmd(2) + devNum(3) + devCode(1) + count(2) = 12
  const dataLength = 12;
  const buf = Buffer.alloc(21);

  buf.writeUInt16LE(SUBHEADER, 0);     // 50 00
  buf.writeUInt8(0x00, 2);              // Network
  buf.writeUInt8(0xFF, 3);              // PC
  buf.writeUInt16LE(0x03FF, 4);        // I/O number
  buf.writeUInt8(0x00, 6);              // Station
  buf.writeUInt16LE(dataLength, 7);    // Data length
  buf.writeUInt16LE(0x0010, 9);        // CPU timer (4s)
  buf.writeUInt16LE(CMD_BATCH_READ_WORD, 11);
  buf.writeUInt16LE(SUBCMD_WORD, 13);
  buf.writeUInt8(deviceNum & 0xFF, 15);
  buf.writeUInt8((deviceNum >> 8) & 0xFF, 16);
  buf.writeUInt8((deviceNum >> 16) & 0xFF, 17);
  buf.writeUInt8(deviceCode, 18);
  buf.writeUInt16LE(count, 19);

  return buf;
}

function parseBatchReadResponse(data) {
  if (data.length < 11) throw new Error('Response too short');

  const subHeader = data.readUInt16LE(0);
  if (subHeader !== RESPONSE_SUBHEADER) throw new Error(`Unexpected subheader: 0x${subHeader.toString(16)}`);

  const endCode = data.readUInt16LE(9);
  if (endCode !== 0x0000) throw new Error(`PLC error code: 0x${endCode.toString(16)}`);

  const values = [];
  for (let i = 11; i + 1 < data.length; i += 2) {
    values.push(data.readUInt16LE(i));
  }
  return values;
}

class MitsubishiSLMP {
  constructor(host, port = 5007, timeoutMs = 3000) {
    this.host = host;
    this.port = port;
    this.timeoutMs = timeoutMs;
    this.connected = false;
    this.socket = null;
    this._pendingResolve = null;
    this._pendingReject = null;
    this._buffer = Buffer.alloc(0);
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.socket = new net.Socket();
      this.socket.setTimeout(this.timeoutMs);

      this.socket.connect(this.port, this.host, () => {
        this.connected = true;
        resolve();
      });

      this.socket.on('data', (chunk) => {
        this._buffer = Buffer.concat([this._buffer, chunk]);
        if (this._pendingResolve) {
          const resolve = this._pendingResolve;
          this._pendingResolve = null;
          this._pendingReject = null;
          const buf = this._buffer;
          this._buffer = Buffer.alloc(0);
          try {
            resolve(parseBatchReadResponse(buf));
          } catch (e) {
            resolve(null);
          }
        }
      });

      this.socket.on('error', (err) => {
        this.connected = false;
        if (this._pendingReject) {
          const reject = this._pendingReject;
          this._pendingResolve = null;
          this._pendingReject = null;
          reject(err);
        }
        reject(err);
      });

      this.socket.on('timeout', () => {
        this.socket.destroy();
        this.connected = false;
        const rej = this._pendingReject;
        this._pendingResolve = null;
        this._pendingReject = null;
        if (rej) rej(new Error('Timeout'));
      });

      this.socket.on('close', () => {
        this.connected = false;
      });
    });
  }

  readWord(address, count = 1) {
    return new Promise((resolve, reject) => {
      if (!this.connected) return reject(new Error('Not connected'));

      this._pendingResolve = resolve;
      this._pendingReject = reject;
      this._buffer = Buffer.alloc(0);

      const request = buildBatchReadRequest(address, count);
      this.socket.write(request);

      setTimeout(() => {
        if (this._pendingReject) {
          this._pendingResolve = null;
          this._pendingReject = null;
          reject(new Error('Read timeout'));
        }
      }, this.timeoutMs);
    });
  }

  // Read a single tag value (returns scaled float)
  async readTag(address, scale = 1.0, offset = 0.0) {
    const values = await this.readWord(address, 1);
    if (!values || values.length === 0) return null;
    const raw = values[0];
    return { raw, value: raw * scale + offset };
  }

  disconnect() {
    if (this.socket) {
      this.socket.destroy();
      this.socket = null;
    }
    this.connected = false;
  }
}

module.exports = MitsubishiSLMP;
