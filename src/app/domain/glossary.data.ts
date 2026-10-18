export type GlossaryTermId =
  | 'mandator'
  | 'decisionTree'
  | 'championChallenger'
  | 'dualControl'
  | 'liveShadow'
  | 'counters'
  | 'precedents'
  | 'finalRules'
  | 'referenceLists'
  | 'webhooksOutbox'
  | 'simulation'
  | 'catchRate'
  | 'facets'
  | 'bpmn'
  | 'inlineSandbox'
  | 'prometheusScrape';

export interface GlossaryEntry {
  title: string;
  summary: string;
  example?: string;
}

export const DOMAIN_GLOSSARY: Record<GlossaryTermId, GlossaryEntry> = {
  mandator: {
    title: 'O que é um Mandator?',
    summary:
      'É um domínio (tenant) totalmente isolado dentro do motor. Cada Mandator tem suas próprias árvores de decisão, listas restritivas, histórico de eventos, API Keys, Webhooks e regras de aprovação.',
    example: 'Ex.: "banco-pix-demo" para antifraude PIX e "cards-br" para cartões de crédito.',
  },
  decisionTree: {
    title: 'O que é uma Árvore / Modelo de Decisão?',
    summary:
      'É o conjunto versionado de atributos, indicadores de profiling, regras de pontuação e decisões finais que o motor avalia em tempo real para cada transação recebida.',
    example: 'Ex.: modelo "pix.fraud" com v1 em produção (Champion) e v2 em edição (Challenger).',
  },
  championChallenger: {
    title: 'Champion vs. Challenger',
    summary:
      'O Champion é a versão imutável que responde ao tráfego real de produção. O Challenger é um rascunho editável onde você altera regras, simula contra o histórico e só promove quando estiver validado.',
    example: 'Ao promover um Challenger, o Champion anterior é arquivado automaticamente e pode receber rollback em 1 clique.',
  },
  dualControl: {
    title: 'Aprovação 4-Olhos (Dual-Control)',
    summary:
      'Regra de governança bancária: quem cria ou edita uma revisão (Autor) não pode aprovar a ida para produção. Um segundo usuário diferente (Aprovador) precisa revisar o Diff e aprovar.',
    example: 'O usuário Autor (ex.: test-author) solicita o Go-Live da v2; apenas um segundo Aprovador (ex.: test-approver) consegue efetivar a promoção.',
  },
  liveShadow: {
    title: 'Live Shadow Challenger',
    summary:
      'Espelha uma porcentagem (1% a 100%) das transações reais de produção para testar um Challenger em paralelo, sem afetar a decisão devolvida ao cliente. Permite comparar divergências em tráfego real.',
    example: 'Ex.: espelhar 20% do tráfego PIX na v2 para confirmar que a taxa de bloqueio não dispara antes do Go-Live.',
  },
  counters: {
    title: 'Counters (Contadores em Janela)',
    summary:
      'Agregações comportamentais calculadas em RAM sobre eventos recentes da mesma conta, cartão ou dispositivo (ex.: contagem, soma, média, desvio padrão ou p95 em uma janela deslizante).',
    example: 'Ex.: "pix_count_10m" conta quantos PIX a mesma conta enviou nos últimos 10 minutos.',
  },
  precedents: {
    title: 'Precedents (Eventos Anteriores)',
    summary:
      'Comparam o evento atual com ocorrências anteriores do mesmo índice — útil para detectar mudança brusca de país, valor anômalo ou deslocamento geográfico impossível.',
    example: 'Ex.: tempo em segundos desde o último PIX da conta ou velocidade (km/h) entre duas compras.',
  },
  finalRules: {
    title: 'Final Rules (Regras Finais)',
    summary:
      'Avaliadas depois que todas as regras padrão somaram pontuação. Usam variáveis derivadas como _score e _matchedRuleCount para decidir o veredito final (ex.: bloquear se _score >= 80).',
    example: 'Ex.: se 2 regras médias somarem 85 pontos, a Final Rule eleva a decisão para DECLINE.',
  },
  referenceLists: {
    title: 'Listas de Referência (Masterdata)',
    summary:
      'Tabelas de allowlist, denylist, BINs de cartão, chaves PIX ou países consultadas em tempo O(1) pelas regras via IN_LIST ou PREFIX_IN_LIST, sem precisar editar nem promover uma nova versão do modelo.',
    example: 'Ex.: adicionar uma chave PIX fraudadora em "blocked_pix_keys" bloqueia imediatamente.',
  },
  webhooksOutbox: {
    title: 'Webhooks & Outbox (HMAC-SHA256)',
    summary:
      'Dispara notificações HTTP assíncronas para sistemas externos (CRM, antifraude, bloqueio de conta) quando uma decisão ocorre, com assinatura criptográfica HMAC, retry exponencial e DLQ.',
    example: 'Ex.: notificar o time de risco sempre que uma transação receber decisão DECLINE.',
  },
  simulation: {
    title: 'Simulação em Lote (Backtesting)',
    summary:
      'Re-executa o Champion e um ou mais Challengers em paralelo (Virtual Threads) contra o histórico real de transações para medir impacto, taxa de captura de fraude e falsos positivos antes de publicar.',
    example: 'Ex.: comparar quantas transações que eram APPROVE na v1 passariam a REVIEW na v2.',
  },
  catchRate: {
    title: 'Catch Rate, FPR e Precision',
    summary:
      'Catch Rate (Recall) mede % de fraudes reais capturadas; FPR mede % de clientes legítimos bloqueados por engano; Precision mede % dos alertas que realmente eram fraude.',
    example: 'Um bom Challenger aumenta o Catch Rate mantendo o FPR baixo.',
  },
  facets: {
    title: 'Agregações & Facets Históricos',
    summary:
      'Permitem resumir meses de eventos em uma única chamada: Agregações calculam métricas (soma, média, p95) e Facets agrupam contagens por categoria (ex.: país, status, label).',
    example: 'Ex.: contar transações > R$ 3.000 nos últimos 3 meses agrupadas por país.',
  },
  bpmn: {
    title: 'Fluxo BPMN 2.0 (Replay)',
    summary:
      'Visualiza em raias o caminho exato que uma transação percorreu no motor (Entrada → Profiling → Regras → Final Rules → Decisão), com controle de reprodução passo a passo para auditoria.',
  },
  inlineSandbox: {
    title: 'Sandbox Rápido (Regra + JSON)',
    summary:
      'Ambiente stateless para testar qualquer regra JSON diretamente contra um payload de evento usando o motor Java 25 real, sem precisar criar Mandator nem salvar revisão no banco.',
    example: 'Ideal para prototipar condições, testar operadores e validar expressões com Ctrl+Enter.',
  },
  prometheusScrape: {
    title: 'Métricas Raw (/actuator/prometheus)',
    summary:
      'Endpoint técnico em texto puro usado pelo coletor Prometheus/LGTM para raspar métricas. Para gráficos visuais, dashboards e logs, clique em "Grafana (LGTM)".',
  },
};
