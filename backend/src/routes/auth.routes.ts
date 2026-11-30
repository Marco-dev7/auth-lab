import { authenticate } from '../middleware/auth.middleware';
import { prisma } from '../lib/prisma';
import { Router } from 'express';
import bcrypt from 'bcrypt';
import { generateAccessToken, generateRefreshToken } from '../utils/jwt';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

const router = Router();

function getRefreshTokenTtlMs(): number {
    const ttl = process.env.REFRESH_TOKEN_TTL || '7d';
    const match = /^(\d+)(d|h|m)$/.exec(ttl);

    if (!match) {
        return 7 * 24 * 60 * 60 * 1000;
    }

    const amount = Number(match[1]);
    const unit = match[2];

    if (unit === 'd') {
        return amount * 24 * 60 * 60 * 1000;
    }

    if (unit === 'h') {
        return amount * 60 * 60 * 1000;
    }

    return amount * 60 * 1000;
}

router.get('/email-available', async (req, res) => {
    const email = req.query.email;

    if (
        typeof email !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
        return res.status(400).json({
            message: 'Email non valida',
        });
    }

    const existingUser = await prisma.user.findUnique({
        where: { email },
        select: { id: true },
    });

    return res.status(200).json({
        available: existingUser === null,
    });
});

router.post('/register', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({
            message: 'Email e password sono obbligatorie',
        });
    }    

    if (
        typeof email !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    )   {
        return res.status(400).json({
            message: 'Email non valida',
        });
    }

    if (password.length < 8) {
        return res.status(400).json({
            message:'La password deve contenere almeno 8 caratteri',
        });
    }

    const existingUser = await prisma.user.findUnique({
        where: { email },
    });

    if (existingUser) {
        return res.status(409).json({
            message: 'Email già registrata'
        });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
        data: {
            email,
            passwordHash,
        },
    });

    res.status(201).json({
        message: 'Utente registrato correttamente',
        userId: user.id,
    });
});

router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({
            message: 'Email e password sono obbligatorie',
        });
    }

    const user = await prisma.user.findUnique({
        where:{email},
    });

    if (!user) {
        return res.status(401).json({
            message: 'Credenziali non valide',
        });
    }

    const isPasswordValid = await bcrypt.compare(
        password,
        user.passwordHash,
    );

    if (!isPasswordValid) {
        return res.status(401).json({
            message: 'Credenziali non valide',
        });
    }

    const sessionId = crypto.randomUUID();

    const refreshTokenTtlMs = getRefreshTokenTtlMs();
    const expiresAt = new Date(Date.now() + refreshTokenTtlMs);    

    const refreshToken = generateRefreshToken(user.id, sessionId);

    const refreshTokenHash = crypto 
        .createHash('sha256')
        .update(refreshToken)
        .digest('hex');

    const session = await prisma.session.create({
        data: {
            id: sessionId,
            userId: user.id,
            refreshTokenHash,
            expiresAt,
            userAgent : req.get('user-agent') ?? null,
            ipAddress: req.ip ?? null, 
        },
    });

    res.cookie('refreshToken', refreshToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: refreshTokenTtlMs,
    });

    const accessToken = generateAccessToken(user.id, sessionId);

    res.status(200).json({
        message: 'Login riuscito',
        userId: user.id,
        accessToken,
    });
});

router.post('/refresh', async (req, res) => {
    const refreshToken = req.cookies.refreshToken;

    if (!refreshToken) {
        return res.status(401).json({
            message: 'Refresh token mancante',
        });
    }

    try {
        
        const payload = jwt.verify(
            refreshToken,
            process.env.JWT_REFRESH_SECRET!,
        );

        const decoded = payload as unknown as {
            sub: number;
            sessionId: string;
        };

        const session = await prisma.session.findUnique({
            where: {
                id: decoded.sessionId,
            },
        });

        if (!session) {
            return res.status(401).json({
                message: 'Sessione non valida',
            });
        }

        if (session.revokedAt) {
            return res.status(401).json({
                message: 'Sessione revocata',
            });
        }

        if(session.expiresAt <= new Date()) {
            return res.status(401).json({
                message: 'Sessione scaduta',
            });
        }

        const refreshTokenHash = crypto
            .createHash('sha256')
            .update(refreshToken)
            .digest('hex');

        if (refreshTokenHash !== session.refreshTokenHash) {
            return res.status(401).json({
                message: 'Refresh token non valido',
            });
        }

        const newRefreshToken = generateRefreshToken(
            decoded.sub,
            decoded.sessionId,
        );

        const newRefreshTokenHash = crypto
            .createHash('sha256')
            .update(newRefreshToken)
            .digest('hex');

        const refreshTokenTtlMs = getRefreshTokenTtlMs();  
        const newExpiresAt = new Date(Date.now() + refreshTokenTtlMs);  

        const updateResult = await prisma.session.updateMany({
            where: {
                id: session.id,
                refreshTokenHash: refreshTokenHash,
                revokedAt: null,
                expiresAt: {
                    gt: new Date(),
                },
            },
            data: {
            refreshTokenHash: newRefreshTokenHash,
            expiresAt: newExpiresAt,
            },
        });

        if (updateResult.count !== 1){
            return res.status(401).json({
                message: 'Refresh token già utilizzato o sessione non valida'
            });
        }
        

        const accessToken = generateAccessToken(
            decoded.sub,
            decoded.sessionId,
        );

        res.cookie('refreshToken', newRefreshToken, {
            httpOnly: true,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production',
            maxAge: refreshTokenTtlMs,
        });

        res.status(200).json({
            message: 'Access token rinnovato',
            accessToken,
        });

    } catch ( error ) {

        console.error('Errore verifica refresh token:', error);

        return res.status(401).json({
            message: 'Refresh token non valido',
        });
    }
});

