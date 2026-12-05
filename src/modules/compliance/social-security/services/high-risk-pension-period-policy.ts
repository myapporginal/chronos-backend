interface DatePeriod {
  startDate: string;
  endDate: string | null;
}

export function periodsOverlap(left: DatePeriod, right: DatePeriod): boolean {
  const openEnd = '9999-12-31';
  return (
    left.startDate <= (right.endDate ?? openEnd) &&
    right.startDate <= (left.endDate ?? openEnd)
  );
}
