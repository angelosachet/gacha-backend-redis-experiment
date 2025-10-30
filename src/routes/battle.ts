import express from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import prisma from '../lib/prisma';

const router = express.Router();
router.use(authenticateToken);

// Iniciar batalha PvE
router.post('/start-pve', async (req: AuthRequest, res) => {
  try {
    const { difficulty = 'normal' } = req.body;

    // Verificar se player tem equipe configurada
    const team = await prisma.playerCharacter.findMany({
      where: {
        playerId: req.playerId!,
        isInTeam: true
      },
      include: { character: true },
      orderBy: { teamPosition: 'asc' }
    });

    if (team.length === 0) {
      return res.status(400).json({ error: 'Configure uma equipe antes de batalhar' });
    }

    // Verificar energia
    const player = await prisma.player.findUnique({
      where: { id: req.playerId! }
    });

    if (!player || player.energy < 10) {
      return res.status(400).json({ error: 'Energia insuficiente (necessário: 10)' });
    }

    // Criar batalha
    const battle = await prisma.battle.create({
      data: {
        playerId: req.playerId!,
        battleType: 'pve',
        opponentId: `ai_${difficulty}`,
        playerHpLeft: team.reduce((sum: number, char: any) => sum + char.hp, 0),
        opponentHpLeft: difficulty === 'hard' ? 500 : difficulty === 'normal' ? 300 : 200
      }
    });

    // Deduzir energia
    await prisma.player.update({
      where: { id: req.playerId! },
      data: { energy: player.energy - 10 }
    });

    res.json({
      message: 'Batalha iniciada',
      battleId: battle.id,
      team: team.map((char: any) => ({
        id: char.id,
        name: char.character.name,
        hp: char.hp,
        attack: char.attack,
        defense: char.defense,
        speed: char.speed,
        skill: {
          name: char.character.skillName,
          damage: char.character.skillDamage,
          cooldown: char.character.skillCooldown
        }
      })),
      opponent: {
        name: `AI ${difficulty}`,
        hp: battle.opponentHpLeft
      }
    });

  } catch (error) {
    console.error('Erro ao iniciar batalha:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Executar ação na batalha
router.post('/:battleId/action', async (req: AuthRequest, res) => {
  try {
    const { battleId } = req.params;
    const { action, characterId, targetId } = req.body;

    const battle = await prisma.battle.findFirst({
      where: {
        id: battleId,
        playerId: req.playerId!,
        result: null // Batalha ainda ativa
      }
    });

    if (!battle) {
      return res.status(404).json({ error: 'Batalha não encontrada ou já finalizada' });
    }

    const character = await prisma.playerCharacter.findFirst({
      where: {
        id: characterId,
        playerId: req.playerId!
      },
      include: { character: true }
    });

    if (!character) {
      return res.status(404).json({ error: 'Personagem não encontrado' });
    }

    let damage = 0;
    let healing = 0;

    // Calcular dano baseado na ação
    switch (action) {
      case 'attack':
        damage = Math.floor(character.attack * (0.8 + Math.random() * 0.4)); // 80-120% do ataque
        break;
      case 'skill':
        damage = Math.floor(character.character.skillDamage * (character.level / 10 + 1));
        break;
      case 'defend':
        damage = Math.floor(character.attack * 0.5);
        break;
    }

    // Registrar ação
    await prisma.battleAction.create({
      data: {
        battleId,
        turn: battle.turns + 1,
        playerId: req.playerId!,
        actionType: action,
        targetId,
        damage,
        healing
      }
    });

    // Atualizar HP do oponente
    const newOpponentHp = Math.max(0, battle.opponentHpLeft! - damage);
    let result = null;
    let rewards = null;

    // Verificar se batalha terminou
    if (newOpponentHp <= 0) {
      result = 'win';
      
      // Calcular recompensas
      const coinsReward = Math.floor(Math.random() * 100) + 50;
      const expReward = Math.floor(Math.random() * 200) + 100;
      
      rewards = {
        coins: coinsReward,
        exp: expReward
      };

      // Aplicar recompensas
      await prisma.player.update({
        where: { id: req.playerId! },
        data: {
          coins: { increment: coinsReward }
        }
      });

      // Dar EXP para a equipe
      await prisma.playerCharacter.updateMany({
        where: {
          playerId: req.playerId!,
          isInTeam: true
        },
        data: {
          exp: { increment: Math.floor(expReward / 4) }
        }
      });
    }

    // Atualizar batalha
    await prisma.battle.update({
      where: { id: battleId },
      data: {
        turns: battle.turns + 1,
        opponentHpLeft: newOpponentHp,
        result,
        rewards: rewards ? JSON.stringify(rewards) : null
      }
    });

    res.json({
      message: 'Ação executada',
      damage,
      opponentHpLeft: newOpponentHp,
      battleFinished: result !== null,
      result,
      rewards
    });

  } catch (error) {
    console.error('Erro na ação de batalha:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Histórico de batalhas
router.get('/history', async (req: AuthRequest, res) => {
  try {
    const battles = await prisma.battle.findMany({
      where: { playerId: req.playerId! },
      orderBy: { createdAt: 'desc' },
      take: 20
    });

    res.json({ battles });
  } catch (error) {
    console.error('Erro ao buscar histórico de batalhas:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

export default router;