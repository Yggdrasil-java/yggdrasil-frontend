import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { MetadataFacade } from '../../application/metadata.facade';
import { MandatorFacade } from '../../application/mandator.facade';
import { OnboardingFacade } from '../../application/onboarding.facade';
import { ObservabilityFacade } from '../../application/observability.facade';
import { TranslatePipe } from '../components/translate.pipe';

type DemoScenarioId = 'BLOCK' | 'CHALLENGE' | 'APPROVE';

interface DemoScenario {
  id: DemoScenarioId;
  pillLabel: string;
  amount: string;
  ipRisk: string;
  velocity: string;
  trunkPassed: boolean;
  leftBranchPassed: boolean;
  rightBranchPassed: boolean;
  fruitLabel: string;
  reason: string;
  latencyMs: string;
  score: number;
}

const HERO_SCENARIOS: Record<DemoScenarioId, DemoScenario> = {
  BLOCK: {
    id: 'BLOCK',
    pillLabel: 'PIX R$ 8.900 · Ataque',
    amount: 'R$ 8.900',
    ipRisk: '92/100',
    velocity: '4/10m',
    trunkPassed: true,
    leftBranchPassed: true,
    rightBranchPassed: false,
    fruitLabel: 'DECLINE',
    reason: 'ALTO_RISCO_IP + VALOR_ELEVADO',
    latencyMs: '2.4 ms',
    score: 98,
  },
  CHALLENGE: {
    id: 'CHALLENGE',
    pillLabel: 'PIX R$ 5.400 · 3DS',
    amount: 'R$ 5.400',
    ipRisk: '34/100',
    velocity: '2/10m',
    trunkPassed: true,
    leftBranchPassed: false,
    rightBranchPassed: false,
    fruitLabel: 'CHALLENGE',
    reason: 'VALOR_ACIMA_LIMIAR_3DS',
    latencyMs: '1.9 ms',
    score: 62,
  },
  APPROVE: {
    id: 'APPROVE',
    pillLabel: 'PIX R$ 280 · Normal',
    amount: 'R$ 280',
    ipRisk: '12/100',
    velocity: '1/10m',
    trunkPassed: false,
    leftBranchPassed: false,
    rightBranchPassed: true,
    fruitLabel: 'APPROVE',
    reason: 'PERFIL_HABITUAL_OK',
    latencyMs: '1.3 ms',
    score: 8,
  },
};

