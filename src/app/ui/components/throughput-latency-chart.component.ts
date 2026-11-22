import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ThroughputBucketMetrics } from '../../domain/observability.models';
import { TranslatePipe } from './translate.pipe';

@Component({
  selector: 'ygg-throughput-latency-chart',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  template: `
    <div class="chart-box">
      <div class="row" style="margin-bottom: 10px;">
        <strong>{{ 'chart.title' | t }}</strong>
        <span class="spacer"></span>
        <span class="legend"><span class="swatch swatch-eval"></span> {{ 'chart.evaluations' | t }}</span>
        <span class="legend"><span class="swatch swatch-alert"></span> {{ 'chart.alerts' | t }}</span>
        <span class="legend"><span class="swatch swatch-latency"></span> {{ 'chart.avgLatency' | t }}</span>
      </div>

      <svg [attr.viewBox]="'0 0 ' + width + ' ' + height" class="chart-svg">
        <!-- Horizontal grid lines -->
        @for (ratio of [0, 0.25, 0.5, 0.75, 1]; track ratio) {
          <line
            [attr.x1]="padLeft"
            [attr.x2]="width - padRight"
            [attr.y1]="padTop + plotHeight * (1 - ratio)"
            [attr.y2]="padTop + plotHeight * (1 - ratio)"
            stroke="#1e293b"
            stroke-width="1"
          />
          <text
            [attr.x]="padLeft - 6"
            [attr.y]="padTop + plotHeight * (1 - ratio) + 4"
            text-anchor="end"
            fill="#64748b"
            font-size="10"
            font-family="JetBrains Mono, monospace"
          >
            {{ Math.round(maxEvaluations() * ratio) }}
          </text>
          <text
            [attr.x]="width - padRight + 6"
            [attr.y]="padTop + plotHeight * (1 - ratio) + 4"
            text-anchor="start"
            fill="#38bdf8"
            font-size="10"
            font-family="JetBrains Mono, monospace"
          >
            {{ Math.round(maxLatency() * ratio) }}us
          </text>
        }

        <!-- Bars for evaluations & alerts -->
        @for (bucket of buckets; track bucket.bucketStart; let i = $index) {
          <g>
            <rect
              [attr.x]="barX(i)"
              [attr.y]="evalBarY(bucket.evaluations)"
              [attr.width]="barWidth()"
              [attr.height]="evalBarHeight(bucket.evaluations)"
              rx="2"
              fill="rgba(16, 185, 129, 0.35)"
              stroke="#10b981"
              stroke-width="0.8"
            >
              <title>{{ formatTime(bucket.bucketStart) }} — {{ bucket.evaluations }} avaliacoes, {{ bucket.alerts }} alertas, {{ bucket.errors }} erros, {{ bucket.averageLatencyMicros | number:'1.0-1' }} us</title>
            </rect>
            @if (bucket.alerts > 0) {
              <rect
                [attr.x]="barX(i)"
                [attr.y]="evalBarY(bucket.alerts)"
                [attr.width]="barWidth()"
                [attr.height]="evalBarHeight(bucket.alerts)"
                rx="2"
                fill="rgba(239, 68, 68, 0.7)"
              />
            }
            @if (i % 5 === 0 || i === buckets.length - 1) {
              <text
                [attr.x]="barCenterX(i)"
                [attr.y]="height - 8"
                text-anchor="middle"
                fill="#64748b"
                font-size="10"
                font-family="JetBrains Mono, monospace"
              >
                {{ formatTime(bucket.bucketStart) }}
              </text>
            }
          </g>
        }

        <!-- Latency polyline -->
        @if (latencyPolyline()) {
          <polyline
            [attr.points]="latencyPolyline()"
            fill="none"
            stroke="#38bdf8"
            stroke-width="2"
            stroke-linejoin="round"
            stroke-linecap="round"
          />
          @for (bucket of buckets; track bucket.bucketStart; let i = $index) {
            @if (bucket.evaluations > 0) {
              <circle
                [attr.cx]="barCenterX(i)"
                [attr.cy]="latencyY(bucket.averageLatencyMicros)"
                r="3"
                fill="#38bdf8"
              >
                <title>{{ formatTime(bucket.bucketStart) }} — Latencia media: {{ bucket.averageLatencyMicros | number:'1.0-1' }} us</title>
              </circle>
            }
          }
        }
      </svg>
    </div>
  `,
  styles: [`
    .chart-box {
      width: 100%;
    }
    .chart-svg {
      width: 100%;
      height: auto;
      display: block;
      background: var(--bg-surface-low);
      border-radius: 8px;
      border: 1px solid var(--border-subtle);
    }
    .legend {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 11.5px;
      color: var(--text-secondary);
    }
    .swatch {
      width: 10px;
      height: 10px;
      border-radius: 2px;
      display: inline-block;
    }
    .swatch-eval { background: #10b981; }
    .swatch-alert { background: #ef4444; }
    .swatch-latency { background: #38bdf8; }
  `],
})
export class ThroughputLatencyChartComponent {
  @Input() buckets: ThroughputBucketMetrics[] = [];

  readonly Math = Math;
  readonly width = 760;
  readonly height = 220;
  readonly padLeft = 40;
  readonly padRight = 52;
  readonly padTop = 16;
  readonly padBottom = 26;
  readonly plotHeight = this.height - this.padTop - this.padBottom;
  readonly plotWidth = this.width - this.padLeft - this.padRight;

  maxEvaluations(): number {
    const max = Math.max(0, ...this.buckets.map((b) => b.evaluations));
    return max <= 0 ? 4 : max;
  }

  maxLatency(): number {
    const max = Math.max(0, ...this.buckets.map((b) => b.averageLatencyMicros));
    return max <= 0 ? 100 : max;
  }

  stepWidth(): number {
    return this.buckets.length > 0 ? this.plotWidth / this.buckets.length : this.plotWidth;
  }

  barWidth(): number {
    return Math.max(4, this.stepWidth() * 0.62);
  }

  barX(index: number): number {
    return this.padLeft + index * this.stepWidth() + (this.stepWidth() - this.barWidth()) / 2;
  }

  barCenterX(index: number): number {
    return this.padLeft + index * this.stepWidth() + this.stepWidth() / 2;
  }

  evalBarHeight(value: number): number {
    if (value <= 0) return 0;
    return Math.max(2, (value / this.maxEvaluations()) * this.plotHeight);
  }

  evalBarY(value: number): number {
    return this.padTop + this.plotHeight - this.evalBarHeight(value);
  }

  latencyY(micros: number): number {
    const ratio = Math.min(1, Math.max(0, micros / this.maxLatency()));
    return this.padTop + this.plotHeight * (1 - ratio);
  }

  latencyPolyline(): string {
    if (this.buckets.length === 0) return '';
    return this.buckets
      .map((b, i) => `${this.barCenterX(i).toFixed(1)},${this.latencyY(b.averageLatencyMicros).toFixed(1)}`)
      .join(' ');
  }

  formatTime(iso: string): string {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
}
