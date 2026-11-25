import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes';
import productRoutes from './routes/product.routes';
import stockRoutes from './routes/stock.routes';
import upiRoutes from './routes/upi.routes';
import orderRoutes from './routes/order.routes';
import paymentRoutes from './routes/payment.routes';
import insightsRoutes from './routes/insights.routes';

const app = express();

app.use(cors());
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Udan POS & Stock Management API',
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/upi', upiRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/insights', insightsRoutes);

export default app;