@Component({
  selector: 'ygg-home-page',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslatePipe],
  template: `
    <div class="home-wrap">
      <!-- HERO: Split Asymmetric Showcase -->
      <section class="hero-grid">
        <!-- Left Copy & Actions -->
        <div class="hero-copy">
          <div class="hero-badge">
            <span class="live-pulse"></span>
            <span>{{ 'home.badge' | t }}</span>
          </div>

          <h1 class="hero-title">
            {{ 'home.headline' | t }}
            <span class="hero-accent">{{ 'home.headlineAccent' | t }}</span>
          </h1>

          <p class="hero-sub">
            {{ 'home.subtitle' | t }}
          </p>

          <div class="row" style="gap: 10px; margin-top: 24px; flex-wrap: wrap;">
            <a routerLink="/wizard" class="btn btn-primary hero-btn">
              <span class="material-symbols-outlined" aria-hidden="true">auto_fix_high</span>
              <span>{{ 'home.ctaWizard' | t }}</span>
            </a>

            <a routerLink="/playground" class="btn hero-btn">
              <span class="material-symbols-outlined" aria-hidden="true">play_circle</span>
              <span>{{ 'home.ctaSimulator' | t }}</span>
            </a>

            <a routerLink="/revisions" class="btn hero-btn">
              <span class="material-symbols-outlined" aria-hidden="true">folder_open</span>
              <span>{{ 'home.ctaCatalog' | t }}</span>
            </a>

            <button
              type="button"
              class="btn hero-btn"
              [disabled]="onboardingFacade.loading()"
              (click)="launchPixDemo()"
            >
              <span class="material-symbols-outlined" style="color: var(--accent);" aria-hidden="true">bolt</span>
              <span>{{ (onboardingFacade.loading() ? 'dashboard.provisioning' : 'home.ctaPixDemo') | t }}</span>
            </button>
          </div>

          <!-- Live Telemetry Strip -->
          <div class="stats-strip">
            <div class="stat-cell">
              <span class="mono stat-val">{{ operatorCount() }}</span>
              <span class="stat-lbl">{{ 'home.statOperators' | t }}</span>
            </div>
            <div class="stat-cell">
              <span class="mono stat-val">{{ aggregatorCount() }}</span>
              <span class="stat-lbl">{{ 'home.statAggregators' | t }}</span>
            </div>
            <div class="stat-cell">
              <span class="mono stat-val" style="color: var(--success);">&lt; 1.000 ms</span>
              <span class="stat-lbl">{{ 'home.statSla' | t }}</span>
            </div>
            <div class="stat-cell">
              <span class="mono stat-val">{{ storageLabel() }}</span>
              <span class="stat-lbl">{{ 'home.statStorage' | t }}</span>
            </div>
          </div>
        </div>

        <!-- Right: Unique Interactive Animated Yggdrasil World Tree -->
        <div class="hero-tree-card ygg-dot-grid">
          <div class="row" style="justify-content: space-between; margin-bottom: 12px;">
            <span class="mono muted" style="font-size: 11px; font-weight: 700; letter-spacing: 0.06em;">
              {{ 'home.interactiveLabel' | t }}
            </span>
            <span class="badge badge-champion mono">{{ activeScenario().latencyMs }}</span>
          </div>

          <div class="muted" style="font-size: 12px; margin-bottom: 10px;">
            {{ 'home.interactiveHint' | t }}
          </div>

          <!-- Scenario Selector Pills -->
          <div class="row" style="gap: 6px; margin-bottom: 16px;">
            <button
              type="button"
              class="scn-pill"
              [class.scn-danger-active]="scenarioId() === 'BLOCK'"
              (click)="selectScenario('BLOCK')"
            >
              {{ scenarios.BLOCK.pillLabel }}
            </button>
            <button
              type="button"
              class="scn-pill"
              [class.scn-warn-active]="scenarioId() === 'CHALLENGE'"
              (click)="selectScenario('CHALLENGE')"
            >
              {{ scenarios.CHALLENGE.pillLabel }}
            </button>
            <button
              type="button"
              class="scn-pill"
              [class.scn-ok-active]="scenarioId() === 'APPROVE'"
              (click)="selectScenario('APPROVE')"
            >
              {{ scenarios.APPROVE.pillLabel }}
            </button>
          </div>

          <!-- Interactive Organic SVG World Tree -->
          <div class="world-tree-stage">
            <svg viewBox="0 0 540 360" class="world-tree-svg" role="img" aria-label="Fluxo de decisão Yggdrasil">
              <!-- Root to Trunk -->
              <path d="M 270 58 L 270 104" class="wire wire-active wire-flow" />

              <!-- Trunk to Left Branch (High Amount) -->
              <path
                d="M 270 156 C 270 184, 145 174, 145 204"
                class="wire"
                [class.wire-active]="activeScenario().trunkPassed"
                [class.wire-flow]="activeScenario().trunkPassed"
              />

              <!-- Trunk to Right Branch (Normal Amount) -->
              <path
                d="M 270 156 C 270 184, 395 174, 395 204"
                class="wire"
                [class.wire-active]="!activeScenario().trunkPassed"
                [class.wire-flow]="!activeScenario().trunkPassed"
              />

              <!-- Left Branch to DECLINE Fruit -->
              <path
                d="M 145 256 C 145 282, 90 278, 90 302"
                class="wire"
                [class.wire-danger]="scenarioId() === 'BLOCK'"
                [class.wire-flow]="scenarioId() === 'BLOCK'"
              />

              <!-- Left Branch to CHALLENGE Fruit -->
              <path
                d="M 145 256 C 145 282, 270 278, 270 302"
                class="wire"
                [class.wire-warn]="scenarioId() === 'CHALLENGE'"
                [class.wire-flow]="scenarioId() === 'CHALLENGE'"
              />

              <!-- Right Branch to APPROVE Fruit -->
              <path
                d="M 395 256 C 395 282, 448 278, 448 302"
                class="wire"
                [class.wire-active]="scenarioId() === 'APPROVE'"
                [class.wire-flow]="scenarioId() === 'APPROVE'"
              />

              <!-- NODE 1: RAIZ -->
              <g transform="translate(150, 8)">
                <rect width="240" height="50" rx="10" class="svg-node svg-node-active" />
                <text x="14" y="21" class="svg-tag">ENTRADA · EVENTO</text>
                <text x="226" y="21" text-anchor="end" class="svg-mono-accent">{{ activeScenario().amount }}</text>
                <text x="14" y="39" class="svg-sub">ip.risco={{ activeScenario().ipRisk }} · vel={{ activeScenario().velocity }}</text>
              </g>

              <!-- NODE 2: TRONCO -->
              <g transform="translate(150, 104)">
                <rect width="240" height="52" rx="10" class="svg-node svg-node-active" />
                <text x="14" y="21" class="svg-tag">CONDIÇÃO · LIMIAR</text>
                <text x="226" y="21" text-anchor="end" class="svg-mono-accent">
                  {{ activeScenario().trunkPassed ? 'SIM' : 'NÃO' }}
                </text>
                <text x="14" y="40" class="svg-code">amount &gt; 5000</text>
              </g>

              <!-- NODE 3A: GALHO ESQUERDO -->
              <g transform="translate(45, 204)">
                <rect
                  width="200"
                  height="52"
                  rx="10"
                  class="svg-node"
                  [class.svg-node-active]="activeScenario().trunkPassed"
                  [class.svg-node-dim]="!activeScenario().trunkPassed"
                />
                <text x="12" y="21" class="svg-tag">REGRA · RISCO IP</text>
                <text x="188" y="21" text-anchor="end" class="svg-mono-accent">
                  {{ !activeScenario().trunkPassed ? '—' : (activeScenario().leftBranchPassed ? 'SIM' : 'NÃO') }}
                </text>
                <text x="12" y="40" class="svg-code">ip.risco &gt;= 75</text>
              </g>

              <!-- NODE 3B: GALHO DIREITO -->
              <g transform="translate(295, 204)">
                <rect
                  width="200"
                  height="52"
                  rx="10"
                  class="svg-node"
                  [class.svg-node-active]="!activeScenario().trunkPassed"
                  [class.svg-node-dim]="activeScenario().trunkPassed"
                />
                <text x="12" y="21" class="svg-tag">REGRA · VELOCIDADE</text>
                <text x="188" y="21" text-anchor="end" class="svg-mono-accent">
                  {{ activeScenario().trunkPassed ? '—' : 'SIM' }}
                </text>
                <text x="12" y="40" class="svg-code">pix_count_10m &lt;= 3</text>
              </g>

              <!-- FRUTO 1: DECLINE -->
              <g transform="translate(16, 302)">
                <rect
                  width="148"
                  height="48"
                  rx="10"
                  class="svg-node"
                  [class.svg-fruit-danger]="scenarioId() === 'BLOCK'"
                  [class.svg-node-dim]="scenarioId() !== 'BLOCK'"
                />
                <text x="74" y="22" text-anchor="middle" class="svg-fruit-title">DECLINE</text>
                <text x="74" y="38" text-anchor="middle" class="svg-sub">Bloquear</text>
              </g>

              <!-- FRUTO 2: CHALLENGE -->
              <g transform="translate(196, 302)">
                <rect
                  width="148"
                  height="48"
                  rx="10"
                  class="svg-node"
                  [class.svg-fruit-warn]="scenarioId() === 'CHALLENGE'"
                  [class.svg-node-dim]="scenarioId() !== 'CHALLENGE'"
                />
                <text x="74" y="22" text-anchor="middle" class="svg-fruit-title">CHALLENGE</text>
                <text x="74" y="38" text-anchor="middle" class="svg-sub">Desafio 3DS</text>
              </g>

              <!-- FRUTO 3: APPROVE -->
              <g transform="translate(374, 302)">
                <rect
                  width="150"
                  height="48"
                  rx="10"
                  class="svg-node"
                  [class.svg-fruit-ok]="scenarioId() === 'APPROVE'"
                  [class.svg-node-dim]="scenarioId() !== 'APPROVE'"
                />
                <text x="75" y="22" text-anchor="middle" class="svg-fruit-title">APPROVE</text>
                <text x="75" y="38" text-anchor="middle" class="svg-sub">Liberar</text>
              </g>
            </svg>
          </div>

          <!-- Bottom Live Outcome Footer -->
          <div class="tree-footer-bar">
            <span
              class="badge mono"
              [class.badge-danger]="scenarioId() === 'BLOCK'"
              [class.badge-challenger]="scenarioId() === 'CHALLENGE'"
              [class.badge-champion]="scenarioId() === 'APPROVE'"
            >
              {{ activeScenario().fruitLabel }} · Score {{ activeScenario().score }}
            </span>
            <span class="mono muted" style="font-size: 11.5px;">{{ activeScenario().reason }}</span>
          </div>
        </div>
      </section>

      <!-- ANATOMY OF YGGDRASIL: 4 BOTANICAL PILLARS -->
      <section>
        <div style="margin-bottom: 16px;">
          <h2 style="margin: 0; font-size: 22px;">{{ 'home.pillarsTitle' | t }}</h2>
          <p class="muted" style="margin: 4px 0 0;">{{ 'home.pillarsSub' | t }}</p>
        </div>

        <div class="grid-4">
          <a routerLink="/history" class="card pillar-card">
            <div class="row" style="justify-content: space-between; margin-bottom: 10px;">
              <span class="badge badge-champion mono">{{ 'home.pillar1Tag' | t }}</span>
              <span class="material-symbols-outlined muted" aria-hidden="true">hub</span>
            </div>
            <h3 class="pillar-title">{{ 'home.pillar1Title' | t }}</h3>
            <p class="muted pillar-desc">{{ 'home.pillar1Desc' | t }}</p>
          </a>

          <a routerLink="/dashboard" class="card pillar-card">
            <div class="row" style="justify-content: space-between; margin-bottom: 10px;">
              <span class="badge badge-info mono">{{ 'home.pillar2Tag' | t }}</span>
              <span class="material-symbols-outlined muted" aria-hidden="true">speed</span>
            </div>
            <h3 class="pillar-title">{{ 'home.pillar2Title' | t }}</h3>
            <p class="muted pillar-desc">{{ 'home.pillar2Desc' | t }}</p>
          </a>

          <a routerLink="/revisions" class="card pillar-card">
            <div class="row" style="justify-content: space-between; margin-bottom: 10px;">
              <span class="badge badge-challenger mono">{{ 'home.pillar3Tag' | t }}</span>
              <span class="material-symbols-outlined muted" aria-hidden="true">verified_user</span>
            </div>
            <h3 class="pillar-title">{{ 'home.pillar3Title' | t }}</h3>
            <p class="muted pillar-desc">{{ 'home.pillar3Desc' | t }}</p>
          </a>

          <a routerLink="/playground" class="card pillar-card">
            <div class="row" style="justify-content: space-between; margin-bottom: 10px;">
              <span class="badge badge-champion mono">{{ 'home.pillar4Tag' | t }}</span>
              <span class="material-symbols-outlined muted" aria-hidden="true">eco</span>
            </div>
            <h3 class="pillar-title">{{ 'home.pillar4Title' | t }}</h3>
            <p class="muted pillar-desc">{{ 'home.pillar4Desc' | t }}</p>
          </a>
        </div>
      </section>

      <!-- ECOSYSTEM QUICK LAUNCH STRIP -->
      <section class="card ecosystem-strip">
        <div class="row" style="justify-content: space-between; gap: 16px;">
          <div>
            <strong style="font-family: var(--font-display); font-size: 16px;">{{ 'home.ecosystemTitle' | t }}</strong>
            <div class="muted" style="font-size: 12.5px; margin-top: 2px;">
              Java 25 · Spring Boot 4 · Liquibase SQLite / MongoDB · Redis Streams · Angular 19 · OpenTelemetry LGTM
            </div>
          </div>
          <div class="row" style="gap: 8px;">
            <a routerLink="/dashboard" class="btn">
              <span class="material-symbols-outlined" style="font-size: 16px;">monitoring</span>
              <span>{{ 'nav.audit' | t }}</span>
            </a>
            <a routerLink="/docs" class="btn">
              <span class="material-symbols-outlined" style="font-size: 16px;">menu_book</span>
              <span>{{ 'nav.docs' | t }}</span>
            </a>
            <a href="/swagger-ui.html" target="_blank" rel="noopener" class="btn">
              <span class="material-symbols-outlined" style="font-size: 16px;">api</span>
              <span>Swagger</span>
            </a>
            <a href="http://localhost:3000" target="_blank" rel="noopener" class="btn">
              <span class="material-symbols-outlined" style="font-size: 16px;">insights</span>
              <span>Grafana APM</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .home-wrap {
      display: flex;
      flex-direction: column;
      gap: 28px;
    }
    .hero-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
      gap: 28px;
      align-items: center;
    }
    .hero-copy {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
    }
    .hero-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 5px 12px;
      border-radius: 9999px;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      font-size: 12px;
      font-weight: 600;
      color: var(--text-secondary);
      box-shadow: var(--shadow-sm);
      margin-bottom: 16px;
    }
    .hero-title {
      margin: 0;
      font-family: var(--font-display);
      font-size: clamp(30px, 3.6vw, 44px);
      line-height: 1.12;
      font-weight: 700;
      letter-spacing: -0.025em;
    }
    .hero-accent {
      display: block;
      color: var(--accent);
      margin-top: 4px;
    }
    .hero-sub {
      margin: 16px 0 0;
      font-size: 15px;
      line-height: 1.65;
      color: var(--text-secondary);
      max-width: 580px;
    }
    .hero-btn {
      padding: 10px 16px;
      font-size: 13.5px;
    }
    .stats-strip {
      margin-top: 26px;
      width: 100%;
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
    }
    .stat-cell {
      padding: 12px 14px;
      border-radius: var(--radius);
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .stat-val {
      font-size: 16px;
      font-weight: 700;
      color: var(--text-primary);
    }
    .stat-lbl {
      font-size: 11.5px;
      color: var(--text-secondary);
      font-weight: 500;
    }
    .hero-tree-card {
      border-radius: var(--radius-lg);
      border: 1px solid var(--border-subtle);
      padding: 18px 20px;
      box-shadow: var(--shadow-card);
    }
    .scn-pill {
      padding: 5px 11px;
      border-radius: 9999px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--text-secondary);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 120ms ease-out;
    }
    .scn-pill:hover {
      border-color: var(--border-strong);
      color: var(--text-primary);
    }
    .scn-danger-active {
      background: var(--danger-bg);
      color: var(--on-danger-bg);
      border-color: var(--danger);
    }
    .scn-warn-active {
      background: var(--warning-bg);
      color: var(--on-warning-bg);
      border-color: var(--warning);
    }
    .scn-ok-active {
      background: var(--success-bg);
      color: var(--on-success-bg);
      border-color: var(--success);
    }
    .world-tree-stage {
      width: 100%;
      overflow-x: auto;
    }
    .world-tree-svg {
      width: 100%;
      height: auto;
      display: block;
    }
    .wire {
      fill: none;
      stroke: var(--border-subtle);
      stroke-width: 2;
      stroke-dasharray: 5 4;
      stroke-linecap: round;
      transition: stroke 180ms ease;
    }
    .wire-active {
      stroke: var(--success);
      stroke-width: 3;
      stroke-dasharray: 10 5;
    }
    .wire-warn {
      stroke: var(--warning);
      stroke-width: 3;
      stroke-dasharray: 10 5;
    }
    .wire-danger {
      stroke: var(--danger);
      stroke-width: 3;
      stroke-dasharray: 10 5;
    }
    .wire-flow {
      animation: yggTreePulse 1.1s linear infinite;
    }
    @keyframes yggTreePulse {
      to { stroke-dashoffset: -30; }
    }
    .svg-node {
      fill: var(--bg-surface);
      stroke: var(--border-subtle);
      stroke-width: 1.5;
      transition: all 180ms ease;
    }
    .svg-node-active {
      stroke: var(--success);
      stroke-width: 2;
    }
    .svg-node-dim {
      fill: var(--bg-surface-low);
      opacity: 0.62;
    }
    .svg-fruit-danger {
      fill: var(--danger-bg);
      stroke: var(--danger);
      stroke-width: 2.2;
    }
    .svg-fruit-warn {
      fill: var(--warning-bg);
      stroke: var(--warning);
      stroke-width: 2.2;
    }
    .svg-fruit-ok {
      fill: var(--success-bg);
      stroke: var(--success);
      stroke-width: 2.2;
    }
    .svg-tag {
      fill: var(--text-secondary);
      font-family: var(--font-body);
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.06em;
    }
    .svg-mono-accent {
      fill: var(--accent);
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 700;
    }
    .svg-code {
      fill: var(--text-primary);
      font-family: var(--font-mono);
      font-size: 12px;
      font-weight: 600;
    }
    .svg-sub {
      fill: var(--text-secondary);
      font-family: var(--font-mono);
      font-size: 10.5px;
    }
    .svg-fruit-title {
      fill: var(--text-primary);
      font-family: var(--font-display);
      font-size: 13px;
      font-weight: 700;
    }
    .tree-footer-bar {
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px solid var(--border-subtle);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .pillar-card {
      text-decoration: none;
      color: inherit;
      display: flex;
      flex-direction: column;
      transition: transform 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
    }
    .pillar-card:hover {
      transform: translateY(-2px);
      border-color: var(--accent);
    }
    .pillar-title {
      margin: 0 0 6px;
      font-size: 15.5px;
      line-height: 1.3;
    }
    .pillar-desc {
      margin: 0;
      font-size: 13px;
      line-height: 1.55;
    }
    .ecosystem-strip {
      background: var(--bg-surface);
    }
    @media (max-width: 1040px) {
      .hero-grid { grid-template-columns: 1fr; }
      .stats-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
  `],
})
export class HomePage implements OnInit {
  private readonly router = inject(Router);
  readonly metadataFacade = inject(MetadataFacade);
  readonly mandatorFacade = inject(MandatorFacade);
  readonly onboardingFacade = inject(OnboardingFacade);
  readonly observabilityFacade = inject(ObservabilityFacade);

  readonly scenarios = HERO_SCENARIOS;
  readonly scenarioId = signal<DemoScenarioId>('BLOCK');
  readonly activeScenario = computed(() => HERO_SCENARIOS[this.scenarioId()]);

  readonly operatorCount = computed(() => this.metadataFacade.metadata()?.operators.length ?? 47);
  readonly aggregatorCount = computed(() => this.metadataFacade.metadata()?.counterAggregations.length ?? 11);
  readonly storageLabel = computed(() => {
    const s = this.metadataFacade.storageStatus();
    return s ? `${s.databaseProvider} / ${s.cacheProvider}` : 'SQLITE';
  });

  ngOnInit(): void {
    void this.observabilityFacade.load(this.mandatorFacade.selectedMandatorId());
  }

  selectScenario(id: DemoScenarioId): void {
    this.scenarioId.set(id);
  }

  async launchPixDemo(): Promise<void> {
    await this.onboardingFacade.provisionPixDemoScenario();
    void this.router.navigate(['/playground']);
  }
}
