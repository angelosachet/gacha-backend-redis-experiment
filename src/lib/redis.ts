import Redis from 'ioredis';

class RedisClient {
  private redis: Redis;
  
  constructor() {
    this.redis = new Redis({
      host: process.env.REDIS_URL?.replace('redis://', '').split(':')[0] || 'localhost',
      port: parseInt(process.env.REDIS_URL?.split(':')[2] || '6379'),
      password: process.env.REDIS_PASSWORD || undefined,
      db: parseInt(process.env.REDIS_DB || '0'),
      enableReadyCheck: false,
      maxRetriesPerRequest: null,
    });

    this.redis.on('connect', () => {
      console.log('🔴 Redis conectado');
    });

    this.redis.on('error', (err) => {
      console.error('❌ Erro no Redis:', err);
    });
  }

  // Cache básico
  async set(key: string, value: any, ttl?: number): Promise<void> {
    const stringValue = typeof value === 'string' ? value : JSON.stringify(value);
    if (ttl) {
      await this.redis.setex(key, ttl, stringValue);
    } else {
      await this.redis.set(key, stringValue);
    }
  }

  async get(key: string): Promise<any> {
    const value = await this.redis.get(key);
    if (!value) return null;
    
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }

  async del(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async exists(key: string): Promise<boolean> {
    return (await this.redis.exists(key)) === 1;
  }

  // Cache com padrão
  async getOrSet<T>(
    key: string, 
    fetcher: () => Promise<T>, 
    ttl: number = 3600
  ): Promise<T> {
    const cached = await this.get(key);
    if (cached) return cached;

    const fresh = await fetcher();
    await this.set(key, fresh, ttl);
    return fresh;
  }

  // Player cache
  async setPlayer(playerId: string, playerData: any): Promise<void> {
    const ttl = parseInt(process.env.CACHE_TTL_PLAYER || '3600');
    await this.set(`player:${playerId}`, playerData, ttl);
  }

  async getPlayer(playerId: string): Promise<any> {
    return this.get(`player:${playerId}`);
  }

  async invalidatePlayer(playerId: string): Promise<void> {
    await this.del(`player:${playerId}`);
    await this.del(`player:${playerId}:team`);
    await this.del(`player:${playerId}:characters`);
    await this.del(`player:${playerId}:inventory`);
  }

  // Characters cache
  async setCharacters(characters: any[]): Promise<void> {
    const ttl = parseInt(process.env.CACHE_TTL_CHARACTERS || '86400');
    await this.set('characters:all', characters, ttl);
  }

  async getCharacters(): Promise<any[]> {
    return this.get('characters:all');
  }

  // Player characters cache
  async setPlayerCharacters(playerId: string, characters: any[]): Promise<void> {
    const ttl = parseInt(process.env.CACHE_TTL_PLAYER || '3600');
    await this.set(`player:${playerId}:characters`, characters, ttl);
  }

  async getPlayerCharacters(playerId: string): Promise<any[]> {
    return this.get(`player:${playerId}:characters`);
  }

  // Team cache
  async setPlayerTeam(playerId: string, team: any[]): Promise<void> {
    const ttl = parseInt(process.env.CACHE_TTL_PLAYER || '3600');
    await this.set(`player:${playerId}:team`, team, ttl);
  }

  async getPlayerTeam(playerId: string): Promise<any[]> {
    return this.get(`player:${playerId}:team`);
  }

  // Gacha cache
  async setGachaBanners(banners: any[]): Promise<void> {
    const ttl = parseInt(process.env.CACHE_TTL_GACHA || '1800');
    await this.set('gacha:banners', banners, ttl);
  }

  async getGachaBanners(): Promise<any[]> {
    return this.get('gacha:banners');
  }

  // Rate limiting
  async checkRateLimit(identifier: string, limit: number, window: number): Promise<boolean> {
    const key = `ratelimit:${identifier}`;
    const current = await this.redis.incr(key);
    
    if (current === 1) {
      await this.redis.expire(key, window);
    }
    
    return current <= limit;
  }

  // Session management
  async setSession(token: string, userId: string, playerId: string): Promise<void> {
    const sessionData = { userId, playerId };
    const ttl = 7 * 24 * 60 * 60; // 7 dias
    await this.set(`session:${token}`, sessionData, ttl);
  }

  async getSession(token: string): Promise<any> {
    return this.get(`session:${token}`);
  }

  async invalidateSession(token: string): Promise<void> {
    await this.del(`session:${token}`);
  }

  // Leaderboards
  async updateLeaderboard(category: string, playerId: string, score: number): Promise<void> {
    await this.redis.zadd(`leaderboard:${category}`, score, playerId);
  }

  async getLeaderboard(category: string, limit: number = 10): Promise<any[]> {
    const results = await this.redis.zrevrange(`leaderboard:${category}`, 0, limit - 1, 'WITHSCORES');
    const leaderboard = [];
    
    for (let i = 0; i < results.length; i += 2) {
      leaderboard.push({
        playerId: results[i],
        score: parseInt(results[i + 1])
      });
    }
    
    return leaderboard;
  }

  // Counters
  async increment(key: string, by: number = 1): Promise<number> {
    return await this.redis.incrby(key, by);
  }

  async decrement(key: string, by: number = 1): Promise<number> {
    return await this.redis.decrby(key, by);
  }

  // Pub/Sub para eventos em tempo real
  async publish(channel: string, message: any): Promise<void> {
    await this.redis.publish(channel, JSON.stringify(message));
  }

  subscribe(channel: string, callback: (message: any) => void): void {
    const subscriber = new Redis({
      host: process.env.REDIS_URL?.replace('redis://', '').split(':')[0] || 'localhost',
      port: parseInt(process.env.REDIS_URL?.split(':')[2] || '6379'),
    });

    subscriber.subscribe(channel);
    subscriber.on('message', (receivedChannel, message) => {
      if (receivedChannel === channel) {
        try {
          callback(JSON.parse(message));
        } catch {
          callback(message);
        }
      }
    });
  }

  // Health check
  async ping(): Promise<boolean> {
    try {
      const result = await this.redis.ping();
      return result === 'PONG';
    } catch {
      return false;
    }
  }

  // Cleanup
  async disconnect(): Promise<void> {
    await this.redis.disconnect();
  }
}

export default new RedisClient();