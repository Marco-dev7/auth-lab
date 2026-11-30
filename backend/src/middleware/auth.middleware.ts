import {Request, Response, NextFunction} from 'express';
import jwt from 'jsonwebtoken';
import {prisma} from '../lib/prisma';

export async function authenticate(
    req: Request,
    res: Response,
    next: NextFunction,
){
    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return res.status(401).json({
            message: 'Token mancante',
        });
    }
    
    if(!authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            message: 'Formato del token non valido',
        });
    }
    const token = authHeader.split(' ')[1];

    try {
        const payload = jwt.verify(
            token,
            process.env.JWT_ACCESS_SECRET!,
        );

        const decoded = payload as jwt.JwtPayload;

        const userId = Number(decoded.sub);
        const sessionId = decoded.sessionId;

        if (!Number.isInteger(userId) || typeof sessionId !== 'string') {
            return res.status(401).json({
                message: 'Payload del token non valido',
            });
        }

        const session = await prisma.session.findUnique({
            where: {
                id: sessionId,
            },
        });

        if (!session) {
            return res.status(401).json({
                message: 'Sessione non valida',
            });
        }

        if(session.revokedAt) {
            return res.status(401).json({
                message: 'Sessione revocata',
            });
        }

        if (session.expiresAt <= new Date()) {
             return res.status(401).json({
                message: 'Sessione scaduta',
            });
        }

        if (session.userId !== userId) {
            return res.status(401).json({
                message: 'Sessione non valida',
            });
        }

        
        req.user = {
            id: userId,
            sessionId,
        };
        
        next();
        
    } catch (error) {
        return res.status(401).json({
            message: 'Token non valido',
        });
    }
}