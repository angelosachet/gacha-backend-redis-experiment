import express from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import prisma from '../lib/prisma';
import redis from '../lib/redis';

const router = express.Router();
router.use(authenticateToken);

// Listar banners ativos
router.get('/banners', async (req: AuthRequest, res) => {
  try {
    // Tentar buscar do cache
    const cachedBanners = await redis.getGachaBanners();
    if (cachedBanners) {
      return res.json({ banners: cachedBanners });
    }

    const now = new Date();
    
    const banners = await prisma.gachaBanner.findMany({
      where: {
        isActive: true,
        startDate: { lte: now },
        OR: [
          { endDate: null },
          { endDate: { gte: now } }
        ]
      },
      include: {
        gachaRates: true
      }
    });

    // Cachear resultado
    await redis.setGachaBanners(banners);

    res.json({ banners });
  } catch (error) {
    console.error('Erro ao buscar banners:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Realizar pull no gacha
router.post('/pull/:bannerId', async (req: AuthRequest, res) => {
  try {
    const { bannerId } = req.params;
    const { quantity = 1 } = req.body;

    if (quantity < 1 || quantity > 10) {
      return res.status(400).json({ error: 'Quantidade deve ser entre 1 e 10' });
    }

    // Buscar banner
    const banner = await prisma.gachaBanner.findUnique({
      where: { id: bannerId },
      include: {
        gachaRates: true
      }
    });

    if (!banner || !banner.isActive) {
      return res.status(404).json({ error: 'Banner não encontrado ou inativo' });
    }

    // Verificar data
    const now = new Date();
    if (banner.startDate > now || (banner.endDate && banner.endDate < now)) {
      return res.status(400).json({ error: 'Banner não está ativo' });
    }

    // Buscar player
    const player = await prisma.player.findUnique({
      where: { id: req.playerId! }
    });

    if (!player) {
      return res.status(404).json({ error: 'Player não encontrado' });
    }

    // Verificar se tem gemas suficientes
    const totalCost = banner.costGems * quantity;
    if (player.gems < totalCost) {
      return res.status(400).json({ error: 'Gemas insuficientes' });
    }

    // Contar pulls do player neste banner para pity
    const pullCount = await prisma.gachaPull.count({
      where: {
        playerId: req.playerId!,
        bannerId: bannerId
      }
    });

    const results = [];
    let currentPullCount = pullCount;
    
    for (let i = 0; i < quantity; i++) {
      currentPullCount++;
      
      // Verificar pity (garantido 5* a cada X pulls)
      const isPity = currentPullCount >= banner.pityCount;
      
      let selectedItem;
      
      if (isPity) {
        // Selecionar item 5*
        const fiveStarRates = banner.gachaRates.filter((rate: any) => {
          // Para pity, vamos buscar o primeiro item 5* disponível
          return true; // Simplificado por agora
        });
        
        if (fiveStarRates.length > 0) {
          selectedItem = fiveStarRates[Math.floor(Math.random() * fiveStarRates.length)];
          currentPullCount = 0; // Reset pity
        }
      }
      
      if (!selectedItem) {
        // Pull normal baseado nas rates
        const totalWeight = banner.gachaRates.reduce((sum: number, rate: any) => sum + rate.rate, 0);
        let random = Math.random() * totalWeight;
        
        for (const rate of banner.gachaRates) {
          random -= rate.rate;
          if (random <= 0) {
            selectedItem = rate;
            break;
          }
        }
      }

      if (!selectedItem) {
        throw new Error('Erro ao selecionar item do gacha');
      }

      // Buscar dados do item/personagem
      let itemData = null;
      let rarity = 3; // default

      if (selectedItem.itemType === 'character') {
        itemData = await prisma.character.findUnique({
          where: { id: selectedItem.itemId }
        });
        rarity = itemData?.rarity || 3;
      } else {
        itemData = await prisma.item.findUnique({
          where: { id: selectedItem.itemId }
        });
        rarity = itemData?.rarity || 3;
      }

      // Registrar o pull
      const pullRecord = await prisma.gachaPull.create({
        data: {
          playerId: req.playerId!,
          bannerId: bannerId,
          itemType: selectedItem.itemType,
          itemId: selectedItem.itemId,
          rarity: rarity,
          isPity: isPity,
          pullCount: currentPullCount
        }
      });

      // Adicionar item ao inventário
      if (selectedItem.itemType === 'character' && itemData) {
        const existingChar = await prisma.playerCharacter.findFirst({
          where: {
            playerId: req.playerId!,
            characterId: selectedItem.itemId
          }
        });

        if (existingChar) {
          // Personagem duplicado - converter em material ou fortalecer
          await prisma.playerCharacter.update({
            where: { id: existingChar.id },
            data: { exp: existingChar.exp + 1000 } // Bonus XP
          });
        } else {
          // Novo personagem
          await prisma.playerCharacter.create({
            data: {
              playerId: req.playerId!,
              characterId: selectedItem.itemId,
              hp: (itemData as any).baseHp,
              attack: (itemData as any).baseAttack,
              defense: (itemData as any).baseDefense,
              speed: (itemData as any).baseSpeed
            }
          });
        }
      } else if (selectedItem.itemType === 'item') {
        // Item
        const existingItem = await prisma.playerItem.findFirst({
          where: {
            playerId: req.playerId!,
            itemId: selectedItem.itemId
          }
        });

        if (existingItem) {
          await prisma.playerItem.update({
            where: { id: existingItem.id },
            data: { quantity: existingItem.quantity + 1 }
          });
        } else {
          await prisma.playerItem.create({
            data: {
              playerId: req.playerId!,
              itemId: selectedItem.itemId,
              quantity: 1
            }
          });
        }
      }

      results.push({
        type: selectedItem.itemType,
        item: itemData,
        rarity: rarity,
        isPity: isPity,
        isNew: selectedItem.itemType === 'character' ? 
          !await prisma.playerCharacter.findFirst({
            where: { playerId: req.playerId!, characterId: selectedItem.itemId }
          }) : false
      });
    }

    // Deduzir gemas
    await prisma.player.update({
      where: { id: req.playerId! },
      data: { gems: player.gems - totalCost }
    });

    // Invalidar caches do player
    await redis.invalidatePlayer(req.playerId!);

    res.json({
      message: 'Pull realizado com sucesso',
      results,
      gemsSpent: totalCost,
      remainingGems: player.gems - totalCost
    });

  } catch (error) {
    console.error('Erro no pull do gacha:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Histórico de pulls
router.get('/history', async (req: AuthRequest, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const pulls = await prisma.gachaPull.findMany({
      where: { playerId: req.playerId! },
      include: {
        banner: true
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: Number(limit)
    });

    const total = await prisma.gachaPull.count({
      where: { playerId: req.playerId! }
    });

    res.json({
      pulls,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Erro ao buscar histórico:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

export default router;