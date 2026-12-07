import { loadEnv } from '../config/env';
import { DatabaseService } from './database.service';

async function main(): Promise<void> {
  const env = loadEnv();
  const dbService = new DatabaseService(env.DATABASE_URL);
  try {
    await dbService.runMigrations();
    console.log('Migração PostgreSQL executada com sucesso.');
  } finally {
    await dbService.close();
  }
}

main().catch((err) => {
  console.error('Erro ao executar migração:', err);
  process.exit(1);
});
