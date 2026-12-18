import type { TaskItem } from '../types/planner';
import { formatDateShortPT, shiftDays } from './dates2027';

const PRIORITY_RANK: Record<TaskItem['priority'], number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export function sortTasks(tasks: TaskItem[]): TaskItem[] {
  return tasks.slice().sort((a, b) => {
    // 1. Não concluídas primeiro; concluídas vão para o final
    if (a.done !== b.done) return a.done ? 1 : -1;

    // 2. Top 3 prioridades no topo
    const aTop = Boolean(a.isTop3);
    const bTop = Boolean(b.isTop3);
    if (aTop !== bTop) return aTop ? -1 : 1;

    // 3. Prioridade: Alta -> Média -> Baixa
    const pDiff = PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
    if (pDiff !== 0) return pDiff;

    // 4. Data mais próxima primeiro (inbox fica depois das datadas)
    if (a.date !== b.date) {
      if (a.date === 'inbox') return 1;
      if (b.date === 'inbox') return -1;
      return a.date.localeCompare(b.date);
    }

    return 0;
  });
}

export function cycleTaskPriority(current: TaskItem['priority']): TaskItem['priority'] {
  if (current === 'low') return 'medium';
  if (current === 'medium') return 'high';
  return 'low';
}

export function getPriorityLabel(priority: TaskItem['priority']): string {
  if (priority === 'high') return 'ALTA';
  if (priority === 'medium') return 'MÉDIA';
  return 'BAIXA';
}

export function getPriorityBadgeClass(priority: TaskItem['priority']): string {
  if (priority === 'high') return 'badge badge-danger';
  if (priority === 'medium') return 'badge badge-warning';
  return 'badge';
}

export function formatRelativeTaskDate(taskDate: string, todayISO: string): string {
  if (taskDate === 'inbox') return 'Inbox';
  if (taskDate === todayISO) return 'Hoje';
  if (taskDate === shiftDays(todayISO, 1)) return 'Amanhã';
  return formatDateShortPT(taskDate);
}
