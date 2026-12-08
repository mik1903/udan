import http from 'http';
import app from './app';
import { ENV } from './config/env';
import { initWebSocketServer } from './websocket/socketServer';
import { WhatsAppManager } from './services/whatsappManager';

const server = http.createServer(app);

// Initialize Socket.io real-time layer
initWebSocketServer(server);

server.listen(ENV.PORT, '0.0.0.0', () => {
  console.log(`====================================================`);
  console.log(`🚀 Udan POS & Stock Management Backend is running!`);
  console.log(`📡 HTTP Server listening on http://0.0.0.0:${ENV.PORT}`);
  console.log(`⚡ WebSocket Server active for real-time multi-device sync`);
  console.log(`====================================================`);
  WhatsAppManager.restoreAllSessions();
});
