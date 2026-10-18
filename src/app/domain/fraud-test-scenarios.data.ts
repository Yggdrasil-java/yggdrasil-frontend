export interface FraudTestCase {
  id: string;
  shortLabel: string;
  title: string;
  description: string;
  pillClass: 'preset-danger' | 'preset-warn' | 'preset-ok' | 'preset-neutral';
  expectedDecisions: string[];
  actualLabel: 'FRAUD' | 'GENUINE';
  timestampIso?: string;
  facts: Record<string, unknown>;
}

export const FRAUD_SUITE_INLINE_MODEL = {
  defaultDecision: 'APPROVE',
  rules: [
    {
      id: 'R-ALLOWLIST-CORPORATE',
      name: 'Recebedor Corporativo Confiável',
      priority: 200,
      mode: 'ACTIVE',
      condition: {
        type: 'CONDITION',
        field: 'payee.pixKey',
        operator: 'IN',
        value: ['folha@empresa-segura.com.br', 'tesouro@gov.br'],
      },
      score: 0,
      scoreMode: 'SET',
      decision: 'APPROVE',
      reasonCodes: ['TRUSTED_BENEFICIARY'],
    },
    {
      id: 'R-BLACKLIST-MULE',
      name: 'Chave PIX em Denylist (Laranja)',
      priority: 150,
      mode: 'ACTIVE',
      condition: {
        type: 'CONDITION',
        field: 'payee.pixKey',
        operator: 'IN',
        value: ['fraude@evil-bank.com', 'laranja-01@fake.br', '99988877766'],
      },
      score: 100,
      scoreMode: 'ADD',
      decision: 'DECLINE',
      reasonCodes: ['BLACKLISTED_PIX_KEY'],
    },
    {
      id: 'R-ATO-FOREIGN-HIGH',
      name: 'ATO Internacional (País de Risco + Valor)',
      priority: 130,
      mode: 'ACTIVE',
      condition: {
        type: 'GROUP',
        operator: 'AND',
        children: [
          { type: 'CONDITION', field: 'device.country', operator: 'IN', value: ['RU', 'KP', 'IR', 'NG', 'UA'] },
          { type: 'CONDITION', field: 'amount', operator: 'GREATER_THAN_OR_EQUALS', value: 2000 },
        ],
      },
      score: 95,
      scoreMode: 'ADD',
      decision: 'DECLINE',
      reasonCodes: ['ATO_RISK_COUNTRY', 'FOREIGN_HIGH_VALUE'],
    },
    {
      id: 'R-NIGHT-HIGH-VALUE',
      name: 'PIX Suspeito na Madrugada (00:00–05:59)',
      priority: 100,
      mode: 'ACTIVE',
      condition: {
        type: 'GROUP',
        operator: 'AND',
        children: [
          { type: 'CONDITION', field: 'amount', operator: 'GREATER_THAN_OR_EQUALS', value: 1500 },
          { type: 'CONDITION', field: '_timestamp', operator: 'TIME_OF_DAY_BETWEEN', value: ['00:00', '05:59'] },
        ],
      },
      score: 45,
      scoreMode: 'ADD',
      decision: 'CHALLENGE',
      reasonCodes: ['NIGHT_TIME_HIGH_VALUE'],
    },
    {
      id: 'R-NEW-DEVICE-HIGH',
      name: 'Novo Dispositivo + Valor >= R$ 3.000',
      priority: 90,
      mode: 'ACTIVE',
      condition: {
        type: 'GROUP',
        operator: 'AND',
        children: [
          { type: 'CONDITION', field: 'device.isNew', operator: 'EQUALS', value: true },
          { type: 'CONDITION', field: 'amount', operator: 'GREATER_THAN_OR_EQUALS', value: 3000 },
        ],
      },
      score: 50,
      scoreMode: 'ADD',
      decision: 'CHALLENGE',
      reasonCodes: ['NEW_DEVICE_HIGH_VALUE'],
    },
    {
      id: 'R-HIGH-VALUE-REVIEW',
      name: 'PIX Alto Valor (>= R$ 5.000)',
      priority: 80,
      mode: 'ACTIVE',
      condition: {
        type: 'GROUP',
        operator: 'AND',
        children: [
          { type: 'CONDITION', field: 'amount', operator: 'GREATER_THAN_OR_EQUALS', value: 5000 },
          {
            type: 'CONDITION',
            field: 'payee.pixKey',
            operator: 'NOT_IN',
            value: ['folha@empresa-segura.com.br', 'tesouro@gov.br'],
          },
        ],
      },
      score: 55,
      scoreMode: 'ADD',
      decision: 'REVIEW',
      reasonCodes: ['HIGH_VALUE_PIX'],
    },
  ],
  finalRules: [
    {
      id: 'FR-CRITICAL-SCORE',
      name: 'Bloqueio por Score Crítico (>= 100)',
      priority: 100,
      enabled: true,
      condition: { type: 'CONDITION', field: '_score', operator: 'GREATER_THAN_OR_EQUALS', value: 100 },
      decision: 'DECLINE',
      reasonCodes: ['SCORE_THRESHOLD_EXCEEDED'],
    },
    {
      id: 'FR-MULTI-SIGNAL',
      name: 'Escalonamento Multi-Sinal (>= 2 regras & score >= 70)',
      priority: 80,
      enabled: true,
      condition: {
        type: 'GROUP',
        operator: 'AND',
        children: [
          { type: 'CONDITION', field: '_matchedRuleCount', operator: 'GREATER_THAN_OR_EQUALS', value: 2 },
          { type: 'CONDITION', field: '_score', operator: 'GREATER_THAN_OR_EQUALS', value: 70 },
        ],
      },
      decision: 'REVIEW',
      reasonCodes: ['MULTI_SIGNAL_RISK'],
    },
  ],
};

