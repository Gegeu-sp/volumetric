import { loadEnv } from '../config/env';
import { DatabaseService } from './database.service';

async function main(): Promise<void> {
  const env = loadEnv();
  const dbService = new DatabaseService(env.DATABASE_URL);
  try {
    await dbService.seedDefaults(true);
    console.log('Seed inicial de mapeamentos e aluno de referência concluído.');
  } finally {
    await dbService.close();
  }
}

main().catch((err) => {
  console.error('Erro ao executar seed:', err);
  process.exit(1);
});
