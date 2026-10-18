export interface AdrEntry {
  id: string;
  title: string;
  area: string;
  status: 'Accepted';
  context: string;
  decision: string;
  consequences: string;
}

export interface FaqEntry {
  id: string;
  category: 'Performance & SLA' | 'Arquitetura & Dados' | 'Seguranca & 4-Eyes' | 'Operacao & Observabilidade';
  question: string;
  answer: string;
}

export interface LatencyBudgetStage {
  stage: string;
  path: 'SINCRONO' | 'ASSINCRONO';
  target: string;
  mechanism: string;
}

export interface CodeSnippet {
  id: string;
  title: string;
  subtitle: string;
  language: string;
  code: string;
}

export const YGGDRASIL_ADRS: AdrEntry[] = [
  {
    id: 'ADR-001',
    title: 'Motor yggdrasil-core Zero-Framework em Java 25',
    area: 'Core / Runtime',
    status: 'Accepted',
    context: 'Motores de decisao precisam rodar tanto como sidecar Docker quanto como biblioteca embarcada de baixa latencia sem herdar Spring ou drivers JDBC.',
    decision: 'Isolar todo o motor, profiling, validacao, diff semantico e simulacao em yggdrasil-core (Java 25 + Jackson 3 apenas), com CompiledRevision pre-compilada e Cucumber BDD em scope=test.',
    consequences: 'Avaliacao em microssegundos, reutilizacao embarcada imediata e testes BDD rapidos; requer injecao explicita das portas EventStore e ReferenceListProvider no backend.',
  },
  {
    id: 'ADR-002',
    title: 'Arquitetura DDD em Camadas sem Tipos Aninhados',
    area: 'Arquitetura',
    status: 'Accepted',
    context: 'Pastas com 1 arquivo e records aninhados dificultam navegacao e manutencao em projetos multi-modulo.',
    decision: 'Adotar DDD em 4 camadas no backend (domain, application, api, infrastructure) e 5 camadas no Angular (domain, application, infrastructure, ui/components, ui/pages), com 1 tipo top-level por arquivo e nomes completos sem abreviacoes.',
    consequences: 'Fronteiras claras entre dominio e infra, facilidade para dividir em 3 repositorios (Core, Backend, Frontend) e contratos autoexplicativos.',
  },
  {
    id: 'ADR-003',
    title: 'Persistencia Plugavel: SQLite (Liquibase) e MongoDB',
    area: 'Dados',
    status: 'Accepted',
    context: 'O sidecar precisa subir sem dependencias externas locais, mas tambem escalar em cluster multi-replica com banco compartilhado.',
    decision: 'Implementar todas as portas *Store com paridade total entre SQLite (JdbcClient/JdbcTemplate + Liquibase YAML) e MongoDB (mongodb-driver-sync), selecionavel por YGGDRASIL_DATABASE_PROVIDER.',
    consequences: 'Boot local instantaneo com SQLite e migracao para MongoDB por variavel de ambiente; toda nova entidade exige store duplo e changelog Liquibase.',
  },
  {
    id: 'ADR-004',
    title: 'Profiling Hibrido em RAM + Replicacao via Redis Streams',
    area: 'Profiling / Cluster',
    status: 'Accepted',
    context: 'Counters e Precedents exigem leitura sub-milissegundo, mas clusters multi-replica precisam compartilhar eventos recentes entre nos.',
    decision: 'HybridEventStore le sempre do InMemoryEventStore (indices compostos + RetentionPolicy + findBatch coalescido) e replica eventos em tempo real via Redis Streams (XADD/XREAD BLOCK) ignorando o proprio originNodeId.',
    consequences: 'Leitura de profiling em microssegundos em cluster e zero dependencia de Redis em modo single-node (NoOpEventReplicationBridge).',
  },
  {
    id: 'ADR-005',
    title: 'Cache em Duas Camadas (L1 JVM + L2 SQLite/Redis/Memory)',
    area: 'Performance / Cache',
    status: 'Accepted',
    context: 'Recompilar revisoes ou consultar listas e API Keys no disco a cada requisicao degrada p99.',
    decision: 'L1 lock-free (ConcurrentHashMap) para Champions compilados, Listas de Referencia O(1) e API Keys + L2 plugavel (SQLite, Redis com Pub/Sub de invalidacao L1, ou Memory).',
    consequences: 'Hit ratio proximo de 100% no hot path e propagacao imediata de promocoes/rollbacks em cluster.',
  },
  {
    id: 'ADR-006',
    title: 'Seguranca Multi-Tenant (API Keys + OIDC/JWT RBAC) e 4-Eyes',
    area: 'Seguranca / Governanca',
    status: 'Accepted',
    context: 'Ambientes financeiros exigem isolamento de runtime por tenant e segregacao de funcoes (quem cria regra nao aprova sozinho).',
    decision: 'API Keys (SHA-256) restritas ao /evaluate do proprio Mandator + OIDC/JWT (RS256 JWKS / HS256) com 4 papeis (VIEWER, AUTHOR, APPROVER, ADMIN) + fluxo 4-Eyes (PENDING_APPROVAL) bloqueando auto-aprovacao com 403.',
    consequences: 'Compliance pronta para producao e modo dev (YGGDRASIL_SECURITY_ENABLED=false) com seletor de ator para testes locais.',
  },
  {
    id: 'ADR-007',
    title: 'Observabilidade Nativa via OpenTelemetry OTLP e Grafana LGTM',
    area: 'Observabilidade',
    status: 'Accepted',
    context: 'Operar decisoes em tempo real exige visibilidade unificada de metricas, traces, logs e desempenho por regra.',
    decision: 'Spring Boot 4 OpenTelemetry OTLP -> grafana/otel-lgtm com 3 dashboards pre-provisionados (APM RED/Apdex, Engine Overview, JVM/Traces) + coletor lock-free interno em /api/v1/observability/overview.',
    consequences: 'APM completo pronto no docker compose sem vendor lock-in.',
  },
  {
    id: 'ADR-008',
    title: 'Write-Behind Assincrono e Virtual Threads para SLA < 1s',
    area: 'Performance / SLA',
    status: 'Accepted',
    context: 'Escritas sincronas de evento e auditoria em disco durante /evaluate introduzem locks no SQLite e picos de latencia.',
    decision: 'Atualizar RAM primeiro e descarregar events + evaluation_audit em lotes assincronos via Virtual Thread (JdbcTemplate.batchUpdate / Mongo bulkWrite), com fallback de backpressure, drain no shutdown e headers X-Yggdrasil-Sla-Status.',
    consequences: 'Latencia p99 tipica abaixo de 25 ms (folga de 40x+ sobre o SLA de 1s) mantendo opcao sincrona configuravel.',
  },
  {
    id: 'ADR-009',
    title: 'Live Shadow Challenger e Diff Semantico Pre-Go-Live',
    area: 'Governanca / Qualidade',
    status: 'Accepted',
    context: 'Promover regras sem medir impacto em trafego real gera risco de falsos positivos em massa.',
    decision: 'Combinar ModelRevisionDiffer (diff por ID semantico + impacto de indices/listas) com ShadowDeploymentService (execucao assincrona em Virtual Thread com amostragem 1-100% e metrica de divergencia).',
    consequences: 'Go-live previsivel e auditavel sem qualquer impacto na decisao live do Champion.',
  },
  {
    id: 'ADR-010',
    title: 'Webhooks Assincronos com Outbox Duravel, HMAC-SHA256 e DLQ',
    area: 'Integracao / Resiliencia',
    status: 'Accepted',
    context: 'Notificar sistemas antifraude sincronamente acoplaria timeouts externos ao SLA < 1s do motor.',
    decision: 'Gravar notificacoes filtradas por decisao na tabela/colecao webhook_outbox e despachar em Virtual Threads com assinatura X-Yggdrasil-Signature-256, backoff exponencial, Dead Letter Queue e reenvio manual.',
    consequences: 'Entrega at-least-once segura e desacoplamento total do tempo de resposta do /evaluate.',
  },
];