router.post('/logout', async (req, res) => {
    const refreshToken = req.cookies.refreshToken;

    if(!refreshToken) {
        res.clearCookie('refreshToken', {
            httpOnly: true,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production',
        });

        return res.status(200).json({
            message: 'Logout effettuato',
        });
    }

    try{
        const payload = jwt.verify(
            refreshToken,
            process.env.JWT_REFRESH_SECRET!
        );

        const decoded = payload as unknown as {
            sub: number;
            sessionId: string;
        };

        const session = await prisma.session.findUnique({
            where: {
                id: decoded.sessionId,
            },
        });

        if (session) {
            const refreshTokenHash = crypto
            .createHash('sha256')
            .update(refreshToken)
            .digest('hex');

            if(refreshTokenHash === session.refreshTokenHash) {
                await prisma.session.update({
                    where: {
                        id: session.id,
                    },
                    data: {
                        revokedAt: new Date(),
                    },
                });
            }
        }
    }   catch(error) {
        console.error('Errore durante il logout:', error);
    }

    res.clearCookie('refreshToken', {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
    });

    return res.status(200).json({
        message: 'Logout effettuato',
    });
});

router.get('/me', authenticate, async (req, res) => {
    const user = await prisma.user.findUnique({
        where: {
            id: req.user.id,
        },
        select: {
            id: true,
            email: true,
        },
    });

    if (!user) {
        return res.status(404).json({
            message: 'Utente non trovato',
        });
    }

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(user);
});

router.get('/sessions', authenticate, async (req, res) => {
    const sessions = await prisma.session.findMany({
        where: {
            userId: req.user.id,
            revokedAt: null,
            expiresAt: {
                gt: new Date(),
            },
        },
        select: {
            id: true,
            createdAt: true,
            expiresAt: true,
        },
        orderBy: {
            createdAt: 'desc',
        },
    });

    const result = sessions.map((session) => ({
        ...session,
        current: session.id === req.user.sessionId,
    }));

    res.setHeader('Cache-Control', 'no-store');

    return res.status(200).json(result);
});

router.delete('/sessions/:id', authenticate, async (req, res) => {
    const sessionId = req.params.id;

    if(typeof sessionId !== 'string') {
        return res.status(400).json({
            message: 'ID sessione non valido',
        });
    }

    const result = await prisma.session.updateMany({
        where: {
            id: sessionId,
            userId: req.user.id,
            revokedAt: null,
        },
        data: {
            revokedAt: new Date(),
        },
    });

    if(result.count === 0) {
        return res.status(404).json({
            message: 'Sessione non trovata',
        });
    }

    if (sessionId === req.user.sessionId) {
        res.clearCookie('refreshToken', {
            httpOnly: true,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production',
        });
    }

    return res.status(200).json({
        message: 'Sessione revocata correttamente'
    });
});

router.delete('/sessions', authenticate, async (req, res) => {
    const result = await prisma.session.updateMany({
        where: {
            userId: req.user.id,
            revokedAt: null,
        },
        data: {
            revokedAt: new Date(),
        },
    });

    res.clearCookie('refreshToken', {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
    });

    res.setHeader('Cache-Control', 'no-store');

    return res.status(200).json({
        message: 'Logout da tutti i dispositivi effettuato',
        revokedSessions: result.count,
    });
});

export default router;