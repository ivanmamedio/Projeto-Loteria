import { quiQuadrado } from './src/domain/stats';

// Use actual historical data from the JSON files
import { readFileSync } from 'fs';
import { join } from 'path';

function loadData(mod) {
  const dataPath = join(process.cwd(), 'public', 'data', `${mod}.json`);
  const raw = JSON.parse(readFileSync(dataPath, 'utf8'));
  return raw.concursos.map((c) => c.dezenas);
}

const historicos = {
  'mega-sena': loadData('mega-sena'),
  'lotofacil': loadData('lotofacil'),
  'quina': loadData('quina'),
  'lotomania': loadData('lotomania'),
};

for (const [mod, registros] of Object.entries(historicos)) {
  const regras = (await import('./src/domain/rules')).modalidadePorId(mod);
  const r = quiQuadrado(registros, regras.universo);
  console.log(`${mod.toUpperCase()} (${registros.length} concursos):`);
  console.log(`  chi2: ${r.chi2.toFixed(2)}, graus: ${r.graus}, pValor: ${r.pValor.toFixed(4)}`);
  console.log('');
}