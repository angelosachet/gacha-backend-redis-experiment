# 🎮 Gacha Game Backend

Backend completo para jogo de gacha turn-based, desenvolvido em Node.js, Express, TypeScript e Prisma.

## 🚀 Características

### 🔐 Sistema de Autenticação
- Registro e login com JWT
- Middleware de autenticação
- Validação de dados com Zod

### 👤 Sistema de Players
- Perfis de jogadores
- Sistema de níveis e experiência
- Moedas (coins) e gemas (gems)
- Sistema de energia

### 🎰 Sistema de Gacha
- Múltiplos banners com rates configuráveis
- Sistema de pity (garantia após X pulls)
- Histórico de pulls
- Suporte a personagens e itens

### 🎒 Sistema de Inventário
- Gerenciamento de personagens
- Sistema de itens consumíveis
- Equipamentos (futuro)

### ⚔️ Sistema de Batalha
- Batalhas PvE com IA
- Sistema de turnos
- Habilidades e cooldowns
- Recompensas automáticas

### 📊 Sistema de Equipes
- Configuração de equipes (até 4 personagens)
- Posicionamento estratégico

## 🛠️ Tecnologias

- **Node.js** + **Express** + **TypeScript**
- **Prisma ORM** (SQLite para desenvolvimento)
- **Redis** para cache e sessões
- **JWT** para autenticação
- **bcryptjs** para hash de senhas
- **Zod** para validação
- **Helmet** + **CORS** para segurança

## 📦 Instalação

