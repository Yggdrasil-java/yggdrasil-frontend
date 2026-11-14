import { Component, EventEmitter, Input, Output, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MetadataFacade } from '../../application/metadata.facade';
import { OperatorMetadata } from '../../domain/metadata.models';
import {
  ConditionGroup,
  ConditionLeaf,
  ConditionNode,
  LogicalOperator,
  createDefaultConditionGroup,
  createDefaultConditionLeaf,
} from '../../domain/condition.models';

let nextDatalistUid = 1;

@Component({
  selector: 'ygg-condition-tree-builder',
  standalone: true,
  imports: [CommonModule, FormsModule, ConditionTreeBuilderComponent],
  template: `
    @if (node.type === 'GROUP') {
      <div class="group-box" [class.group-or]="asGroup(node).operator === 'OR'" [class.group-not]="asGroup(node).operator === 'NOT'">
        <div class="row group-toolbar">
          <div class="logic-pills">
            @for (op of logicalOperators; track op) {
              <button
                type="button"
                class="logic-btn"
                [class.logic-btn-active]="asGroup(node).operator === op"
                [disabled]="readonly"
                (click)="asGroup(node).operator = op"
              >
                {{ op }}
              </button>
            }
          </div>

          @if (!readonly) {
            <button class="btn btn-xs" type="button" (click)="addCondition(asGroup(node))">
              + Condição
            </button>
            <button class="btn btn-xs" type="button" (click)="addGroup(asGroup(node), 'OR')">
              + Subgrupo (OU)
            </button>
            <button class="btn btn-xs" type="button" (click)="addGroup(asGroup(node), 'AND')">
              + Subgrupo (E)
            </button>
            <span class="chip-sep"></span>
            <button class="quick-chip" type="button" title="Inserir filtro de valor" (click)="addPreset(asGroup(node), 'AMOUNT')">
              + Valor
            </button>
            <button class="quick-chip" type="button" title="Inserir filtro de lista restritiva" (click)="addPreset(asGroup(node), 'LIST')">
              + Lista
            </button>
            <button class="quick-chip" type="button" title="Inserir filtro de país" (click)="addPreset(asGroup(node), 'COUNTRY')">
              + País
            </button>
            <button class="quick-chip" type="button" title="Inserir filtro de horário" (click)="addPreset(asGroup(node), 'TIME')">
              + Horário
            </button>
          }

          <span class="spacer"></span>
          @if (!readonly && removable) {
            <button class="btn btn-danger btn-xs" type="button" (click)="removed.emit()">Remover grupo</button>
          }
        </div>

        <div class="group-children">
          @for (child of asGroup(node).children; track $index) {
            <ygg-condition-tree-builder
              [node]="child"
              [readonly]="readonly"
              [removable]="asGroup(node).children.length > 1"
              [fieldSuggestions]="fieldSuggestions"
              [listId]="effectiveListId"
              (nodeChange)="replaceChild(asGroup(node), $index, $event)"
              (duplicated)="duplicateChild(asGroup(node), $index)"
              (removed)="removeChild(asGroup(node), $index)"
            />
          }
        </div>
      </div>
    } @else {
      <div class="row leaf-row">
        <input
          class="input mono leaf-field"
          [(ngModel)]="asLeaf(node).field"
          [disabled]="readonly"
          placeholder="campo (ex: amount)"
          [attr.list]="fieldSuggestions.length ? effectiveListId : null"
        />

        <select class="select mono leaf-op" [(ngModel)]="asLeaf(node).operator" [disabled]="readonly">
          @for (group of groupedOperators(); track group.category) {
            <optgroup [label]="group.category">
              @for (op of group.items; track op.code) {
                <option [value]="op.code">{{ op.code }}</option>
              }
            </optgroup>
          }
        </select>

        @if (operatorRequiresValue(asLeaf(node).operator)) {
          @if (!asLeaf(node).valueField && !isFieldCompareOpen(asLeaf(node))) {
            <input
              class="input mono leaf-val"
              [ngModel]="formatValue(asLeaf(node).value)"
              (ngModelChange)="updateScalarOrJsonValue(asLeaf(node), $event)"
              [disabled]="readonly"
              [placeholder]="placeholderForOperator(asLeaf(node).operator)"
            />
          } @else {
            <input
              class="input mono leaf-val"
              [(ngModel)]="asLeaf(node).valueField"
              [disabled]="readonly"
              placeholder="outro campo (ex: avg_amount_30d)"
              [attr.list]="fieldSuggestions.length ? effectiveListId : null"
            />
            <input
              class="input mono"
              type="number"
              step="0.1"
              style="width: 78px;"
              [(ngModel)]="asLeaf(node).valueFactor"
              [disabled]="readonly"
              title="Multiplicador opcional (ex: 2.5 = 2.5x o campo)"
              placeholder="× fator"
            />
          }

          @if (!readonly) {
            <button
              type="button"
              class="btn btn-xs mono"
              [class.btn-primary]="!!asLeaf(node).valueField || isFieldCompareOpen(asLeaf(node))"
              title="Alternar entre valor fixo e comparação com outro campo (valueField × fator)"
              (click)="toggleFieldCompare(asLeaf(node))"
            >
              fx
            </button>
          }
        }

        @if (!readonly) {
          <div class="row" style="gap: 4px;">
            <button
              type="button"
              class="btn btn-xs"
              title="Adicionar outra condição com E (AND)"
              (click)="wrapInGroup('AND')"
            >
              + E
            </button>
            <button
              type="button"
              class="btn btn-xs"
              title="Adicionar condição alternativa com OU (OR)"
              (click)="wrapInGroup('OR')"
            >
              + OU
            </button>
            @if (removable) {
              <button
                type="button"
                class="btn btn-xs"
                title="Duplicar esta condição"
                (click)="duplicated.emit()"
              >
                <span class="material-symbols-outlined" style="font-size: 14px;">content_copy</span>
              </button>
              <button
                class="btn btn-danger btn-xs"
                type="button"
                title="Remover condição"
                (click)="removed.emit()"
              >
                ×
              </button>
            }
          </div>
        }
      </div>
    }

    @if (!listId && fieldSuggestions.length) {
      <datalist [id]="effectiveListId">
        @for (field of fieldSuggestions; track field) {
          <option [value]="field"></option>
        }
      </datalist>
    }
  `,
  styles: [`
    .group-box {
      background: var(--bg-surface-low);
      border: 1px solid var(--border-subtle);
      border-left: 3px solid var(--accent);
      border-radius: 10px;
      padding: 10px;
    }
    .group-or {
      border-left-color: var(--warning);
    }
    .group-not {
      border-left-color: var(--danger);
    }
    .group-toolbar {
      margin-bottom: 8px;
      gap: 6px;
      flex-wrap: wrap;
    }
    .logic-pills {
      display: inline-flex;
      border-radius: 7px;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      padding: 2px;
      gap: 2px;
    }
    .logic-btn {
      padding: 3px 9px;
      border-radius: 5px;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
    }
    .logic-btn-active {
      background: var(--accent);
      color: var(--on-accent);
    }
    .chip-sep {
      width: 1px;
      height: 16px;
      background: var(--border-subtle);
      margin: 0 2px;
    }
    .quick-chip {
      padding: 3px 8px;
      border-radius: 9999px;
      border: 1px dashed var(--border-strong);
      background: transparent;
      color: var(--text-secondary);
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }
    .quick-chip:hover {
      border-color: var(--accent);
      color: var(--accent);
      background: var(--accent-soft);
    }
    .group-children {
      display: grid;
      gap: 8px;
      padding-left: 12px;
      border-left: 2px solid var(--border-subtle);
    }
    .leaf-row {
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: 8px;
      padding: 8px;
      gap: 6px;
      flex-wrap: wrap;
    }
    .leaf-field {
      width: 175px;
      min-width: 130px;
    }
    .leaf-op {
      width: 215px;
      min-width: 165px;
    }
    .leaf-val {
      flex: 1;
      min-width: 140px;
    }
  `],
})
export class ConditionTreeBuilderComponent {
  readonly metadataFacade = inject(MetadataFacade);
  readonly logicalOperators: LogicalOperator[] = ['AND', 'OR', 'NOT'];

