const net = require('net');

// LS Electric XGT FEnet protocol (Ethernet)
// Supports XGK, XGI, XGB series

const COMPANY_ID = Buffer.from('LSIS-XGT', 'ascii');
const CMD_READ  = 0x0054;
const CMD_WRITE = 0x0058;

// Data type codes
const DATA_TYPE = {
  BIT:   0x0000,
  BYTE:  0x0000,
  WORD:  0x0001,
  DWORD: 0x0002,
};

let invokeId = 0;

function buildHeader(dataLength) {
  // 28-byte frame header
  const header = Buffer.alloc(28);
  COMPANY_ID.copy(header, 0);          // [0-7]  "LSIS-XGT"
  header.writeUInt16LE(0x0000, 8);     // [8-9]  reserved
  header.writeUInt16LE(0x0000, 10);    // [10-11] PLC info
  header.writeUInt8(0xFF, 12);         // [12]   source ID
  header.writeUInt8(0x00, 13);         // [13]   reserved
  header.writeUInt16LE(invokeId++ & 0xFFFF, 14); // [14-15] invoke ID
  header.writeUInt32LE(0x00000000, 16); // [16-19] reserved
  header.writeUInt16LE(dataLength, 20); // [20-21] data length
  header.writeUInt16LE(0x0000, 22);    // [22-23] reserved
  return header;
}

// Build individual read request for a list of variable names
// varNames: array of strings like ["%MW100", "%QX0.0.0"]
function buildReadRequest(varNames, dataType = DATA_TYPE.WORD) {
  // Command data: cmd(2) + dataType(2) + reserved(2) + blockCount(2) + reserved(2) = 10
  // + for each var: nameLen(1) + name bytes
  const varBuffers = varNames.map(name => {
    const nameBuf = Buffer.from(name, 'ascii');
    const block = Buffer.alloc(1 + nameBuf.length);
    block.writeUInt8(nameBuf.length, 0);
    nameBuf.copy(block, 1);
    return block;
  });

  const totalVarLen = varBuffers.reduce((sum, b) => sum + b.length, 0);
  const cmdDataLen = 10 + totalVarLen;
  const header = buildHeader(cmdDataLen);

  const cmdBuf = Buffer.alloc(10);
  cmdBuf.writeUInt16LE(CMD_READ, 0);
  cmdBuf.writeUInt16LE(dataType, 2);
  cmdBuf.writeUInt16LE(0x0000, 4);     // reserved
  cmdBuf.writeUInt16LE(varNames.length, 6); // block count
  cmdBuf.writeUInt16LE(0x0000, 8);     // reserved

  return Buffer.concat([header, cmdBuf, ...varBuffers]);
}

function parseReadResponse(data) {
  if (data.length < 32) throw new Error('Response too short');

  // Check company ID
  const companyId = data.slice(0, 8).toString('ascii');
  if (companyId !== 'LSIS-XGT') throw new Error('Invalid response header');

  const result = data.readUInt16LE(24);
  if (result !== 0x0000) throw new Error(`XGT error code: 0x${result.toString(16)}`);

  const blockCount = data.readUInt16LE(28);
  const values = [];
  let offset = 32;

  for (let i = 0; i < blockCount; i++) {
    if (offset + 2 > data.length) break;
    const value = data.readUInt16LE(offset);
    values.push(value);
    offset += 2;
  }
  return values;
}

// Parse LS Electric variable address format
// Returns XGT variable name string like "%MW100"
function formatAddress(address) {
  address = address.trim().toUpperCase();
  // Already in %MW format
  if (address.startsWith('%')) return address;

  // Common shortcuts: D100 -> %MW100, M0 -> %MX0, Q0.0 -> %QX0.0.0
  const mwMatch = address.match(/^D(\d+)$/);
  if (mwMatch) return `%MW${mwMatch[1]}`;

  const mxMatch = address.match(/^M(\d+)$/);
  if (mxMatch) return `%MX${mxMatch[1]}`;

  const qxMatch = address.match(/^Q(\d+)\.(\d+)\.(\d+)$/);
  if (qxMatch) return `%QX${qxMatch[1]}.${qxMatch[2]}.${qxMatch[3]}`;

  const ixMatch = address.match(/^I(\d+)\.(\d+)\.(\d+)$/);
  if (ixMatch) return `%IX${ixMatch[1]}.${ixMatch[2]}.${ixMatch[3]}`;

  throw new Error(`Cannot convert address: ${address}`);
}

class LSElectricXGT {
  constructor(host, port = 2004, timeoutMs = 3000) {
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
        if (this._buffer.length >= 28 && this._pendingResolve) {
          const dataLen = this._buffer.readUInt16LE(20);
          if (this._buffer.length >= 28 + dataLen) {
            const resolve = this._pendingResolve;
            this._pendingResolve = null;
            this._pendingReject = null;
            const buf = this._buffer;
            this._buffer = Buffer.alloc(0);
            try {
              resolve(parseReadResponse(buf));
            } catch (e) {
              resolve(null);
            }
          }
        }
      });

      this.socket.on('error', (err) => {
        this.connected = false;
        const rej = this._pendingReject || reject;
        this._pendingResolve = null;
        this._pendingReject = null;
        rej(err);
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

  readAddresses(addresses) {
    return new Promise((resolve, reject) => {
      if (!this.connected) return reject(new Error('Not connected'));

      const varNames = addresses.map(formatAddress);
      this._pendingResolve = resolve;
      this._pendingReject = reject;
      this._buffer = Buffer.alloc(0);

      const request = buildReadRequest(varNames);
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

  async readTag(address, scale = 1.0, offset = 0.0) {
    const values = await this.readAddresses([address]);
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

module.exports = LSElectricXGT;
