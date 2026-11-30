import express from 'express';
import { prisma } from './lib/prisma';
import authRoutes from './routes/auth.routes';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import { authenticate } from './middleware/auth.middleware';

const app = express();

app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:4200',
    credentials: true,
}));

app.use(cookieParser());
app.use(express.json());
app.use('/auth', authRoutes);

app.get('/private-data', authenticate, (req, res) => {
    res.status(200).json({
        message: 'Questi sono dati riservati',
        userId: req.user!.id,
    });
});

app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'ok'
    });
});

app.get('/db-health', async (req, res) => {
    try {
        await prisma.$queryRaw`SELECT 1`;

        res.status(200).json({
            status: 'ok',
            database: 'connected',
        });
    } catch (error) {
        console.error('Errore connessione database:', error);

        res.status(500).json({
            status: 'error',
            database: 'disconnected',
        });
    }
});

const port = Number(process.env.PORT ?? 3000);

app.listen(port, () => {
    console.log(`Backend in ascolto sulla porta ${port}`);
});