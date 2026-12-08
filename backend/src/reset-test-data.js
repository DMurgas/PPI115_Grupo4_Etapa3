import { resetSeed } from './testing/reset-seed.js';
try {
  await resetSeed();
  console.log('Estado semilla restaurado.');
} catch (err) {
  console.error(`No se pudo restaurar la semilla: ${err.message}`);
  process.exit(1);
}
