import type { Pool, PoolConfig } from 'pg';
import pg from 'pg';
import { getEnv } from '../../env.js';
import getLogger from '../../logger.js';
import { getDbSslConfig } from './ssl.js';

const { Pool: DbPool } = pg;

const {
  PLANDEV_DB: database,
  PLANDEV_DB_HOST: host,
  PLANDEV_DB_PORT: port,
  PLANDEV_DB_SSL_MODE: sslMode,
  PLANDEV_DB_SSL_ROOT_CERT: sslRootCert,
  GATEWAY_DB_USER: user,
  GATEWAY_DB_PASSWORD: password,
} = getEnv();

const logger = getLogger('packages/db/db');

// Validated at import time (outside init's try/catch) so an invalid TLS configuration fails at startup.
// `undefined` means unset: the `ssl` key is omitted to keep node-postgres defaults.
const ssl = getDbSslConfig(sslMode, sslRootCert, host);

export class DbMerlin {
  private static pool: Pool;

  static getDb(): Pool {
    return DbMerlin.pool;
  }

  static async init(): Promise<void> {
    try {
      const config: PoolConfig = {
        database,
        host,
        password,
        port: parseInt(port, 10),
        user,
        ...(ssl === undefined ? {} : { ssl }),
      };
      DbMerlin.pool = new DbPool(config);
    } catch (error) {
      logger.error(error);
    }
  }
}
