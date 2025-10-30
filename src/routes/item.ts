import express from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import prisma from '../lib/prisma';

const router = express.Router();
router.use(authenticateToken);

// Listar itens do inventário
router.get('/inventory', async (req: AuthRequest, res) => {
  try {
    const items = await prisma.playerItem.findMany({
      where: { playerId: req.playerId! },
      include: {
        item: true
      },
      orderBy: [
        { item: { rarity: 'desc' } },
        { item: { name: 'asc' } }
      ]
    });

    res.json({ items });
  } catch (error) {
    console.error('Erro ao buscar inventário:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Usar item consumível
router.post('/use/:itemId', async (req: AuthRequest, res) => {
  try {
    const { itemId } = req.params;
    const { quantity = 1 } = req.body;

    const playerItem = await prisma.playerItem.findFirst({
      where: {
        playerId: req.playerId!,
        itemId
      },
      include: { item: true }
    });

    if (!playerItem) {
      return res.status(404).json({ error: 'Item não encontrado no inventário' });
    }

    if (playerItem.item.type !== 'consumable') {
      return res.status(400).json({ error: 'Este item não pode ser usado' });
    }

    if (playerItem.quantity < quantity) {
      return res.status(400).json({ error: 'Quantidade insuficiente' });
    }

    // Aplicar efeito do item (exemplo simples)
    const effect = JSON.parse(playerItem.item.effect || '{}');
    const player = await prisma.player.findUnique({
      where: { id: req.playerId! }
    });

    if (!player) {
      return res.status(404).json({ error: 'Player não encontrado' });
    }

    let updateData: any = {};

    if (effect.energy) {
      updateData.energy = Math.min(player.energy + (effect.energy * quantity), player.maxEnergy);
    }
    if (effect.gems) {
      updateData.gems = player.gems + (effect.gems * quantity);
    }
    if (effect.coins) {
      updateData.coins = player.coins + (effect.coins * quantity);
    }

    // Atualizar player
    await prisma.player.update({
      where: { id: req.playerId! },
      data: updateData
    });

    // Remover itens do inventário
    if (playerItem.quantity === quantity) {
      await prisma.playerItem.delete({
        where: { id: playerItem.id }
      });
    } else {
      await prisma.playerItem.update({
        where: { id: playerItem.id },
        data: { quantity: playerItem.quantity - quantity }
      });
    }

    res.json({
      message: 'Item usado com sucesso',
      effect: updateData,
      itemsUsed: quantity
    });

  } catch (error) {
    console.error('Erro ao usar item:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

export default router;