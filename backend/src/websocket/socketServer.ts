import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';

let ioInstance: Server | null = null;

export function initWebSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket: Socket) => {
    console.log(`[Socket] Device connected: ${socket.id}`);

    // Device joins organization-specific room
    socket.on('join:org', (orgId: string) => {
      if (orgId) {
        socket.join(`org:${orgId}`);
        console.log(`[Socket] Device ${socket.id} joined room org:${orgId}`);
        socket.emit('joined', { orgId, status: 'ok' });
      }
    });

    socket.on('leave:org', (orgId: string) => {
      if (orgId) {
        socket.leave(`org:${orgId}`);
        console.log(`[Socket] Device ${socket.id} left room org:${orgId}`);
      }
    });

    socket.on('disconnect', () => {
      console.log(`[Socket] Device disconnected: ${socket.id}`);
    });
  });

  ioInstance = io;
  return io;
}

export function getIO(): Server {
  if (!ioInstance) {
    throw new Error('Socket.io server has not been initialized');
  }
  return ioInstance;
}

// Helper broadcast functions
export const RealtimeEvents = {
  notifyOrderCreated: (orgId: string, order: any) => {
    ioInstance?.to(`org:${orgId}`).emit('order:created', order);
  },
  notifyOrderHeld: (orgId: string, order: any) => {
    ioInstance?.to(`org:${orgId}`).emit('order:held', order);
  },
  notifyOrderCancelled: (orgId: string, order: any) => {
    ioInstance?.to(`org:${orgId}`).emit('order:cancelled', order);
  },
  notifyOrderDeleted: (orgId: string, order: any) => {
    ioInstance?.to(`org:${orgId}`).emit('order:deleted', order);
  },
  notifyOrderRestored: (orgId: string, order: any) => {
    ioInstance?.to(`org:${orgId}`).emit('order:restored', order);
  },
  notifyPaymentConfirmed: (orgId: string, payload: { order: any; paymentLog: any }) => {
    ioInstance?.to(`org:${orgId}`).emit('payment:confirmed', payload);
  },
  notifyPaymentReceived: (orgId: string, paymentLog: any) => {
    ioInstance?.to(`org:${orgId}`).emit('payment:received', paymentLog);
  },
  notifyStockUpdated: (orgId: string, payload: { productId: string; currentStock: number; changeType: string }) => {
    ioInstance?.to(`org:${orgId}`).emit('stock:updated', payload);
  },
  notifyUpiUpdated: (orgId: string, upiAccount: any) => {
    ioInstance?.to(`org:${orgId}`).emit('upi:updated', upiAccount);
  },
  notifyWhatsAppStatus: (orgId: string, payload: any) => {
    ioInstance?.to(`org:${orgId}`).emit('whatsapp:status', payload);
  },
  notifyWhatsAppMessageLog: (orgId: string, log: any) => {
    ioInstance?.to(`org:${orgId}`).emit('whatsapp:message_log', log);
  },
};