export const YGGDRASIL_LATENCY_BUDGET: LatencyBudgetStage[] = [
  { stage: '1. Parse HTTP + Jackson 3', path: 'SINCRONO', target: '< 1.0 ms', mechanism: 'Virtual Threads + desserializacao direta' },
  { stage: '2. Validacao X-API-Key', path: 'SINCRONO', target: '< 0.1 ms', mechanism: 'Cache L1 SHA-256 em RAM + touchLastUsed assincrono' },
  { stage: '3. Lookup CompiledRevision', path: 'SINCRONO', target: '< 0.05 ms', mechanism: 'ConcurrentHashMap L1 pre-aquecido no boot' },
  { stage: '4. Profiling (Counters & Precedents)', path: 'SINCRONO', target: '< 1.5 ms', mechanism: 'InMemoryEventStore indexado + chamada unica findBatch' },
  { stage: '5. Regras + Final Rules', path: 'SINCRONO', target: '< 1.0 ms', mechanism: 'Regras pre-ordenadas, caminhos parseados e listas O(1)' },
  { stage: '6. Atualizacao RAM + Enfileiramento', path: 'SINCRONO', target: '< 0.3 ms', mechanism: 'hotMemoryStore.record + ArrayBlockingQueue.offer' },
  { stage: '7. Persistencia em Disco (events/audit)', path: 'ASSINCRONO', target: 'Fora do SLA', mechanism: 'AsyncWriteBehindPersistencePipeline (batch 25ms)' },
  { stage: '8. Redis Streams + Shadow + Webhooks', path: 'ASSINCRONO', target: 'Fora do SLA', mechanism: 'Virtual Threads dedicadas + Transactional Outbox' },
];