  private readonly ownListId = `ygg-fields-${nextDatalistUid++}`;
  private readonly fieldCompareOpen = new WeakSet<ConditionLeaf>();

  @Input({ required: true }) node!: ConditionNode;
  @Input() readonly = false;
  @Input() removable = false;
  @Input() fieldSuggestions: string[] = [];
  @Input() listId?: string;
  @Output() nodeChange = new EventEmitter<ConditionNode>();
  @Output() duplicated = new EventEmitter<void>();
  @Output() removed = new EventEmitter<void>();

  get effectiveListId(): string {
    return this.listId ?? this.ownListId;
  }

  readonly groupedOperators = computed(() => {
    const ops = this.metadataFacade.metadata()?.operators ?? [];
    const byCat = new Map<string, OperatorMetadata[]>();
    for (const op of ops) {
      const list = byCat.get(op.category) ?? [];
      list.push(op);
      byCat.set(op.category, list);
    }
    return Array.from(byCat.entries()).map(([category, items]) => ({ category, items }));
  });

  asGroup(node: ConditionNode): ConditionGroup {
    return node as ConditionGroup;
  }

  asLeaf(node: ConditionNode): ConditionLeaf {
    return node as ConditionLeaf;
  }

  operatorRequiresValue(code: string): boolean {
    return this.metadataFacade.operatorsByCode().get(code)?.requiresValue ?? true;
  }

