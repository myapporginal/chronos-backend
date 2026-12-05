export const committeeWriteLock = (tableName: string) => ({
  mode: 'pessimistic_write' as const,
  tables: [tableName],
});
