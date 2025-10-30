import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando seed do banco de dados...');

  // Limpar dados existentes
  await prisma.gachaPull.deleteMany();
  await prisma.battleAction.deleteMany();
  await prisma.battle.deleteMany();
  await prisma.playerItem.deleteMany();
  await prisma.playerCharacter.deleteMany();
  await prisma.gachaRate.deleteMany();
  await prisma.gachaBanner.deleteMany();
  await prisma.item.deleteMany();
  await prisma.character.deleteMany();
  await prisma.player.deleteMany();
  await prisma.user.deleteMany();

  // Criar usuário de teste para performance tests
  console.log('👤 Criando usuário de teste...');
  const hashedPassword = await bcrypt.hash('password123', 10);
  
  const testUser = await prisma.user.create({
    data: {
      email: 'test@example.com',
      username: 'testuser',
      password: hashedPassword,
      player: {
        create: {
          gems: 10000,
          coins: 50000,
          level: 5,
          exp: 2500
        }
      }
    },
    include: {
      player: true
    }
  });

  console.log(`✅ Usuário de teste criado: ${testUser.email}`);

  // Criar personagens
  const characters = await prisma.character.createMany({
    data: [
      // 5 Estrelas
      {
        name: 'Dragão Supremo',
        rarity: 5,
        element: 'Fire',
        characterClass: 'Warrior',
        baseHp: 1500,
        baseAttack: 300,
        baseDefense: 150,
        baseSpeed: 100,
        skillName: 'Chama Destruidora',
        skillDescription: 'Causa dano massivo de fogo em todos os inimigos',
        skillDamage: 500,
        skillCooldown: 3,
        imageUrl: 'https://example.com/dragon.jpg'
      },
      {
        name: 'Mago Arcano',
        rarity: 5,
        element: 'Light',
        characterClass: 'Mage',
        baseHp: 1000,
        baseAttack: 400,
        baseDefense: 80,
        baseSpeed: 120,
        skillName: 'Meteoro Celestial',
        skillDescription: 'Invoca meteoros do céu',
        skillDamage: 600,
        skillCooldown: 4,
        imageUrl: 'https://example.com/mage.jpg'
      },
      {
        name: 'Assassina Sombria',
        rarity: 5,
        element: 'Dark',
        characterClass: 'Archer',
        baseHp: 1200,
        baseAttack: 350,
        baseDefense: 100,
        baseSpeed: 200,
        skillName: 'Golpe Letal',
        skillDescription: 'Ataque crítico garantido',
        skillDamage: 450,
        skillCooldown: 2,
        imageUrl: 'https://example.com/assassin.jpg'
      },

      // 4 Estrelas
      {
        name: 'Cavaleiro de Ferro',
        rarity: 4,
        element: 'Earth',
        characterClass: 'Warrior',
        baseHp: 1300,
        baseAttack: 200,
        baseDefense: 200,
        baseSpeed: 80,
        skillName: 'Escudo Adamantino',
        skillDescription: 'Aumenta defesa da equipe',
        skillDamage: 250,
        skillCooldown: 3,
        imageUrl: 'https://example.com/knight.jpg'
      },
      {
        name: 'Curandeira Élfica',
        rarity: 4,
        element: 'Water',
        characterClass: 'Mage',
        baseHp: 900,
        baseAttack: 150,
        baseDefense: 120,
        baseSpeed: 110,
        skillName: 'Cura Divina',
        skillDescription: 'Restaura HP de toda a equipe',
        skillDamage: 0,
        skillCooldown: 2,
        imageUrl: 'https://example.com/healer.jpg'
      },
      {
        name: 'Arqueiro Élfico',
        rarity: 4,
        element: 'Air',
        characterClass: 'Archer',
        baseHp: 1000,
        baseAttack: 250,
        baseDefense: 90,
        baseSpeed: 150,
        skillName: 'Chuva de Flechas',
        skillDescription: 'Múltiplos ataques rápidos',
        skillDamage: 180,
        skillCooldown: 2,
        imageUrl: 'https://example.com/archer.jpg'
      },

      // 3 Estrelas
      {
        name: 'Guerreiro Novato',
        rarity: 3,
        element: 'Fire',
        characterClass: 'Warrior',
        baseHp: 800,
        baseAttack: 120,
        baseDefense: 100,
        baseSpeed: 70,
        skillName: 'Golpe Forte',
        skillDescription: 'Ataque poderoso',
        skillDamage: 150,
        skillCooldown: 2,
        imageUrl: 'https://example.com/warrior.jpg'
      },
      {
        name: 'Mago Aprendiz',
        rarity: 3,
        element: 'Water',
        characterClass: 'Mage',
        baseHp: 600,
        baseAttack: 140,
        baseDefense: 60,
        baseSpeed: 90,
        skillName: 'Bola de Fogo',
        skillDescription: 'Projétil mágico',
        skillDamage: 120,
        skillCooldown: 1,
        imageUrl: 'https://example.com/apprentice.jpg'
      }
    ]
  });

  // Criar itens
  const items = await prisma.item.createMany({
    data: [
      // Consumíveis
      {
        name: 'Poção de Energia',
        type: 'consumable',
        rarity: 2,
        effect: JSON.stringify({ energy: 50 }),
        value: 100,
        description: 'Restaura 50 de energia',
        imageUrl: 'https://example.com/energy-potion.jpg'
      },
      {
        name: 'Elixir Dourado',
        type: 'consumable',
        rarity: 4,
        effect: JSON.stringify({ energy: 100, coins: 1000 }),
        value: 500,
        description: 'Restaura energia e dá moedas',
        imageUrl: 'https://example.com/golden-elixir.jpg'
      },
      {
        name: 'Gema Preciosa',
        type: 'material',
        rarity: 5,
        effect: null,
        value: 1000,
        description: 'Material raro para upgrade',
        imageUrl: 'https://example.com/gem.jpg'
      },

      // Equipamentos
      {
        name: 'Espada de Ferro',
        type: 'equipment',
        rarity: 3,
        effect: JSON.stringify({ attack: 50 }),
        value: 2000,
        description: 'Aumenta ataque em 50',
        imageUrl: 'https://example.com/sword.jpg'
      },
      {
        name: 'Armadura Mística',
        type: 'equipment',
        rarity: 4,
        effect: JSON.stringify({ defense: 80, hp: 200 }),
        value: 5000,
        description: 'Aumenta defesa e HP',
        imageUrl: 'https://example.com/armor.jpg'
      }
    ]
  });

  // Criar banner de gacha
  const banner = await prisma.gachaBanner.create({
    data: {
      name: 'Banner Inicial - Heróis Lendários',
      description: 'Chance aumentada para personagens 5 estrelas!',
      imageUrl: 'https://example.com/banner.jpg',
      isActive: true,
      startDate: new Date(),
      endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 dias
      costGems: 150,
      pityCount: 90
    }
  });

  // Buscar personagens e itens criados
  const allCharacters = await prisma.character.findMany();
  const allItems = await prisma.item.findMany();

  // Dar alguns personagens e itens para o usuário de teste
  console.log('🎁 Adicionando itens iniciais para o usuário de teste...');
  
  // Adicionar 3 personagens aleatórios
  const randomCharacters = allCharacters.slice(0, 3);
  for (const char of randomCharacters) {
    await prisma.playerCharacter.create({
      data: {
        playerId: testUser.player!.id,
        characterId: char.id,
        level: Math.floor(Math.random() * 10) + 1,
        exp: Math.floor(Math.random() * 1000),
        hp: char.baseHp,
        attack: char.baseAttack,
        defense: char.baseDefense,
        speed: char.baseSpeed,
        isInTeam: randomCharacters.indexOf(char) < 2 // Primeiros 2 na equipe
      }
    });
  }

  // Adicionar alguns itens
  const randomItems = allItems.slice(0, 2);
  for (const item of randomItems) {
    await prisma.playerItem.create({
      data: {
        playerId: testUser.player!.id,
        itemId: item.id,
        quantity: Math.floor(Math.random() * 5) + 1
      }
    });
  }

  // Criar rates do gacha
  const gachaRates = [];

  // Rates para personagens 5*
  const fiveStarChars = allCharacters.filter((c: any) => c.rarity === 5);
  for (const char of fiveStarChars) {
    gachaRates.push({
      bannerId: banner.id,
      itemType: 'character',
      itemId: char.id,
      rate: 0.5, // 0.5% cada
      isPity: false
    });
  }

  // Rates para personagens 4*
  const fourStarChars = allCharacters.filter((c: any) => c.rarity === 4);
  for (const char of fourStarChars) {
    gachaRates.push({
      bannerId: banner.id,
      itemType: 'character',
      itemId: char.id,
      rate: 3.0, // 3% cada
      isPity: false
    });
  }

  // Rates para personagens 3*
  const threeStarChars = allCharacters.filter((c: any) => c.rarity === 3);
  for (const char of threeStarChars) {
    gachaRates.push({
      bannerId: banner.id,
      itemType: 'character',
      itemId: char.id,
      rate: 15.0, // 15% cada
      isPity: false
    });
  }

  // Rates para itens
  for (const item of allItems) {
    let rate = 0;
    switch (item.rarity) {
      case 5: rate = 1.0; break;
      case 4: rate = 5.0; break;
      case 3: rate = 10.0; break;
      case 2: rate = 20.0; break;
      default: rate = 25.0; break;
    }
    
    gachaRates.push({
      bannerId: banner.id,
      itemType: 'item',
      itemId: item.id,
      rate,
      isPity: false
    });
  }

  // Criar rates em lotes menores para evitar problemas
  console.log(`📦 Criando ${gachaRates.length} rates de gacha...`);
  
  for (let i = 0; i < gachaRates.length; i += 10) {
    const batch = gachaRates.slice(i, i + 10);
    await prisma.gachaRate.createMany({
      data: batch
    });
    console.log(`   ✅ Lote ${Math.floor(i/10) + 1}/${Math.ceil(gachaRates.length/10)} criado`);
  }

  console.log('✅ Seed concluído com sucesso!');
  console.log(`📊 Criados: ${allCharacters.length} personagens, ${allItems.length} itens`);
  console.log(`🎲 Banner criado com ${gachaRates.length} rates`);
}

main()
  .catch((e) => {
    console.error('❌ Erro no seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });