import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma';

interface AuthRequest extends Request {
  userId?: string;
  playerId?: string;
}

export const authenticateToken = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Token de acesso necessário' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
    req.userId = decoded.userId;

    // Buscar o player associado
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: { player: true }
    });

    if (!user || !user.player) {
      return res.status(401).json({ error: 'Usuário não encontrado' });
    }

    req.playerId = user.player.id;
    next();
  } catch (error) {
    return res.status(403).json({ error: 'Token inválido' });
  }
};

export { AuthRequest };