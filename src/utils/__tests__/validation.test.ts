import { describe, expect, it } from 'vitest';
import { validateAndMigratePlannerPayload } from '../validation';
import { parseFirebaseConfigInput } from '../firebase';

describe('validateAndMigratePlannerPayload', () => {
  it('rejeita payloads inválidos ou sem tasks/habits', () => {
    expect(validateAndMigratePlannerPayload(null).valid).toBe(false);
    expect(validateAndMigratePlannerPayload('texto').valid).toBe(false);
    expect(validateAndMigratePlannerPayload({ tasks: [] }).valid).toBe(false);
  });

  it('migra payload legado v1 para v2 preservando dados e normalizando chaves', () => {
    const legacyV1 = {
      theme: 'dark',
      selectedDate: '2027-02-15',
      tasks: [{ id: 't1', title: 'Estudar', date: '2027-02-15', priority: 'high', done: false }],
      habits: [{ id: 'h1', name: 'Água', period: 'morning', targetPerWeek: 12, color: '#0ea5e9', logs: {} }],
      goals: [{ id: 'g1', title: 'Meta 1', area: 'Saúde', quarter: 'Q1', progress: 150, keyResult: 'KR', done: false }],
      monthlyReviews: {
        0: { month: 0, wins: 'Bom início', challenges: '', adjustments: '', highlightMemory: 'Viagem', rating: 15 },
      },
      financeConfig: { monthlyBudget: 1500, savingsGoal2027: 8000, currentSaved: 1000 },
      wheelScores: {
        Q1: { Saude: 8, Carreira: 7, Financas: 6, Relacionamentos: 9, Estudos: 8, Lazer: 7, Espiritualidade: 7, Ambiente: 8 },
      },
    };

    const result = validateAndMigratePlannerPayload(legacyV1);
    expect(result.valid).toBe(true);
    expect(result.sourceSchemaVersion).toBe(1);
    expect(result.state?.financeConfig.savingsGoal).toBe(8000);
    expect(result.state?.habits[0].targetPerWeek).toBe(7); // clamped 1..7
    expect(result.state?.goals[0].progress).toBe(100); // clamped 0..100
    expect(result.state?.goals[0].done).toBe(true);
    expect(result.state?.monthlyReviews['2027-01']?.rating).toBe(10); // clamped 1..10
    expect(result.state?.wheelScores['2027-01']?.Saude).toBe(8); // Q1 migrado para 2027-01
  });
});

describe('parseFirebaseConfigInput', () => {
  it('faz parse seguro de bloco JS do console Firebase mesmo contendo URLs com https:', () => {
    const snippet = `
      // https://firebase.google.com/docs/web/setup
      const firebaseConfig = {
        apiKey: "AIzaSyTestKey123",
        authDomain: "meu-app.firebaseapp.com",
        projectId: "meu-app",
        storageBucket: "meu-app.firebasestorage.app",
        messagingSenderId: "123456789",
        appId: "1:123456789:web:abcdef123456"
      };
    `;
    const cfg = parseFirebaseConfigInput(snippet);
    expect(cfg).not.toBeNull();
    expect(cfg?.apiKey).toBe('AIzaSyTestKey123');
    expect(cfg?.projectId).toBe('meu-app');
    expect(cfg?.appId).toBe('1:123456789:web:abcdef123456');
  });

  it('retorna null quando faltam campos obrigatórios', () => {
    expect(parseFirebaseConfigInput('{ "apiKey": "only-key" }')).toBeNull();
  });
});
