import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

// The local app uses the same prepared SQL and schema as the hosted Worker.
// Only the small subset used by Archive is needed. Keep batches atomic.
export function localDatabase(filename: string, schema: string) {
  const connection = new DatabaseSync(filename);
  connection.exec('PRAGMA busy_timeout=3000');
  if (!connection.prepare('PRAGMA user_version').get()?.user_version) {
    connection.exec('BEGIN;' + schema + '\nPRAGMA user_version=1;COMMIT;');
  }
  function statement(sql: string, args: SQLInputValue[] = []) {
    const make = () => connection.prepare(sql);
    return {
      bind: (...values: SQLInputValue[]) => statement(sql, values),
      first: async () => make().get(...args) ?? null,
      execute: () => ({ success: true, results: make().all(...args) }),
      all: async () => ({ success: true, results: make().all(...args) }),
      run: async () => ({ success: true, meta: make().run(...args) }),
    };
  }
  const db = {
    prepare: statement,
    async batch(statements: ReturnType<typeof statement>[]) {
      connection.exec('BEGIN');
      try {
        const responses = statements.map((s) => s.execute());
        connection.exec('COMMIT');
        return responses;
      } catch (err) {
        connection.exec('ROLLBACK');
        throw err;
      }
    },
  };
  return { db: db as unknown as D1Database, close: () => connection.close() };
}
