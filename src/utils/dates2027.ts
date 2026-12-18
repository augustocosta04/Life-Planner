import type { CurrencyCode, ImportantDate, LocaleCode } from '../types/planner';

export const MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const WEEKDAYS_SHORT_PT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayISO(): string {
  return toISODate(new Date());
}

export function getDefault2027Date(): string {
  return getTodayISO();
}

export function isValidISODate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y || new Date().getFullYear(), (m || 1) - 1, d || 1);
}

export function getYearFromISO(iso: string): number {
  const parsed = Number(iso.slice(0, 4));
  return Number.isFinite(parsed) && parsed >= 1970 && parsed <= 2100
    ? parsed
    : new Date().getFullYear();
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

/** Algoritmo gregoriano anônimo (Meeus/Jones/Butcher) para o Domingo de Páscoa */
function getEasterDateUTC(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=Mar, 4=Apr
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

function addDaysUTC(date: Date, days: number): string {
  const next = new Date(date.getTime() + days * 86_400_000);
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, '0');
  const d = String(next.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Calcula os 13 feriados nacionais obrigatórios de Portugal para qualquer ano */
export function getPortugalHolidays(year: number): ImportantDate[] {
  const easter = getEasterDateUTC(year);
  const goodFriday = addDaysUTC(easter, -2);
  const easterSunday = addDaysUTC(easter, 0);
  const corpusChristi = addDaysUTC(easter, 60);

  return [
    { id: `h-pt-${year}-1`, date: `${year}-01-01`, title: 'Ano Novo', kind: 'holiday' },
    { id: `h-pt-${year}-2`, date: goodFriday, title: 'Sexta-feira Santa', kind: 'holiday' },
    { id: `h-pt-${year}-3`, date: easterSunday, title: 'Domingo de Páscoa', kind: 'holiday' },
    { id: `h-pt-${year}-4`, date: `${year}-04-25`, title: 'Dia da Liberdade', kind: 'holiday' },
    { id: `h-pt-${year}-5`, date: `${year}-05-01`, title: 'Dia do Trabalhador', kind: 'holiday' },
    { id: `h-pt-${year}-6`, date: corpusChristi, title: 'Corpo de Deus', kind: 'holiday' },
    { id: `h-pt-${year}-7`, date: `${year}-06-10`, title: 'Dia de Portugal', kind: 'holiday' },
    { id: `h-pt-${year}-8`, date: `${year}-08-15`, title: 'Assunção de Nossa Senhora', kind: 'holiday' },
    { id: `h-pt-${year}-9`, date: `${year}-10-05`, title: 'Implantação da República', kind: 'holiday' },
    { id: `h-pt-${year}-10`, date: `${year}-11-01`, title: 'Dia de Todos os Santos', kind: 'holiday' },
    { id: `h-pt-${year}-11`, date: `${year}-12-01`, title: 'Restauração da Independência', kind: 'holiday' },
    { id: `h-pt-${year}-12`, date: `${year}-12-08`, title: 'Imaculada Conceição', kind: 'holiday' },
    { id: `h-pt-${year}-13`, date: `${year}-12-25`, title: 'Natal', kind: 'holiday' },
  ];
}

export const HOLIDAYS_2027: ImportantDate[] = getPortugalHolidays(2027);

export function getMondayOfWeek(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const day = utc.getUTCDay(); // 0=Dom, 1=Seg...
  const diff = day === 0 ? -6 : 1 - day;
  return addDaysUTC(utc, diff);
}

export function getWeekDates(iso: string): string[] {
  const mondayISO = getMondayOfWeek(iso);
  const [y, m, d] = mondayISO.split('-').map(Number);
  const mondayUTC = new Date(Date.UTC(y, m - 1, d));
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    dates.push(addDaysUTC(mondayUTC, i));
  }
  return dates;
}

export function shiftDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  return addDaysUTC(utc, days);
}

export function formatDateShortPT(iso: string): string {
  const d = parseISODate(iso);
  const day = String(d.getDate()).padStart(2, '0');
  const month = MONTHS_PT[d.getMonth()]?.slice(0, 3) ?? '';
  return `${day} ${month}`;
}

export function formatDateLongPT(iso: string): string {
  const d = parseISODate(iso);
  const weekdayNames = [
    'Domingo',
    'Segunda-feira',
    'Terça-feira',
    'Quarta-feira',
    'Quinta-feira',
    'Sexta-feira',
    'Sábado',
  ];
  return `${weekdayNames[d.getDay()]}, ${d.getDate()} de ${MONTHS_PT[d.getMonth()]} de ${d.getFullYear()}`;
}

/** Progresso do ano usando Date.UTC (imune a horário de verão / DST) */
export function getYearProgress(iso: string): {
  year: number;
  dayOfYear: number;
  totalDays: number;
  percent: number;
} {
  const [y, m, d] = iso.split('-').map(Number);
  const year = y || new Date().getFullYear();
  const totalDays = getDaysInYear(year);
  const startUTC = Date.UTC(year, 0, 1);
  const curUTC = Date.UTC(year, (m || 1) - 1, d || 1);
  const dayOfYear = Math.floor((curUTC - startUTC) / 86_400_000) + 1;
  const clampedDay = Math.min(totalDays, Math.max(1, dayOfYear));
  return {
    year,
    dayOfYear: clampedDay,
    totalDays,
    percent: Math.min(100, Math.max(0, Math.round((clampedDay / totalDays) * 100))),
  };
}

/** Número da semana ISO-8601 (imune a DST) */
export function getISOWeekNumber(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
}

export function formatCurrency(
  amount: number,
  currency: CurrencyCode,
  locale: LocaleCode
): string {
  return amount.toLocaleString(locale, {
    style: 'currency',
    currency,
  });
}

export function getCurrencySymbol(currency: CurrencyCode): string {
  if (currency === 'EUR') return '€';
  if (currency === 'BRL') return 'R$';
  return '$';
}
