# 🚀 Quick Start - Gacha Game Backend

## 1. Instalação Rápida

```bash
# 1. Instalar dependências
npm install

# 2. Iniciar Redis
npm run redis:start

# 3. Configurar banco
npm run prisma:migrate
npm run prisma:seed

# 4. Iniciar servidor
npm run dev
```

## 2. Verificar se está funcionando

```bash
# Health check
curl http://localhost:3000/health

# Ver dados do banco
npm run prisma:studio
```

## 3. Testar Performance

```bash
# Teste de performance (opcional)
npm run test:performance

# Limpar cache para testar novamente
npm run cache:clear
```

## 4. Endpoints principais

### Registrar usuário:
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","username":"testuser","password":"password123"}'
```

### Login:
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'
```

### Listar personagens (use o token do login):
```bash
curl -X GET http://localhost:3000/api/characters \
  -H "Authorization: Bearer SEU_TOKEN_AQUI"
```

### Pull no gacha:
```bash
curl -X POST http://localhost:3000/api/gacha/pull/BANNER_ID \
  -H "Authorization: Bearer SEU_TOKEN_AQUI" \
  -H "Content-Type: application/json" \
  -d '{"quantity":1}'
```

## 5. Integração com Unity

No Unity, use UnityWebRequest:

```csharp
string token = "seu_jwt_token";
UnityWebRequest request = UnityWebRequest.Get("http://localhost:3000/api/player/profile");
request.SetRequestHeader("Authorization", "Bearer " + token);
yield return request.SendWebRequest();

if (request.result == UnityWebRequest.Result.Success) {
    Debug.Log(request.downloadHandler.text);
}
```

## 6. Estrutura de resposta

Todas as respostas seguem o padrão:

```json
// Sucesso
{
  "message": "Operação realizada com sucesso",
  "data": { ... }
}

// Erro
{
  "error": "Descrição do erro"
}
```

## 7. Próximos passos

1. ✅ Configure seu Unity para consumir as APIs
2. ✅ Teste o sistema de gacha
3. ✅ Implemente batalhas
4. ✅ Customize personagens e itens
5. ✅ Deploy em produção

## 8. Troubleshooting

**Redis não conecta:**
```bash
docker ps  # Verificar se Redis está rodando
docker logs gacha-redis  # Ver logs do Redis
```

**Banco não migra:**
```bash
rm -rf prisma/migrations/  # Resetar migrations
npm run prisma:migrate
```

**Performance ruim:**
```bash
npm run cache:clear  # Limpar cache
npm run test:performance  # Testar novamente
```

## 9. Comandos úteis

```bash
# Parar todos os containers
npm run redis:stop

# Ver logs do servidor
npm run dev

# Monitorar Redis
docker exec -it gacha-redis redis-cli MONITOR

# Backup do banco
cp prisma/dev.db prisma/backup.db
```

---

🎮 **Divirta-se desenvolvendo seu jogo de gacha!**