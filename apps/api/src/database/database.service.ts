import {
  Injectable,
  Inject,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePg, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { drizzle as drizzlePglite, type PgliteDatabase } from 'drizzle-orm/pglite';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Pool } from 'pg';
import { DEFAULT_MAPPINGS, SEED_STUDENT } from '@volumetric/shared';
import * as schema from './schema';

export const DATABASE_URL_TOKEN = Symbol('DATABASE_URL_TOKEN');

export type DrizzleDb = NodePgDatabase<typeof schema>;

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  public readonly db: DrizzleDb;
  private pool?: Pool;
  private pglite?: PGlite;
  private readonly isPglite: boolean;

  constructor(@Inject(DATABASE_URL_TOKEN) private readonly databaseUrl: string) {
    this.isPglite = databaseUrl.startsWith('pglite://');

    if (this.isPglite) {
      const target = databaseUrl.replace(/^pglite:\/\//, '');
      this.pglite = target === 'memory' || target === ':memory:' ? new PGlite() : new PGlite(target);
      this.db = drizzlePglite(this.pglite, { schema }) as unknown as DrizzleDb;
    } else {
      this.pool = new Pool({ connectionString: databaseUrl });
      this.db = drizzlePg(this.pool, { schema });
    }
  }

  async onModuleInit(): Promise<void> {
    if (this.isPglite) {
      await this.runMigrations();
      await this.seedDefaults();
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.close();
  }

  async executeRawSql(sqlText: string): Promise<void> {
    if (this.pglite) {
      await this.pglite.exec(sqlText);
      return;
    }
    if (this.pool) {
      await this.pool.query(sqlText);
    }
  }

  async runMigrations(): Promise<void> {
    const localMigrationsDir = resolve(__dirname, 'migrations');
    const sourceMigrationsDir = resolve(__dirname, '../../src/database/migrations');
    const migrationsDir = existsSync(localMigrationsDir)
      ? localMigrationsDir
      : sourceMigrationsDir;

    const sqlFiles = readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of sqlFiles) {
      const sqlText = readFileSync(resolve(migrationsDir, file), 'utf-8');
      await this.executeRawSql(sqlText);
    }
  }

  async seedDefaults(includeDemoStudent = false): Promise<void> {
    for (const rule of DEFAULT_MAPPINGS) {
      await this.db
        .insert(schema.exerciseMuscleMappings)
        .values({
          exerciseKeyword: rule.exerciseKeyword.trim().toUpperCase(),
          muscleGroup: rule.muscleGroup,
          defaultIncludeInVolume: rule.defaultIncludeInVolume ?? true,
        })
        .onConflictDoNothing();
    }

    if (includeDemoStudent) {
      await this.db
        .insert(schema.students)
        .values({
          studentCode: SEED_STUDENT.studentCode,
          fullName: SEED_STUDENT.fullName,
          notes: SEED_STUDENT.notes,
        })
        .onConflictDoNothing();
    }
  }

  async ping(): Promise<boolean> {
    if (this.pglite) {
      await this.pglite.query('SELECT 1');
      return true;
    }
    if (this.pool) {
      await this.pool.query('SELECT 1');
      return true;
    }
    return false;
  }

  async close(): Promise<void> {
    if (this.pglite) {
      await this.pglite.close();
      this.pglite = undefined;
    }
    if (this.pool) {
      await this.pool.end();
      this.pool = undefined;
    }
  }
}
