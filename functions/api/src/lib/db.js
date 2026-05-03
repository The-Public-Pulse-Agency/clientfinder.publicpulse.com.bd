import { neon, neonConfig } from '@neondatabase/serverless';
import { Resource } from 'sst';

// Neon HTTP driver — no TCP pool, perfect for Lambda cold starts
neonConfig.fetchConnectionCache = true;

const sql = neon(Resource.DatabaseUrl.value);

/**
 * Run a parameterized query.
 * Usage: const r = await query`SELECT * FROM users WHERE id = ${id}`
 * Or:    const r = await query('SELECT * FROM users WHERE id = $1', [id])
 */
export async function query(text, params) {
  if (typeof text === 'string') {
    return sql(text, params || []);
  }
  // Tagged template literal usage
  return sql(text, params);
}

/**
 * Transaction helper - executes multiple statements atomically.
 * Note: Neon HTTP driver runs each query as a separate request,
 * so we use a single SQL string with semicolons + transaction block.
 *
 * For complex transactions that need conditional logic, use neon's
 * transaction() method or fall back to the WebSocket driver.
 */
export async function tx(statements) {
  return sql.transaction(statements);
}

export { sql };
