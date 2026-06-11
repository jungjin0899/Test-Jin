const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const config = require('./config');
const { getDb } = require('./database/db');
const poller = require('./plc/poller');
const AlarmManager = require('./alarm/AlarmManager');

const app = express();
const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' },
});

app.use(cors());
app.use(express.json());

// Initialize DB
getDb();

// Routes
app.use('/api/devices', require('./routes/devices'));
app.use('/api/tags',    require('./routes/tags'));
app.use('/api/alarms',  require('./routes/alarms'));
app.use('/api/history', require('./routes/history'));

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// Socket.io
io.on('connection', (socket) => {
  console.log(`[Socket] Client connected: ${socket.id}`);

  socket.on('acknowledge_alarm', ({ eventId, ackBy }) => {
    AlarmManager.acknowledge(eventId, ackBy);
    io.emit('alarm_acknowledged', { eventId, ackBy, ackAt: new Date().toISOString() });
  });

  socket.on('disconnect', () => {
    console.log(`[Socket] Client disconnected: ${socket.id}`);
  });
});

// Start poller
poller.setIO(io);
poller.start();

httpServer.listen(config.port, () => {
  console.log(`[Server] PLC Monitor backend running on port ${config.port}`);
});

process.on('SIGINT', () => {
  poller.stop();
  process.exit(0);
});
