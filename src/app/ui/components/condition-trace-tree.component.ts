import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ConditionTrace, GroupTrace, LeafTrace } from '../../domain/evaluation.models';

@Component({
  selector: 'ygg-condition-trace-tree',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (trace) {
      @if (isGroup(trace)) {
        <div class="trace-group" [class.trace-pass]="trace.matched" [class.trace-fail]="!trace.matched">
          <div class="row" style="margin-bottom: 6px;">
            <span class="badge" [class.badge-champion]="trace.matched" [class.badge-danger]="!trace.matched">
              {{ trace.matched ? 'TRUE' : 'FALSE' }}
            </span>
            <strong class="mono">{{ trace.operator }}</strong>
            <span class="muted">({{ trace.children.length }} filhos)</span>
          </div>
          <div class="trace-children">
            @for (child of trace.children; track $index) {
              <ygg-condition-trace-tree [trace]="child" />
            }
          </div>
        </div>
      } @else {
        @let leaf = asLeaf(trace);
        <div class="trace-leaf" [class.trace-pass]="leaf.matched" [class.trace-fail]="!leaf.matched">
          <span class="badge" [class.badge-champion]="leaf.matched" [class.badge-danger]="!leaf.matched">
            {{ leaf.matched ? 'MATCH' : 'MISS' }}
          </span>
          <span class="mono" style="color: #7dd3fc;">{{ leaf.field }}</span>
          <span class="badge badge-archived mono">{{ leaf.operator }}</span>
          <span class="mono">{{ formatValue(leaf.expectedValue) }}</span>
          @if (leaf.valueField) {
            <span class="muted mono">(campo: {{ leaf.valueField }})</span>
          }
          <span class="spacer"></span>
          <span class="muted">atual:</span>
          <code class="mono actual-pill">{{ formatValue(leaf.actualValue) }}</code>
        </div>
      }
    }
  `,
  styles: [`
    .trace-group {
      border-left: 2px solid var(--border-subtle);
      padding: 8px 0 8px 12px;
      margin: 6px 0;
      border-radius: 6px;
      background: var(--bg-surface-low);
    }
    .trace-children {
      padding-left: 10px;
    }
    .trace-leaf {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      padding: 7px 10px;
      margin: 5px 0;
      border-radius: 6px;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      font-size: 12.5px;
    }
    .trace-pass {
      border-left-color: var(--accent);
    }
    .trace-fail {
      border-left-color: rgba(239, 68, 68, 0.55);
    }
    .actual-pill {
      padding: 2px 7px;
      border-radius: 5px;
      background: #1e293b;
      color: #f8fafc;
    }
  `],
})
export class ConditionTraceTreeComponent {
  @Input({ required: true }) trace!: ConditionTrace;

  isGroup(node: ConditionTrace): node is GroupTrace {
    return node.type === 'GROUP';
  }

  asLeaf(node: ConditionTrace): LeafTrace {
    return node as LeafTrace;
  }

  formatValue(value: unknown): string {
    if (value === null || value === undefined) return 'null';
    if (typeof value === 'string') return `"${value}"`;
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }
}
