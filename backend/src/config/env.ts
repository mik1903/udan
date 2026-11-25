import dotenv from 'dotenv';
dotenv.config();

export const ENV = {
  PORT: process.env.PORT ? parseInt(process.env.PORT, 10) : 5001,
  JWT_SECRET: process.env.JWT_SECRET || 'udan_super_secret_pos_jwt_key_2026',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '30d',
  UPI_DAILY_CAP_DEFAULT: process.env.UPI_DAILY_CAP_DEFAULT ? parseFloat(process.env.UPI_DAILY_CAP_DEFAULT) : 50000.0,
  GROQ_API_KEY: process.env.GROQ_API_KEY || '',
};
