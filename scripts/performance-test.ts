import { performance } from 'perf_hooks';

interface TestResult {
  endpoint: string;
  cached: boolean;
  responseTime: number;
  status: number;
}

class PerformanceTest {
  private baseUrl: string;
  private authToken: string = '';
  private results: TestResult[] = [];

  constructor(baseUrl: string = 'http://localhost:3000/api') {
    this.baseUrl = baseUrl;
  }

  async login(): Promise<void> {
    try {
      const response = await fetch(`${this.baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'test@example.com',
          password: 'password123'
        })
      });

      if (response.ok) {
        const data = await response.json() as any;
        this.authToken = data.token;
        console.log('✅ Login realizado com sucesso');
      } else {
        const errorData = await response.text();
        console.log(`⚠️  Login falhou (${response.status}): ${errorData}`);
        console.log('⚠️  Continuando sem autenticação...');
      }
    } catch (error) {
      console.log(`⚠️  Erro no login: ${error}`);
      console.log('⚠️  Continuando sem autenticação...');
    }
  }

  async testEndpoint(endpoint: string, name: string): Promise<TestResult> {
    const headers: any = { 'Content-Type': 'application/json' };
    if (this.authToken) {
      headers['Authorization'] = `Bearer ${this.authToken}`;
    }

    const start = performance.now();
    
    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, { headers });
      const end = performance.now();
      
      const result: TestResult = {
        endpoint: name,
        cached: false, // Será determinado pela análise dos tempos
        responseTime: end - start,
        status: response.status
      };

      return result;
    } catch (error) {
      const end = performance.now();
      return {
        endpoint: name,
        cached: false,
        responseTime: end - start,
        status: 500
      };
    }
  }

  async runTest(endpoint: string, name: string, iterations: number = 5): Promise<void> {
    console.log(`\n🧪 Testando: ${name}`);
    console.log('─'.repeat(50));

    const results: TestResult[] = [];

    for (let i = 0; i < iterations; i++) {
      const result = await this.testEndpoint(endpoint, name);
      results.push(result);
      
      const status = result.status === 200 ? '✅' : result.status === 401 ? '🔐' : '❌';
      console.log(`${status} Tentativa ${i + 1}: ${result.responseTime.toFixed(2)}ms`);
      
      // Pequena pausa entre requests
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    // Análise dos resultados
    const successful = results.filter(r => r.status === 200);
    if (successful.length > 0) {
      const times = successful.map(r => r.responseTime);
      const avg = times.reduce((a, b) => a + b, 0) / times.length;
      const min = Math.min(...times);
      const max = Math.max(...times);

      console.log(`\n📊 Estatísticas para ${name}:`);
      console.log(`   Média: ${avg.toFixed(2)}ms`);
      console.log(`   Mínimo: ${min.toFixed(2)}ms`);
      console.log(`   Máximo: ${max.toFixed(2)}ms`);
      console.log(`   Taxa de sucesso: ${successful.length}/${iterations}`);

      // Determinar se provavelmente está sendo cacheado
      // Se a primeira requisição for significativamente mais lenta
      if (times.length > 1 && times[0] > avg * 1.5) {
        console.log(`   🔴 Provavelmente cacheado (primeira req: ${times[0].toFixed(2)}ms)`);
      }

      this.results.push(...successful);
    }
  }

  async runAllTests(): Promise<void> {
    console.log('🚀 Iniciando testes de performance do backend\n');
    
    // Aguardar o servidor estar pronto
    await this.waitForServer();
    
    await this.login();

    // Testes que não precisam de auth
    await this.runTest('/characters', 'Listar todos os personagens');
    
    if (this.authToken) {
      // Testes que precisam de auth
      await this.runTest('/player/profile', 'Perfil do jogador');
      await this.runTest('/characters/my-characters', 'Meus personagens');
      await this.runTest('/player/team', 'Equipe atual');
      await this.runTest('/gacha/banners', 'Banners de gacha');
      await this.runTest('/items/inventory', 'Inventário');
    } else {
      console.log('\n⚠️  Pulando testes autenticados (sem token)');
    }

    this.generateReport();
  }

  async waitForServer(): Promise<void> {
    console.log('⏳ Aguardando servidor estar pronto...');
    let attempts = 0;
    const maxAttempts = 10;
    
    while (attempts < maxAttempts) {
      try {
        const response = await fetch(`${this.baseUrl.replace('/api', '')}/health`);
        if (response.ok) {
          console.log('✅ Servidor está pronto!\n');
          return;
        }
      } catch (error) {
        // Servidor ainda não está pronto
      }
      
      attempts++;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    console.log('⚠️  Servidor pode não estar pronto, continuando mesmo assim...\n');
  }

  generateReport(): void {
    console.log('\n' + '='.repeat(60));
    console.log('📈 RELATÓRIO FINAL DE PERFORMANCE');
    console.log('='.repeat(60));

    if (this.results.length === 0) {
      console.log('❌ Nenhum teste bem-sucedido foi executado');
      return;
    }

    const totalAvg = this.results.reduce((sum, r) => sum + r.responseTime, 0) / this.results.length;
    const fastestEndpoint = this.results.reduce((min, r) => r.responseTime < min.responseTime ? r : min);
    const slowestEndpoint = this.results.reduce((max, r) => r.responseTime > max.responseTime ? r : max);

    console.log(`\n⚡ Tempo médio geral: ${totalAvg.toFixed(2)}ms`);
    console.log(`🏆 Endpoint mais rápido: ${fastestEndpoint.endpoint} (${fastestEndpoint.responseTime.toFixed(2)}ms)`);
    console.log(`🐌 Endpoint mais lento: ${slowestEndpoint.endpoint} (${slowestEndpoint.responseTime.toFixed(2)}ms)`);

    // Benchmark esperado
    console.log('\n📋 Benchmarks esperados com Redis:');
    console.log('   • Dados em cache: < 50ms');
    console.log('   • Primeira consulta: < 200ms');
    console.log('   • Consultas subsequentes: < 30ms');

    // Dicas de otimização
    console.log('\n💡 Dicas de otimização:');
    if (totalAvg > 100) {
      console.log('   • Verifique se o Redis está rodando');
      console.log('   • Confira a configuração de TTL do cache');
      console.log('   • Considere otimizar queries do Prisma');
    } else {
      console.log('   • Performance está boa! 🎉');
    }

    console.log('\n🔄 Para limpar cache e testar novamente:');
    console.log('   docker exec -it gacha-redis redis-cli FLUSHALL');
  }
}

// Executar testes se for chamado diretamente
if (require.main === module) {
  const tester = new PerformanceTest();
  tester.runAllTests().catch(console.error);
}

export default PerformanceTest;