export const FRAUD_TEST_CASES: FraudTestCase[] = [
  {
    id: 'case-blacklist',
    shortLabel: 'Laranja (Denylist)',
    title: 'Chave PIX de Conta Laranja',
    description: 'PIX de R$ 2.800 para chave presente na lista restritiva.',
    pillClass: 'preset-danger',
    expectedDecisions: ['DECLINE'],
    actualLabel: 'FRAUD',
    facts: {
      amount: 2800.0,
      payer: { accountId: 'acc-victim-01' },
      payee: { pixKey: 'fraude@evil-bank.com' },
      device: { country: 'BR', isNew: false, ip: '189.10.44.9' },
    },
  },
  {
    id: 'case-ato-foreign',
    shortLabel: 'ATO Estrangeiro (RU)',
    title: 'Account Takeover Fora do Brasil',
    description: 'PIX de R$ 8.900 originado na Rússia em dispositivo novo.',
    pillClass: 'preset-danger',
    expectedDecisions: ['DECLINE'],
    actualLabel: 'FRAUD',
    facts: {
      amount: 8900.0,
      payer: { accountId: 'acc-victim-02' },
      payee: { pixKey: 'conta-externa@offshore.net' },
      device: { country: 'RU', isNew: true, ip: '198.51.100.42' },
    },
  },
  {
    id: 'case-night-device',
    shortLabel: 'Madrugada 02:35',
    title: 'PIX na Madrugada + Dispositivo Novo',
    description: 'R$ 3.400 às 02:35 em aparelho novo (dispara multi-sinal).',
    pillClass: 'preset-warn',
    expectedDecisions: ['REVIEW', 'CHALLENGE'],
    actualLabel: 'FRAUD',
    timestampIso: '2026-12-14T02:35:00Z',
    facts: {
      amount: 3400.0,
      payer: { accountId: 'acc-victim-03' },
      payee: { pixKey: 'desconhecido@pix.br' },
      device: { country: 'BR', isNew: true, ip: '177.88.12.3' },
    },
  },
  {
    id: 'case-high-value',
    shortLabel: 'Alto Valor R$ 5.800',
    title: 'PIX Alto Valor em Revisão',
    description: 'R$ 5.800 no Brasil para fornecedor fora da allowlist.',
    pillClass: 'preset-warn',
    expectedDecisions: ['REVIEW'],
    actualLabel: 'GENUINE',
    timestampIso: '2026-12-14T14:20:00Z',
    facts: {
      amount: 5800.0,
      payer: { accountId: 'acc-regular-02' },
      payee: { pixKey: 'fornecedor@pix.br' },
      device: { country: 'BR', isNew: false, ip: '187.45.10.22' },
    },
  },
  {
    id: 'case-allowlist',
    shortLabel: 'Allowlist R$ 18k',
    title: 'Pagamento Corporativo Confiável',
    description: 'R$ 18.000 para destinatário verificado na allowlist.',
    pillClass: 'preset-ok',
    expectedDecisions: ['APPROVE'],
    actualLabel: 'GENUINE',
    timestampIso: '2026-12-14T11:00:00Z',
    facts: {
      amount: 18000.0,
      payer: { accountId: 'acc-corp-01' },
      payee: { pixKey: 'folha@empresa-segura.com.br' },
      device: { country: 'BR', isNew: false, ip: '200.150.10.5' },
    },
  },
  {
    id: 'case-normal',
    shortLabel: 'Normal R$ 145',
    title: 'Compra Comum no Dia a Dia',
    description: 'R$ 145,50 no Brasil em aparelho conhecido.',
    pillClass: 'preset-ok',
    expectedDecisions: ['APPROVE'],
    actualLabel: 'GENUINE',
    timestampIso: '2026-12-14T16:10:00Z',
    facts: {
      amount: 145.5,
      payer: { accountId: 'acc-regular-01' },
      payee: { pixKey: 'padaria@pix.br' },
      device: { country: 'BR', isNew: false, ip: '177.22.14.8' },
    },
  },
];
