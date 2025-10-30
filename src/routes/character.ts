import express from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import prisma from '../lib/prisma';
import redis from '../lib/redis';

const router = express.Router();
router.use(authenticateToken);

// Listar todos os personagens disponíveis
router.get('/', async (req: AuthRequest, res) => {
  try {
    // Tentar buscar do cache
    const cachedCharacters = await redis.getCharacters();
    if (cachedCharacters) {
      return res.json({ characters: cachedCharacters });
    }

    const characters = await prisma.character.findMany({
      orderBy: [
        { rarity: 'desc' },
        { name: 'asc' }
      ]
    });

    // Cachear resultado
    await redis.setCharacters(characters);

    res.json({ characters });
  } catch (error) {
    console.error('Erro ao buscar personagens:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Listar personagens do player
router.get('/my-characters', async (req: AuthRequest, res) => {
  try {
    // Tentar buscar do cache
    const cachedCharacters = await redis.getPlayerCharacters(req.playerId!);
    if (cachedCharacters) {
      return res.json({ characters: cachedCharacters });
    }

    const characters = await prisma.playerCharacter.findMany({
      where: { playerId: req.playerId! },
      include: {
        character: true
      },
      orderBy: [
        { character: { rarity: 'desc' } },
        { level: 'desc' },
        { character: { name: 'asc' } }
      ]
    });

    // Cachear resultado
    await redis.setPlayerCharacters(req.playerId!, characters);

    res.json({ characters });
  } catch (error) {
    console.error('Erro ao buscar personagens do player:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Upar personagem
router.post('/:characterId/level-up', async (req: AuthRequest, res) => {
  try {
    const { characterId } = req.params;

    const playerCharacter = await prisma.playerCharacter.findFirst({
      where: {
        id: characterId,
        playerId: req.playerId!
      },
      include: { character: true }
    });

    if (!playerCharacter) {
      return res.status(404).json({ error: 'Personagem não encontrado' });
    }

    // Calcular EXP necessário (fórmula simples)
    const expNeeded = playerCharacter.level * 100;
    const player = await prisma.player.findUnique({
      where: { id: req.playerId! }
    });

    if (!player || player.coins < expNeeded) {
      return res.status(400).json({ error: 'Moedas insuficientes' });
    }

    // Up de level
    const newLevel = playerCharacter.level + 1;
    const statBonus = Math.floor(newLevel / 5) + 1; // Bonus a cada 5 levels

    await prisma.playerCharacter.update({
      where: { id: characterId },
      data: {
        level: newLevel,
        exp: 0,
        hp: playerCharacter.hp + statBonus,
        attack: playerCharacter.attack + statBonus,
        defense: playerCharacter.defense + statBonus,
        speed: playerCharacter.speed + statBonus
      }
    });

    await prisma.player.update({
      where: { id: req.playerId! },
      data: { coins: player.coins - expNeeded }
    });

    // Invalidar caches relacionados
    await redis.invalidatePlayer(req.playerId!);

    res.json({
      message: 'Level up realizado com sucesso',
      newLevel,
      coinsSpent: expNeeded
    });

  } catch (error) {
    console.error('Erro no level up:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

export default router;