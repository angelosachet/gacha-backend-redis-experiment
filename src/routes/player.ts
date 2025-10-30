import express from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import prisma from '../lib/prisma';
import redis from '../lib/redis';

const router = express.Router();

// Middleware de autenticação para todas as rotas
router.use(authenticateToken);

// Obter informações do player
router.get('/profile', async (req: AuthRequest, res) => {
  try {
    // Tentar buscar do cache primeiro
    const cachedPlayer = await redis.getPlayer(req.playerId!);
    if (cachedPlayer) {
      return res.json(cachedPlayer);
    }

    const player = await prisma.player.findUnique({
      where: { id: req.playerId! },
      include: {
        user: {
          select: {
            username: true,
            email: true,
            createdAt: true
          }
        },
        characters: {
          include: {
            character: true
          }
        },
        items: {
          include: {
            item: true
          }
        }
      }
    });

    if (!player) {
      return res.status(404).json({ error: 'Player não encontrado' });
    }

    const playerData = {
      id: player.id,
      level: player.level,
      exp: player.exp,
      gems: player.gems,
      coins: player.coins,
      energy: player.energy,
      maxEnergy: player.maxEnergy,
      lastLogin: player.lastLogin,
      user: player.user,
      charactersCount: player.characters.length,
      itemsCount: player.items.length
    };

    // Cachear o resultado
    await redis.setPlayer(req.playerId!, playerData);

    res.json(playerData);
  } catch (error) {
    console.error('Erro ao buscar perfil:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Obter equipe atual
router.get('/team', async (req: AuthRequest, res) => {
  try {
    // Tentar buscar do cache
    const cachedTeam = await redis.getPlayerTeam(req.playerId!);
    if (cachedTeam) {
      return res.json({ team: cachedTeam });
    }

    const team = await prisma.playerCharacter.findMany({
      where: {
        playerId: req.playerId!,
        isInTeam: true
      },
      include: {
        character: true
      },
      orderBy: {
        teamPosition: 'asc'
      }
    });

    // Cachear resultado
    await redis.setPlayerTeam(req.playerId!, team);

    res.json({ team });
  } catch (error) {
    console.error('Erro ao buscar equipe:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Configurar equipe
router.post('/team', async (req: AuthRequest, res) => {
  try {
    const { characterIds } = req.body;

    if (!Array.isArray(characterIds) || characterIds.length > 4) {
      return res.status(400).json({ error: 'Equipe deve ter no máximo 4 personagens' });
    }

    // Remover todos da equipe atual
    await prisma.playerCharacter.updateMany({
      where: { playerId: req.playerId! },
      data: { isInTeam: false, teamPosition: null }
    });

    // Adicionar os novos à equipe
    for (let i = 0; i < characterIds.length; i++) {
      const characterId = characterIds[i];
      
      // Verificar se o player possui esse personagem
      const playerCharacter = await prisma.playerCharacter.findFirst({
        where: {
          playerId: req.playerId!,
          id: characterId
        }
      });

      if (!playerCharacter) {
        return res.status(400).json({ 
          error: `Personagem ${characterId} não encontrado no inventário` 
        });
      }

      await prisma.playerCharacter.update({
        where: { id: characterId },
        data: {
          isInTeam: true,
          teamPosition: i + 1
        }
      });
    }

    // Retornar nova equipe
    const newTeam = await prisma.playerCharacter.findMany({
      where: {
        playerId: req.playerId!,
        isInTeam: true
      },
      include: {
        character: true
      },
      orderBy: {
        teamPosition: 'asc'
      }
    });

    // Cachear nova equipe e invalidar cache do player
    await redis.setPlayerTeam(req.playerId!, newTeam);
    await redis.invalidatePlayer(req.playerId!);

    res.json({ 
      message: 'Equipe configurada com sucesso',
      team: newTeam 
    });
  } catch (error) {
    console.error('Erro ao configurar equipe:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Regenerar energia (pode ser chamado periodicamente)
router.post('/regenerate-energy', async (req: AuthRequest, res) => {
  try {
    const player = await prisma.player.findUnique({
      where: { id: req.playerId! }
    });

    if (!player) {
      return res.status(404).json({ error: 'Player não encontrado' });
    }

    const now = new Date();
    const lastLogin = new Date(player.lastLogin);
    const minutesPassed = Math.floor((now.getTime() - lastLogin.getTime()) / (1000 * 60));
    
    // 1 energia por minuto, máximo = maxEnergy
    const energyToAdd = Math.min(minutesPassed, player.maxEnergy - player.energy);

    if (energyToAdd > 0) {
      await prisma.player.update({
        where: { id: req.playerId! },
        data: {
          energy: Math.min(player.energy + energyToAdd, player.maxEnergy),
          lastLogin: now
        }
      });
    }

    const updatedPlayer = await prisma.player.findUnique({
      where: { id: req.playerId! }
    });

    res.json({
      energy: updatedPlayer!.energy,
      maxEnergy: updatedPlayer!.maxEnergy,
      energyAdded: energyToAdd
    });
  } catch (error) {
    console.error('Erro ao regenerar energia:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

export default router;