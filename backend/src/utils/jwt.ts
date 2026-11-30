import jwt from 'jsonwebtoken';

const accessSecret = process.env.JWT_ACCESS_SECRET!;
const refreshSecret = process.env.JWT_REFRESH_SECRET!;

const accessTokenTtl = process.env.ACCESS_TOKEN_TTL || '15m';
const refreshTokenTtl = process.env.REFRESH_TOKEN_TTL || '7d';

export function generateAccessToken(userId: number, sessionId: string) {
    return jwt.sign(
        {sub: userId,
            sessionId,
        },
        accessSecret,
        {expiresIn: accessTokenTtl as jwt.SignOptions['expiresIn'] },
    );
}

export function generateRefreshToken(userId: number, sessionId: string) {
    return jwt.sign(
        {
            sub: userId,
            sessionId,
        },
        refreshSecret,
        {expiresIn: refreshTokenTtl as jwt.SignOptions['expiresIn'] },
    );
}