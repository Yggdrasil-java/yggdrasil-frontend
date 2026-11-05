import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { MandatorFacade } from './mandator.facade';
import { AuthoringFacade } from './authoring.facade';
import { ToastService } from './toast.service';
import { ReferenceListApiRepository } from '../infrastructure/reference-list-api.repository';
import { ModelRevisionApiRepository } from '../infrastructure/model-revision-api.repository';
import { DecisionApiRepository } from '../infrastructure/decision-api.repository';
import { ModelRevision } from '../domain/revision.models';

/**
 * Optional 1-click interactive onboarding that provisions a realistic end-to-end PIX Fraud Lab:
 * - Mandator "banco-pix-demo"
 * - 3 Reference Lists (denylist, risk countries, trusted allowlist)
 * - Champion v1 (3 Counters, 2 Precedents, 8 Rules incl. SHADOW, 2 Final Rules)
 * - Challenger v2 (tuned thresholds + bot-burst rule for instant Diff, Shadow & Backtesting)
 * - 8 labeled transactions (FRAUD & GENUINE) covering smurfing, ATO, blacklist, allowlist & normal flow
 */
@Injectable({ providedIn: 'root' })
export class OnboardingFacade {
  private readonly mandatorFacade = inject(MandatorFacade);
  private readonly authoringFacade = inject(AuthoringFacade);
  private readonly listRepo = inject(ReferenceListApiRepository);
  private readonly revisionRepo = inject(ModelRevisionApiRepository);
  private readonly decisionRepo = inject(DecisionApiRepository);
  private readonly toast = inject(ToastService);

  readonly loading = signal(false);