export const YGGDRASIL_FAQS: FaqEntry[] = [
  {
    id: 'faq-sla',
    category: 'Performance & SLA',
    question: 'Como o Yggdrasil garante que toda transacao responda em menos de 1 segundo?',
    answer: 'Todo o caminho sincrono do /evaluate roda em memoria: API Key validada em cache L1, revisao pre-compilada em CompiledRevisionCache, Counters/Precedents lidos em indices compostos na RAM via findBatch unico, e persistencia de eventos/auditoria descarregada em lotes assincronos (Write-Behind) em Virtual Threads. Cada resposta ainda retorna X-Yggdrasil-Latency-Us e X-Yggdrasil-Sla-Status.',
  },
  {
    id: 'faq-trace',
    category: 'Performance & SLA',
    question: 'Qual TraceLevel devo usar em producao vs no Playground?',
    answer: 'No Playground o backend usa TraceLevel.FULL automaticamente para montar o diagrama BPMN detalhado. Em producao de alta vazao, prefira traceLevel=MATCHED_ONLY (equilibrio ideal para auditoria de alertas) ou traceLevel=NONE para latencia minima e menor pressao de GC.',
  },
  {
    id: 'faq-writebehind',
    category: 'Performance & SLA',
    question: 'Posso perder eventos com o Write-Behind assincrono ativado?',
    answer: 'Em operacao normal e shutdown gracioso, nao: se a fila encher ocorre fallback sincrono imediato (backpressure) e o @PreDestroy drena toda a fila antes de parar. Apenas um crash abrupto (SIGKILL) poderia perder ate ~25ms de eventos nao drenados. Se precisar de durabilidade sincrona por chamada, defina YGGDRASIL_ASYNC_WRITE_BEHIND=false.',
  },
  {
    id: 'faq-db',
    category: 'Arquitetura & Dados',
    question: 'Quando usar SQLite vs MongoDB + Redis?',
    answer: 'Use SQLite + Cache SQLite (padrao) para desenvolvimento, homologacao, POCs e sidecars de instancia unica (zero infraestrutura extra, migracoes automaticas via Liquibase). Use MongoDB + Redis + YGGDRASIL_REDIS_EVENT_REPLICATION=true para clusters multi-replica de alta disponibilidade.',
  },
  {
    id: 'faq-cluster',
    category: 'Arquitetura & Dados',
    question: 'Como os Counters em memoria ficam sincronizados entre varias replicas?',
    answer: 'Ative YGGDRASIL_REDIS_EVENT_REPLICATION=true. Cada replica publica novos eventos em um Redis Stream (XADD com MAXLEN aproximado) e mantem uma Virtual Thread consumindo eventos de nos pares (XREAD BLOCK), ignorando o proprio originNodeId e atualizando sua RAM local em milissegundos.',
  },
  {
    id: 'faq-4eyes',
    category: 'Seguranca & 4-Eyes',
    question: 'Como funciona a governanca 4-Eyes (Dupla Aprovacao) e como testar localmente?',
    answer: 'Ative "Dupla Aprovação (4-Eyes)" na tela de Mandators. Em Modelos & Editor, um autor (ex.: test-author no seletor de personas da barra superior em ambiente de teste) solicita a promoção (status PENDING_APPROVAL). Se tentar aprovar a própria solicitação, recebe 403 Forbidden. Troque para test-approver e aprove com segurança.',
  },
  {
    id: 'faq-apikey',
    category: 'Seguranca & 4-Eyes',
    question: 'Qual a diferenca entre X-API-Key e Bearer JWT?',
    answer: 'X-API-Key e voltada para integracao maquina-a-maquina em tempo real: da acesso exclusivamente ao /evaluate de um unico Mandator e fica em cache L1. Bearer JWT (OIDC/JWKS RS256 ou HS256) e voltado para usuarios humanos e pipelines CI/CD com papeis VIEWER, AUTHOR, APPROVER e ADMIN.',
  },
  {
    id: 'faq-webhook',
    category: 'Seguranca & 4-Eyes',
    question: 'Como validar a autenticidade de um Webhook enviado pelo Yggdrasil?',
    answer: 'Configure um signingSecret na assinatura do webhook. O Yggdrasil enviara o header X-Yggdrasil-Signature-256 no formato "sha256=<hex>". No seu receptor, calcule HMAC-SHA256 usando o segredo e o corpo bruto da requisicao e compare em tempo constante.',
  },
  {
    id: 'faq-shadow',
    category: 'Operacao & Observabilidade',
    question: 'O Live Shadow Challenger afeta os Counters ou o tempo de resposta da transacao?',
    answer: 'Nao. O Shadow roda em uma Virtual Thread separada depois da decisao do Champion, com recordEvent=false e TraceLevel.NONE. Ele nunca grava no EventStore, nunca dispara webhooks e nunca atrasa a resposta HTTP.',
  },
  {
    id: 'faq-bpmn',
    category: 'Operacao & Observabilidade',
    question: 'Onde vejo o diagrama BPMN de uma transacao que ja aconteceu em producao?',
    answer: 'No Dashboard, role ate "Auditoria Persistida" e clique em "Ver BPMN" em qualquer registro com trace gravado (controlado por YGGDRASIL_AUDIT_TRACE_POLICY: ALWAYS ou ALERTS_ONLY). Tambem esta disponivel em tempo real no Playground.',
  },
  {
    id: 'faq-lgtm',
    category: 'Operacao & Observabilidade',
    question: 'Como acessar o APM no Grafana LGTM?',
    answer: 'Ao subir com docker compose up -d, abra http://localhost:3000. O Grafana abre automaticamente no painel "Yggdrasil APM (RED & Apdex)" sem login local, ja correlacionando metricas Prometheus, traces distribuídos no Tempo e logs no Loki.',
  },
  {
    id: 'faq-core',
    category: 'Arquitetura & Dados',
    question: 'Posso usar apenas o yggdrasil-core como biblioteca Maven na minha aplicacao Java?',
    answer: 'Sim. O modulo core nao depende de Spring, banco de dados ou servidor HTTP. Basta adicionar a dependencia dev.yggdrasil:yggdrasil-core (Java 25), instanciar RuleEngine.builder().build() e avaliar ModelRevision compilada diretamente na JVM.',
  },
];