### 1. Clonar e instalar dependências
\`\`\`bash
npm install
\`\`\`

### 2. Iniciar Redis (com Docker)
\`\`\`bash
# Iniciar apenas o Redis
docker-compose up redis -d

# OU iniciar todos os serviços (Redis + PostgreSQL + Adminer)
docker-compose up -d
\`\`\`

**Alternativa sem Docker:**
- Instale Redis localmente: https://redis.io/download
- No Windows: https://github.com/microsoftarchive/redis/releases

### 3. Configurar ambiente
\`\`\`bash
cp .env.example .env
\`\`\`

Edite o `.env` com suas configurações:
\`\`\`env
NODE_ENV=development
PORT=3000
DATABASE_URL="file:./dev.db"
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=
REDIS_DB=0
JWT_SECRET=seu-jwt-secret-muito-seguro
JWT_EXPIRES_IN=7d
DEFAULT_GEMS=1000
DEFAULT_COINS=10000
GACHA_PITY_RATE=100
CACHE_TTL_PLAYER=3600
CACHE_TTL_CHARACTERS=86400
CACHE_TTL_GACHA=1800
\`\`\`

### 4. Configurar banco de dados
\`\`\`bash
# Gerar o cliente Prisma
npm run prisma:generate

# Executar migrations
npm run prisma:migrate

# Popular banco com dados iniciais
npm run prisma:seed
\`\`\`

### 5. Executar servidor
\`\`\`bash
# Desenvolvimento (com hot reload)
npm run dev

# Produção
npm run build
npm start
\`\`\`

### 6. Verificar se tudo está funcionando
- **API Health Check**: http://localhost:3000/health
- **Prisma Studio**: `npm run prisma:studio` (http://localhost:5555)
- **Redis**: Deve estar conectado (check nos logs do servidor)

## � Sistema de Cache (Redis)

### O que é cacheado:
- **Perfis de jogadores** (3600s)
- **Personagens disponíveis** (86400s)
- **Banners de gacha** (1800s)
- **Equipes dos jogadores** (3600s)
- **Inventários** (3600s)

### Estratégias de cache:
- **Cache-aside**: Busca no cache primeiro, se não tem, busca no banco
- **Write-through**: Atualiza cache e banco simultaneamente
- **Cache invalidation**: Remove cache quando dados são modificados

### Benefícios:
- ⚡ **90%+ mais rápido** em consultas frequentes
- 🚀 **Reduz carga no banco** de dados
- 📈 **Melhor experiência** do usuário
- 🎯 **Rate limiting** eficiente
- 🏆 **Leaderboards em tempo real**

### Comandos úteis Redis:
\`\`\`bash
# Conectar ao Redis
docker exec -it gacha-redis redis-cli

# Ver todas as chaves
KEYS *

# Ver valor de uma chave
GET player:abc123

# Limpar cache específico
DEL player:abc123

# Limpar tudo (cuidado!)
FLUSHALL
\`\`\`

## 📡 API Endpoints

### 🔐 Autenticação (`/api/auth`)
\`\`\`
POST /register    # Registrar usuário
POST /login       # Login
\`\`\`

### 👤 Player (`/api/player`)
\`\`\`
GET  /profile             # Perfil do jogador
GET  /team                # Equipe atual
POST /team                # Configurar equipe
POST /regenerate-energy   # Regenerar energia
\`\`\`

### 🎰 Gacha (`/api/gacha`)
\`\`\`
GET  /banners           # Listar banners ativos
POST /pull/:bannerId    # Realizar pull
GET  /history           # Histórico de pulls
\`\`\`

### ⚔️ Batalhas (`/api/battle`)
\`\`\`
POST /start-pve         # Iniciar batalha PvE
POST /:battleId/action  # Executar ação
GET  /history           # Histórico de batalhas
\`\`\`

### 🎭 Personagens (`/api/characters`)
\`\`\`
GET  /                      # Todos os personagens
GET  /my-characters         # Personagens do player
POST /:characterId/level-up # Upar personagem
\`\`\`

### 🎒 Itens (`/api/items`)
\`\`\`
GET  /inventory      # Inventário do player
POST /use/:itemId    # Usar item consumível
\`\`\`

## 🎮 Integração com Unity

### Headers necessários
\`\`\`csharp
Authorization: Bearer <jwt_token>
Content-Type: application/json
\`\`\`

### Exemplo de requisição no Unity (C#)
\`\`\`csharp
using UnityEngine;
using UnityEngine.Networking;
using System.Collections;

public class GameAPI : MonoBehaviour 
{
    private string baseURL = "http://localhost:3000/api";
    private string authToken;

    public IEnumerator Login(string email, string password)
    {
        var loginData = new { email, password };
        string json = JsonUtility.ToJson(loginData);
        
        using (UnityWebRequest request = UnityWebRequest.PostWwwForm(baseURL + "/auth/login", ""))
        {
            byte[] bodyRaw = System.Text.Encoding.UTF8.GetBytes(json);
            request.uploadHandler = new UploadHandlerRaw(bodyRaw);
            request.SetRequestHeader("Content-Type", "application/json");
            
            yield return request.SendWebRequest();
            
            if (request.result == UnityWebRequest.Result.Success)
            {
                var response = JsonUtility.FromJson<LoginResponse>(request.downloadHandler.text);
                authToken = response.token;
                Debug.Log("Login realizado com sucesso!");
            }
        }
    }

    public IEnumerator GetPlayerProfile()
    {
        using (UnityWebRequest request = UnityWebRequest.Get(baseURL + "/player/profile"))
        {
            request.SetRequestHeader("Authorization", "Bearer " + authToken);
            yield return request.SendWebRequest();
            
            if (request.result == UnityWebRequest.Result.Success)
            {
                Debug.Log("Profile: " + request.downloadHandler.text);
            }
        }
    }
}

[System.Serializable]
public class LoginResponse
{
    public string token;
    public string message;
}
\`\`\`

## 🗄️ Estrutura do Banco

### Principais Tabelas
- **users** - Dados de autenticação
- **players** - Perfis de jogadores
- **characters** - Catálogo de personagens
- **player_characters** - Personagens dos jogadores
- **items** - Catálogo de itens
- **player_items** - Inventário dos jogadores
- **gacha_banners** - Banners de gacha
- **gacha_rates** - Probabilidades do gacha
- **gacha_pulls** - Histórico de pulls
- **battles** - Batalhas realizadas
- **battle_actions** - Ações nas batalhas

## 🔧 Scripts Úteis

\`\`\`bash
# Ver banco no navegador
npm run prisma:studio

# Reset do banco
npm run prisma:migrate reset

# Nova migration
npx prisma migrate dev --name nome_da_migration

# Deploy em produção
npm run prisma:deploy
\`\`\`

## 🚀 Deploy

### Heroku
1. Configure PostgreSQL addon
2. Configure variáveis de ambiente
3. Execute migrations no deploy

### Docker
\`\`\`dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
RUN npx prisma generate
EXPOSE 3000
CMD ["npm", "start"]
\`\`\`

## 📈 Próximos Passos

- [ ] Sistema PvP
- [ ] Guilds/Clãs
- [ ] Eventos temporários
- [ ] Sistema de amizades
- [ ] Chat em tempo real
- [ ] Rankings globais
- [ ] Sistema de achievements
- [ ] Marketplace de itens

## 🤝 Contribuição

1. Fork o projeto
2. Crie sua feature branch (`git checkout -b feature/nova-feature`)
3. Commit suas mudanças (`git commit -am 'Adiciona nova feature'`)
4. Push para a branch (`git push origin feature/nova-feature`)
5. Abra um Pull Request

## 📄 Licença

Este projeto está sob a licença MIT. Veja o arquivo [LICENSE](LICENSE) para mais detalhes.