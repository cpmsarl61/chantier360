export type Field = {
  name: string;
  label: string;
  type: string;
  required?: boolean;
  target?: string;
  options?: Record<string, string>;
};

export const MAX_MONEY: number;
export const PROJECT_TYPES: Record<string, string>;
export const PROJECT_STATUSES: Record<string, string>;
export const PROJECT_ROLES: Record<string, string>;
export const STATE_LABELS: Record<string, string>;
export const MODULES: Record<string, { label: string; group: string; financial?: boolean; fields: Field[] }>;
export const TEMPLATE_TASKS: Record<string, string[]>;

export function canWrite(role: string, kind: string): boolean;
export function lineAmount(e: { quantity: number; unitPrice: number }): number;
export function taskProgress(w: Record<string, any[]>, task: any, approvedOnly?: boolean): number;
export function taskExecution(task: any): string;