export const YGGDRASIL_SNIPPETS: CodeSnippet[] = [
  {
    id: 'snip-eval',
    title: 'Avaliar Transacao em Tempo Real (SLA < 1s)',
    subtitle: 'Retorna decisao, score, reasonCodes e headers X-Yggdrasil-Latency-Us / X-Yggdrasil-Sla-Status',
    language: 'bash',
    code: `curl -i -X POST "http://localhost:8080/api/v1/mandators/banco-x/evaluate/payments.fraud?recordEvent=true&traceLevel=MATCHED_ONLY" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ygg_sua_chave_aqui" \\
  -d '{
    "eventId": "tx-2026-0001",
    "facts": {
      "amount": 4850.00,
      "channel": "PIX",
      "card": { "id": "card-42", "bin": "411111" },
      "merchant": { "country": "BR", "mcc": "5411" }
    }
  }'`,
  },
  {
    id: 'snip-cluster',
    title: 'Subir em Modo Cluster (MongoDB + Redis Streams + LGTM)',
    subtitle: 'Escala horizontal com replicacao de Counters em RAM e invalidacao L1 via Pub/Sub',
    language: 'bash',
    code: `YGGDRASIL_DATABASE_PROVIDER=MONGODB \\
YGGDRASIL_CACHE_PROVIDER=REDIS \\
YGGDRASIL_REDIS_EVENT_REPLICATION=true \\
YGGDRASIL_SECURITY_ENABLED=true \\
docker compose --profile mongodb --profile redis up -d`,
  },
  {
    id: 'snip-core',
    title: 'Usar yggdrasil-core Embarcado em Java 25',
    subtitle: 'Zero Spring, compilacao previa e avaliacao em microssegundos',
    language: 'java',
    code: `RuleEngine engine = RuleEngine.builder().build();
CompiledRevision compiled = engine.compile(modelRevision);

EventRecord event = new EventRecord(
    "tx-99", "banco-x", Instant.now(),
    Map.of("amount", 4850.0, "channel", "PIX"), null
);

EvaluationResult result = engine.evaluate(compiled, event, EvaluationOptions.defaults());
System.out.println(result.decision() + " | score=" + result.score());`,
  },
];
