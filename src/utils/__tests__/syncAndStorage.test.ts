import { describe, expect, it } from 'vitest';
import { createEmptyState, isPlannerStateEmpty } from '../storage';
import {
  decideCloudSyncAction,
  shouldBlockPushAsConflict,
  stripUndefinedDeep,
} from '../syncDecision';

describe('isPlannerStateEmpty', () => {
  it('retorna true para um estado recém-criado vazio', () => {
    expect(isPlannerStateEmpty(createEmptyState())).toBe(true);
  });

  it('retorna false quando há dados apenas em projects, studyCourses ou wishlist', () => {
    const withProject = createEmptyState();
    withProject.projects.push({
      id: 'p1',
      title: 'Portfólio',
      area: 'Carreira',
      status: 'active',
      nextStep: 'Deploy',
      progress: 50,
    });
    expect(isPlannerStateEmpty(withProject)).toBe(false);

    const withCourse = createEmptyState();
    withCourse.studyCourses.push({
      id: 'c1',
      name: 'Projeto Final',
      semester: '2027.1',
      ects: 12,
      status: 'active',
      assessments: [],
    });
    expect(isPlannerStateEmpty(withCourse)).toBe(false);

    const withWish = createEmptyState();
    withWish.wishlist.push({
      id: 'w1',
      title: 'Monitor',
      category: 'Tecnologia',
      estimatedCost: 250,
      priority: 'medium',
      status: 'wanted',
    });
    expect(isPlannerStateEmpty(withWish)).toBe(false);
  });
});

describe('decideCloudSyncAction & shouldBlockPushAsConflict', () => {
  it('faz push quando não há documento na nuvem', () => {
    expect(
      decideCloudSyncAction({
        cloudMeta: null,
        localDeviceId: 'dev-a',
        lastKnownCloudUpdatedAt: null,
        localIsEmpty: false,
      })
    ).toBe('push');
  });

  it('baixa silenciosamente (pull_silent) quando aparelho local está vazio e nuvem é de outro aparelho', () => {
    expect(
      decideCloudSyncAction({
        cloudMeta: { updatedAt: '2027-01-10T10:00:00.000Z', updatedByDevice: 'dev-b' },
        localDeviceId: 'dev-a',
        lastKnownCloudUpdatedAt: null,
        localIsEmpty: true,
      })
    ).toBe('pull_silent');
  });

  it('detecta conflito quando outro aparelho atualizou a nuvem e o aparelho local tem dados', () => {
    expect(
      decideCloudSyncAction({
        cloudMeta: { updatedAt: '2027-01-10T10:05:00.000Z', updatedByDevice: 'dev-b' },
        localDeviceId: 'dev-a',
        lastKnownCloudUpdatedAt: '2027-01-10T10:00:00.000Z',
        localIsEmpty: false,
      })
    ).toBe('conflict');
  });

  it('permite push quando o último envio da nuvem foi do mesmo aparelho', () => {
    expect(
      decideCloudSyncAction({
        cloudMeta: { updatedAt: '2027-01-10T10:05:00.000Z', updatedByDevice: 'dev-a' },
        localDeviceId: 'dev-a',
        lastKnownCloudUpdatedAt: '2027-01-10T10:00:00.000Z',
        localIsEmpty: false,
      })
    ).toBe('push');
  });

  it('bloqueia auto-push transacional quando outro aparelho escreveu mais recentemente', () => {
    expect(
      shouldBlockPushAsConflict({
        existingMeta: { updatedAt: '2027-01-10T10:05:00.000Z', updatedByDevice: 'dev-b' },
        localDeviceId: 'dev-a',
        lastKnownCloudUpdatedAt: '2027-01-10T10:00:00.000Z',
      })
    ).toBe(true);

    expect(
      shouldBlockPushAsConflict({
        existingMeta: { updatedAt: '2027-01-10T10:00:00.000Z', updatedByDevice: 'dev-b' },
        localDeviceId: 'dev-a',
        lastKnownCloudUpdatedAt: '2027-01-10T10:00:00.000Z',
      })
    ).toBe(false);
  });
});

describe('stripUndefinedDeep', () => {
  it('remove propriedades undefined recursivamente preservando arrays e valores válidos', () => {
    const input = {
      a: 1,
      b: undefined,
      nested: { x: 'ok', y: undefined },
      list: [{ id: '1', opt: undefined }, { id: '2', opt: 'yes' }],
    };
    expect(stripUndefinedDeep(input)).toEqual({
      a: 1,
      nested: { x: 'ok' },
      list: [{ id: '1' }, { id: '2', opt: 'yes' }],
    });
  });
});
