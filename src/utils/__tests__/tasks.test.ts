import { describe, expect, it } from 'vitest';
import type { TaskItem } from '../../types/planner';
import { cycleTaskPriority, formatRelativeTaskDate, sortTasks } from '../tasks';

describe('tasks utilities', () => {
  it('ordena tarefas por: não concluídas -> Top 3 -> Alta -> Média -> Baixa -> data', () => {
    const sample: TaskItem[] = [
      { id: '1', title: 'Baixa hoje', date: '2026-12-16', priority: 'low', done: false },
      { id: '2', title: 'Concluída alta', date: '2026-12-16', priority: 'high', isTop3: true, done: true },
      { id: '3', title: 'Alta amanhã', date: '2026-12-17', priority: 'high', done: false },
      { id: '4', title: 'Alta hoje', date: '2026-12-16', priority: 'high', done: false },
      { id: '5', title: 'Média hoje Top3', date: '2026-12-16', priority: 'medium', isTop3: true, done: false },
    ];

    const sorted = sortTasks(sample).map((t) => t.id);
    expect(sorted).toEqual(['5', '4', '3', '1', '2']);
  });

  it('alterna prioridades em ciclo baixa -> média -> alta -> baixa', () => {
    expect(cycleTaskPriority('low')).toBe('medium');
    expect(cycleTaskPriority('medium')).toBe('high');
    expect(cycleTaskPriority('high')).toBe('low');
  });

  it('formata datas relativas de tarefa', () => {
    expect(formatRelativeTaskDate('inbox', '2026-12-16')).toBe('Inbox');
    expect(formatRelativeTaskDate('2026-12-16', '2026-12-16')).toBe('Hoje');
    expect(formatRelativeTaskDate('2026-12-17', '2026-12-16')).toBe('Amanhã');
  });
});