  async provisionPixDemoScenario(): Promise<void> {
    this.loading.set(true);
    try {
      const mandatorId = 'banco-pix-demo';
      await this.mandatorFacade.save({
        id: mandatorId,
        name: 'Banco PIX Demo',
        description: 'Laboratório completo antifraude PIX (Champion v1 + Challenger v2 + 8 cenários)',
        active: true,
        dualControlEnabled: false,
      });

      // 3 Reference Lists (O(1) lookup)
      await Promise.all([
        firstValueFrom(
          this.listRepo.upsert(mandatorId, {
            name: 'blocked_pix_keys',
            mandatorId,
            description: 'Chaves PIX de contas laranja e golpistas bloqueados',
            caseInsensitive: true,
            entries: ['fraude@evil-bank.com', 'laranja-01@fake.br', '99988877766', '+5511900000000'],
          })
        ),
        firstValueFrom(
          this.listRepo.upsert(mandatorId, {
            name: 'risk_countries',
            mandatorId,
            description: 'Países com alto índice de invasão de conta (ATO) / VPN suspeita',
            caseInsensitive: true,
            entries: ['RU', 'KP', 'IR', 'NG', 'UA'],
          })
        ),
        firstValueFrom(
          this.listRepo.upsert(mandatorId, {
            name: 'trusted_beneficiaries',
            mandatorId,
            description: 'Allowlist de recebedores corporativos verificados',
            caseInsensitive: true,
            entries: ['folha@empresa-segura.com.br', 'tesouro@gov.br'],
          })
        ),
      ]);

      const v1Draft: ModelRevision = {
        id: '',
        mandatorId,
        key: 'pix.fraud',
        name: 'Antifraude PIX Tempo Real',
        description: 'Champion v1 cobrindo Lista Restritiva, ATO Internacional, Smurfing/Rajada, Esvaziamento 24h e Madrugada',
        version: 1,
        status: 'CHALLENGER',
        executionStrategy: 'ALL_MATCHES',
        defaultDecision: 'APPROVE',
        attributes: [
          { name: 'amount', label: 'Valor PIX (BRL)', type: 'NUMBER', description: 'Valor da transação PIX', required: true, allowedValues: [] },
          { name: 'payer.accountId', label: 'Conta Pagador', type: 'STRING', description: 'Identificador da conta origem', required: true, allowedValues: [] },
          { name: 'payee.pixKey', label: 'Chave PIX Destino', type: 'STRING', description: 'Chave PIX do recebedor', required: true, allowedValues: [] },
          { name: 'device.country', label: 'País do Dispositivo', type: 'STRING', description: 'Código ISO-2 do país', required: false, allowedValues: [] },
          { name: 'device.isNew', label: 'Dispositivo Novo', type: 'BOOLEAN', description: 'Indica primeiro acesso no aparelho', required: false, allowedValues: [] },
          { name: 'device.ip', label: 'IP de Origem', type: 'IP_ADDRESS', description: 'Endereço IPv4/IPv6 da sessão', required: false, allowedValues: [] },
        ],
        decisions: [
          { code: 'APPROVE', label: 'Aprovar', severity: 10, color: '#10b981' },
          { code: 'CHALLENGE', label: 'Autenticação 2FA', severity: 50, color: '#38bdf8' },
          { code: 'REVIEW', label: 'Revisão Manual', severity: 80, color: '#f59e0b' },
          { code: 'DECLINE', label: 'Bloquear', severity: 100, color: '#ef4444' },
        ],
        counters: [
          {
            name: 'pix_count_10m',
            description: 'Quantidade de PIX da mesma conta em 10 minutos (Rajada / Smurfing)',
            indexFields: ['payer.accountId'],
            valueField: null,
            aggregation: 'COUNT',
            windowSeconds: 600,
            includeCurrentEvent: true,
            filter: null,
          },
          {
            name: 'pix_sum_24h',
            description: 'Soma de valores PIX da conta em 24 horas (Esvaziamento de conta)',
            indexFields: ['payer.accountId'],
            valueField: 'amount',
            aggregation: 'SUM',
            windowSeconds: 86400,
            includeCurrentEvent: true,
            filter: null,
          },
          {
            name: 'distinct_payees_1h',
            description: 'Quantidade de chaves destino distintas em 1 hora (Pulverização)',
            indexFields: ['payer.accountId'],
            valueField: 'payee.pixKey',
            aggregation: 'DISTINCT_COUNT',
            windowSeconds: 3600,
            includeCurrentEvent: true,
            filter: null,
          },
        ],
        precedents: [
          {
            name: 'seconds_since_last_pix',
            description: 'Segundos decorridos desde o último PIX da conta (detecção de bot)',
            indexFields: ['payer.accountId'],
            targetField: null,
            operation: 'SECONDS_SINCE_PREVIOUS',
            maxLookbackSeconds: 3600,
            filter: null,
          },
          {
            name: 'country_changed',
            description: 'Indica troca súbita de país do dispositivo em relação ao evento anterior',
            indexFields: ['payer.accountId'],
            targetField: 'device.country',
            operation: 'CHANGED_FROM_PREVIOUS',
            maxLookbackSeconds: 86400,
            filter: null,
          },
        ],
        rules: [
          {
            id: 'R-ALLOWLIST-TRUSTED',
            name: 'Recebedor Corporativo Confiável (Allowlist)',
            description: 'Libera pagamentos para destinatários corporativos verificados',
            priority: 200,
            mode: 'ACTIVE',
            validFrom: null,
            validUntil: null,
            condition: {
              type: 'CONDITION',
              field: 'payee.pixKey',
              operator: 'IN_LIST',
              value: 'trusted_beneficiaries',
            },
            score: 0,
            scoreMode: 'SET',
            decision: 'APPROVE',
            reasonCodes: ['TRUSTED_BENEFICIARY'],
            output: { channel: 'FAST_TRACK' },
          },
          {
            id: 'R-BLACKLIST-KEY',
            name: 'Chave PIX em Lista Restritiva (Laranja)',
            description: 'Bloqueio imediato para chaves conhecidas de fraude',
            priority: 150,
            mode: 'ACTIVE',
            validFrom: null,
            validUntil: null,
            condition: {
              type: 'CONDITION',
              field: 'payee.pixKey',
              operator: 'IN_LIST',
              value: 'blocked_pix_keys',
            },
            score: 100,
            scoreMode: 'ADD',
            decision: 'DECLINE',
            reasonCodes: ['BLACKLISTED_PIX_KEY'],
            output: { action: 'BLOCK_INSTANT' },
          },
          {
            id: 'R-ATO-FOREIGN-HIGH',
            name: 'Account Takeover — País de Risco + Valor Elevado',
            description: 'Sessão originada em país de risco movimentando valor relevante',
            priority: 130,
            mode: 'ACTIVE',
            validFrom: null,
            validUntil: null,
            condition: {
              type: 'GROUP',
              operator: 'AND',
              children: [
                { type: 'CONDITION', field: 'device.country', operator: 'IN_LIST', value: 'risk_countries' },
                { type: 'CONDITION', field: 'amount', operator: 'GREATER_THAN_OR_EQUALS', value: 2000 },
              ],
            },
            score: 95,
            scoreMode: 'ADD',
            decision: 'DECLINE',
            reasonCodes: ['ATO_RISK_COUNTRY', 'HIGH_VALUE_FOREIGN'],
            output: { action: 'BLOCK_AND_LOCK_SESSION' },
          },
          {
            id: 'R-SMURFING-VELOCITY',
            name: 'Rajada / Pulverização para Múltiplos Laranjas',
            description: 'Múltiplos PIX em 10 min ou 3+ chaves destino distintas em 1 hora',
            priority: 110,
            mode: 'ACTIVE',
            validFrom: null,
            validUntil: null,
            condition: {
              type: 'GROUP',
              operator: 'OR',
              children: [
                { type: 'CONDITION', field: 'pix_count_10m', operator: 'GREATER_THAN_OR_EQUALS', value: 3 },
                { type: 'CONDITION', field: 'distinct_payees_1h', operator: 'GREATER_THAN_OR_EQUALS', value: 3 },
              ],
            },
            score: 60,
            scoreMode: 'ADD',
            decision: 'CHALLENGE',
            reasonCodes: ['SMURFING_VELOCITY_BURST'],
            output: {},
          },
          {
            id: 'R-ACCOUNT-DRAIN-24H',
            name: 'Esvaziamento Acumulado em 24h (>= R$ 12.000)',
            description: 'Soma de PIX da mesma conta nas últimas 24h excede teto diário',
            priority: 100,
            mode: 'ACTIVE',
            validFrom: null,
            validUntil: null,
            condition: {
              type: 'CONDITION',
              field: 'pix_sum_24h',
              operator: 'GREATER_THAN_OR_EQUALS',
              value: 12000,
            },
            score: 65,
            scoreMode: 'ADD',
            decision: 'REVIEW',
            reasonCodes: ['ACCOUNT_DRAIN_24H'],
            output: {},
          },
          {
            id: 'R-NIGHT-HIGH-VALUE',
            name: 'PIX de Alto Valor na Madrugada (00:00–05:59)',
            description: 'Exige step-up 2FA para valores >= R$ 1.500 durante a madrugada',
            priority: 90,
            mode: 'ACTIVE',
            validFrom: null,
            validUntil: null,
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
            output: {},
          },
          {
            id: 'R-HIGH-VALUE',
            name: 'PIX Acima de R$ 5.000',
            description: 'Envia PIX isolado de alto valor para revisão manual',
            priority: 80,
            mode: 'ACTIVE',
            validFrom: null,
            validUntil: null,
            condition: {
              type: 'GROUP',
              operator: 'AND',
              children: [
                { type: 'CONDITION', field: 'amount', operator: 'GREATER_THAN_OR_EQUALS', value: 5000 },
                { type: 'CONDITION', field: 'payee.pixKey', operator: 'NOT_IN_LIST', value: 'trusted_beneficiaries' },
              ],
            },
            score: 55,
            scoreMode: 'ADD',
            decision: 'REVIEW',
            reasonCodes: ['HIGH_VALUE_PIX'],
            output: {},
          },
          {
            id: 'R-SHADOW-NEW-DEVICE',
            name: '[SHADOW] Novo Dispositivo + Valor >= R$ 1.000',
            description: 'Regra em observação para calibrar falsos positivos antes de ativar',
            priority: 70,
            mode: 'SHADOW',
            validFrom: null,
            validUntil: null,
            condition: {
              type: 'GROUP',
              operator: 'AND',
              children: [
                { type: 'CONDITION', field: 'device.isNew', operator: 'EQUALS', value: true },
                { type: 'CONDITION', field: 'amount', operator: 'GREATER_THAN_OR_EQUALS', value: 1000 },
              ],
            },
            score: 35,
            scoreMode: 'ADD',
            decision: 'CHALLENGE',
            reasonCodes: ['NEW_DEVICE_HIGH_VALUE'],
            output: {},
          },
        ],
        finalRules: [
          {
            id: 'FR-CRITICAL-SCORE',
            name: 'Bloqueio por Score Crítico (>= 100)',
            description: 'Qualquer combinação de sinais que atinja 100+ pontos bloqueia imediatamente',
            priority: 100,
            enabled: true,
            validFrom: null,
            validUntil: null,
            condition: {
              type: 'CONDITION',
              field: '_score',
              operator: 'GREATER_THAN_OR_EQUALS',
              value: 100,
            },
            decision: 'DECLINE',
            reasonCodes: ['SCORE_THRESHOLD_EXCEEDED'],
            output: { escalatedBy: 'FINAL_RULE' },
          },
          {
            id: 'FR-MULTI-SIGNAL',
            name: 'Escalonamento Multi-Sinal (>= 2 regras & score >= 70)',
            description: 'Escala para Revisão quando múltiplos sinais moderados coincidem',
            priority: 80,
            enabled: true,
            validFrom: null,
            validUntil: null,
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
            output: { escalatedBy: 'FINAL_RULE' },
          },
        ],
        defaultOutput: {},
      };

      const v1 = await firstValueFrom(this.revisionRepo.createChallenger(mandatorId, v1Draft));
      await firstValueFrom(this.revisionRepo.promote(mandatorId, v1.id));

      // Clone v1 -> v2 Challenger with tighter threshold, activated device rule, and bot-round-amount detection
      const v2 = await firstValueFrom(this.revisionRepo.clone(mandatorId, v1.id));
      const updatedRules = v2.rules.map((r) => {
        if (r.id === 'R-HIGH-VALUE') {
          return {
            ...r,
            name: 'PIX Acima de R$ 3.500 (Mais Rígido)',
            condition: {
              type: 'GROUP' as const,
              operator: 'AND' as const,
              children: [
                { type: 'CONDITION' as const, field: 'amount', operator: 'GREATER_THAN_OR_EQUALS', value: 3500 },
                { type: 'CONDITION' as const, field: 'payee.pixKey', operator: 'NOT_IN_LIST', value: 'trusted_beneficiaries' },
              ],
            },
            score: 65,
          };
        }
        if (r.id === 'R-SHADOW-NEW-DEVICE') {
          return {
            ...r,
            name: 'Novo Dispositivo + Valor >= R$ 1.000 (Ativada)',
            mode: 'ACTIVE' as const,
          };
        }
        return r;
      });

      updatedRules.push({
        id: 'R-BOT-ROUND-BURST',
        name: 'Bot / Valor Redondo em Sequência (< 30s)',
        description: 'Múltiplo de R$ 1.000 disparado em menos de 30s do último PIX',
        priority: 105,
        mode: 'ACTIVE',
        validFrom: null,
        validUntil: null,
        condition: {
          type: 'GROUP',
          operator: 'AND',
          children: [
            { type: 'CONDITION', field: 'amount', operator: 'IS_MULTIPLE_OF', value: 1000 },
            { type: 'CONDITION', field: 'seconds_since_last_pix', operator: 'LESS_THAN_OR_EQUALS', value: 30 },
          ],
        },
        score: 70,
        scoreMode: 'ADD',
        decision: 'DECLINE',
        reasonCodes: ['BOT_ROUND_AMOUNT_BURST'],
        output: {},
      });

      await firstValueFrom(
        this.revisionRepo.updateChallenger(mandatorId, v2.id, {
          ...v2,
          description: 'Challenger v2: limiar R$ 3.500, Novo Dispositivo ativo e detecção de rajada de Bot',
          rules: updatedRules,
        })
      );

      // Fire 8 realistic transactions (GENUINE & FRAUD) covering all fraud typologies
      const now = Date.now();
      const samples = [
        {
          eventId: 'pix-01-legit-bakery',
          offsetSec: -600,
          amount: 145.5,
          account: 'acc-regular-01',
          key: 'padaria@pix.br',
          country: 'BR',
          isNew: false,
          ip: '177.22.14.8',
          label: 'GENUINE',
        },
        {
          eventId: 'pix-02-trusted-payroll',
          offsetSec: -480,
          amount: 18000,
          account: 'acc-corp-01',
          key: 'folha@empresa-segura.com.br',
          country: 'BR',
          isNew: false,
          ip: '200.150.10.5',
          label: 'GENUINE',
        },
        {
          eventId: 'pix-03-high-value-review',
          offsetSec: -360,
          amount: 5800,
          account: 'acc-regular-02',
          key: 'fornecedor@pix.br',
          country: 'BR',
          isNew: false,
          ip: '187.45.10.22',
          label: 'GENUINE',
        },
        {
          eventId: 'pix-04-blacklist-mule',
          offsetSec: -240,
          amount: 2800,
          account: 'acc-victim-01',
          key: 'fraude@evil-bank.com',
          country: 'BR',
          isNew: true,
          ip: '189.10.44.9',
          label: 'FRAUD',
        },
        {
          eventId: 'pix-05-foreign-ato',
          offsetSec: -180,
          amount: 7400,
          account: 'acc-victim-02',
          key: 'conta-externa@offshore.net',
          country: 'RU',
          isNew: true,
          ip: '198.51.100.42',
          label: 'FRAUD',
        },
        // Smurfing / spraying burst from acc-mule-01 to 3 different keys within 2 minutes -> triggers Counters + Final Rules
        {
          eventId: 'pix-06-smurf-burst-1',
          offsetSec: -90,
          amount: 4200,
          account: 'acc-mule-01',
          key: 'destino-a@pix.br',
          country: 'BR',
          isNew: true,
          ip: '177.88.12.3',
          label: 'FRAUD',
        },
        {
          eventId: 'pix-07-smurf-burst-2',
          offsetSec: -45,
          amount: 4500,
          account: 'acc-mule-01',
          key: 'destino-b@pix.br',
          country: 'BR',
          isNew: true,
          ip: '177.88.12.3',
          label: 'FRAUD',
        },
        {
          eventId: 'pix-08-smurf-burst-3-drain',
          offsetSec: -10,
          amount: 4000,
          account: 'acc-mule-01',
          key: 'destino-c@pix.br',
          country: 'BR',
          isNew: true,
          ip: '177.88.12.3',
          label: 'FRAUD',
        },
      ];

      for (const s of samples) {
        await firstValueFrom(
          this.decisionRepo.evaluateLive(
            mandatorId,
            'pix.fraud',
            {
              eventId: s.eventId,
              timestamp: new Date(now + s.offsetSec * 1000).toISOString(),
              actualLabel: s.label,
              facts: {
                amount: s.amount,
                payer: { accountId: s.account },
                payee: { pixKey: s.key },
                device: { country: s.country, isNew: s.isNew, ip: s.ip },
              },
            },
            true,
            'FULL'
          )
        );
      }

      this.mandatorFacade.select(mandatorId);
      await this.authoringFacade.loadRevisions(mandatorId);
      this.toast.success(
        'Laboratório Antifraude PIX provisionado!',
        '3 Listas, Champion v1 (8 regras + 3 Counters + 2 Precedents), Challenger v2 e 8 transações rotuladas.'
      );
    } catch (err: any) {
      const detail = err?.error?.detail ?? (err instanceof Error ? err.message : 'Verifique se o backend está respondendo.');
      this.toast.error('Erro ao criar cenário antifraude', detail);
    } finally {
      this.loading.set(false);
    }
  }
}