  placeholderForOperator(code: string): string {
    if (code === 'TIME_OF_DAY_BETWEEN') return '["00:00", "05:59"]';
    if (code === 'BETWEEN' || code === 'NOT_BETWEEN') return '[1000, 5000]';
    if (code === 'IN' || code === 'NOT_IN') return '["RU", "KP", "IR"]';
    if (code === 'IN_LIST' || code === 'NOT_IN_LIST' || code === 'PREFIX_IN_LIST') return 'nome_da_lista';
    if (code === 'IP_IN_CIDR' || code === 'IP_NOT_IN_CIDR') return '192.168.0.0/16';
    if (code === 'MATCHES_REGEX' || code === 'NOT_MATCHES_REGEX') return '^[0-9]{11}$';
    return 'valor (ex: 3000 ou texto)';
  }

  isFieldCompareOpen(leaf: ConditionLeaf): boolean {
    return this.fieldCompareOpen.has(leaf);
  }

  toggleFieldCompare(leaf: ConditionLeaf): void {
    if (leaf.valueField || this.fieldCompareOpen.has(leaf)) {
      this.fieldCompareOpen.delete(leaf);
      leaf.valueField = null;
      leaf.valueFactor = null;
    } else {
      this.fieldCompareOpen.add(leaf);
      leaf.value = null;
    }
  }

  wrapInGroup(operator: LogicalOperator): void {
    const currentLeaf = this.asLeaf(this.node);
    const wrapped: ConditionGroup = {
      type: 'GROUP',
      operator,
      children: [
        currentLeaf,
        createDefaultConditionLeaf(currentLeaf.field || 'amount', 'GREATER_THAN', 1000),
      ],
    };
    this.node = wrapped;
    this.nodeChange.emit(wrapped);
  }

  addCondition(group: ConditionGroup): void {
    group.children.push(createDefaultConditionLeaf());
  }

  addGroup(group: ConditionGroup, operator: LogicalOperator = 'AND'): void {
    group.children.push(createDefaultConditionGroup(operator));
  }

  addPreset(group: ConditionGroup, kind: 'AMOUNT' | 'LIST' | 'COUNTRY' | 'TIME'): void {
    if (kind === 'AMOUNT') {
      group.children.push(createDefaultConditionLeaf('amount', 'GREATER_THAN_OR_EQUALS', 5000));
    } else if (kind === 'LIST') {
      group.children.push(createDefaultConditionLeaf('payee.pixKey', 'IN_LIST', 'blocked_pix_keys'));
    } else if (kind === 'COUNTRY') {
      group.children.push(createDefaultConditionLeaf('device.country', 'NOT_EQUALS', 'BR'));
    } else {
      group.children.push(createDefaultConditionLeaf('_timestamp', 'TIME_OF_DAY_BETWEEN', ['00:00', '05:59']));
    }
  }

  replaceChild(group: ConditionGroup, index: number, next: ConditionNode): void {
    group.children[index] = next;
  }

  duplicateChild(group: ConditionGroup, index: number): void {
    const clone = JSON.parse(JSON.stringify(group.children[index])) as ConditionNode;
    group.children.splice(index + 1, 0, clone);
  }

  removeChild(group: ConditionGroup, index: number): void {
    group.children.splice(index, 1);
  }

  formatValue(value: unknown): string {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value;
    return JSON.stringify(value);
  }

  updateScalarOrJsonValue(leaf: ConditionLeaf, raw: string): void {
    const trimmed = raw.trim();
    if (trimmed === '') {
      leaf.value = null;
      return;
    }
    if (trimmed === 'true') {
      leaf.value = true;
      return;
    }
    if (trimmed === 'false') {
      leaf.value = false;
      return;
    }
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
      leaf.value = Number(trimmed);
      return;
    }
    if ((trimmed.startsWith('[') && trimmed.endsWith(']')) || (trimmed.startsWith('{') && trimmed.endsWith('}'))) {
      try {
        leaf.value = JSON.parse(trimmed);
        return;
      } catch {
        // keep as raw string while typing
      }
    }
    leaf.value = raw;
  }
}
