import { describe, expect, it } from 'vitest';
import {
  getISOWeekNumber,
  getPortugalHolidays,
  getWeekDates,
  getYearProgress,
  isLeapYear,
  isValidISODate,
} from '../dates2027';

describe('dates2027 utilities', () => {
  it('valida datas ISO incluindo anos bissextos', () => {
    expect(isValidISODate('2027-02-28')).toBe(true);
    expect(isValidISODate('2027-02-29')).toBe(false);
    expect(isValidISODate('2028-02-29')).toBe(true);
    expect(isValidISODate('2027-13-01')).toBe(false);
    expect(isValidISODate('invalido')).toBe(false);
  });

  it('calcula anos bissextos corretamente', () => {
    expect(isLeapYear(2027)).toBe(false);
    expect(isLeapYear(2028)).toBe(true);
    expect(isLeapYear(2100)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
  });

  it('calcula feriados móveis de Portugal corretamente para 2026, 2027 e 2028', () => {
    const h2026 = getPortugalHolidays(2026);
    expect(h2026.find((h) => h.title === 'Domingo de Páscoa')?.date).toBe('2026-04-05');

    const h2027 = getPortugalHolidays(2027);
    expect(h2027).toHaveLength(13);
    expect(h2027.find((h) => h.title === 'Sexta-feira Santa')?.date).toBe('2027-03-26');
    expect(h2027.find((h) => h.title === 'Domingo de Páscoa')?.date).toBe('2027-03-28');
    expect(h2027.find((h) => h.title === 'Corpo de Deus')?.date).toBe('2027-05-27');

    const h2028 = getPortugalHolidays(2028);
    expect(h2028.find((h) => h.title === 'Domingo de Páscoa')?.date).toBe('2028-04-16');
  });

  it('calcula progresso do ano imune a DST', () => {
    expect(getYearProgress('2027-01-01')).toEqual({
      year: 2027,
      dayOfYear: 1,
      totalDays: 365,
      percent: 0,
    });
    expect(getYearProgress('2027-12-31')).toEqual({
      year: 2027,
      dayOfYear: 365,
      totalDays: 365,
      percent: 100,
    });
    expect(getYearProgress('2028-12-31').totalDays).toBe(366);
  });

  it('gera 7 datas da semana começando na segunda-feira e semana ISO correta', () => {
    const week = getWeekDates('2027-01-06'); // Quarta-feira
    expect(week).toHaveLength(7);
    expect(week[0]).toBe('2027-01-04'); // Segunda
    expect(week[6]).toBe('2027-01-10'); // Domingo
    expect(getISOWeekNumber('2027-01-04')).toBe(1);
  });
});
