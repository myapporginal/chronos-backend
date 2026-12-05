const MILLISECONDS_PER_DAY = 86_400_000;
const DEFAULT_WORKING_WEEKDAYS = [1, 2, 3, 4, 5];

export function addBusinessDays(
  anchorDate: string,
  days: number,
  workingWeekdays = DEFAULT_WORKING_WEEKDAYS,
): string {
  let cursor = parseDate(anchorDate);
  let counted = 0;

  while (counted < days) {
    cursor = new Date(cursor.getTime() + MILLISECONDS_PER_DAY);
    const candidate = formatDate(cursor);
    if (
      workingWeekdays.includes(cursor.getUTCDay()) &&
      !isColombianHoliday(candidate)
    ) {
      counted += 1;
    }
  }

  return formatDate(cursor);
}

export function addCalendarDays(anchorDate: string, days: number): string {
  const anchor = parseDate(anchorDate);
  return formatDate(new Date(anchor.getTime() + days * MILLISECONDS_PER_DAY));
}

export function isColombianHoliday(date: string): boolean {
  const year = Number(date.slice(0, 4));
  return colombianHolidays(year).has(date);
}

export function colombianHolidays(year: number): Set<string> {
  const holidays = new Set<string>();
  const fixed = [
    [1, 1],
    [5, 1],
    [7, 20],
    [8, 7],
    [12, 8],
    [12, 25],
  ];
  const mondayObserved = [
    [1, 6],
    [3, 19],
    [6, 29],
    [8, 15],
    [10, 12],
    [11, 1],
    [11, 11],
  ];

  for (const [month, day] of fixed) {
    holidays.add(formatParts(year, month, day));
  }
  for (const [month, day] of mondayObserved) {
    holidays.add(formatDate(nextMonday(dateFromParts(year, month, day))));
  }

  const easter = easterSunday(year);
  for (const offset of [-3, -2, 43, 64, 71]) {
    holidays.add(
      formatDate(new Date(easter.getTime() + offset * MILLISECONDS_PER_DAY)),
    );
  }
  return holidays;
}

function easterSunday(year: number): Date {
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
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return dateFromParts(year, month, day);
}

function nextMonday(date: Date): Date {
  const daysUntilMonday = (8 - date.getUTCDay()) % 7;
  return new Date(date.getTime() + daysUntilMonday * MILLISECONDS_PER_DAY);
}

function parseDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return dateFromParts(year, month, day);
}

function dateFromParts(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day));
}

function formatParts(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatDate(date: Date): string {
  return formatParts(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
  );
}
