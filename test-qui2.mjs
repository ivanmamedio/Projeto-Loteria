import { quiQuadrado } from './src/domain/stats';

// Test Mega-Sena data from plan
const registrosMS = [
  [1,2,3,4,5,6], [7,8,9,10,11,12], [13,14,15,16,17,18], [19,20,21,22,23,24],
  [25,26,27,28,29,30], [31,32,33,34,35,36], [37,38,39,40,41,42], [43,44,45,46,47,48],
  [49,50,51,52,53,54], [55,56,57,58,59,60]
];

const r = quiQuadrado(registrosMS, 60);
console.log('Mega-Sena 60/60:');
console.log('  chi2:', r.chi2.toFixed(2), 'graus:', r.graus, 'pValor:', r.pValor.toFixed(4));
console.log('  Expected from plan: chi2≈82.50, p≈0.0060 (with correction 1-k/N)');

// Test Lotofacil
const registrosLF = Array.from({length: 100}, (_, i) => Array.from({length: 15}, (_, j) => (i*15+j)%25+1));
const r2 = quiQuadrado(registrosLF, 25);
console.log('\nLotofacil 100/25:');
console.log('  chi2:', r2.chi2.toFixed(2), 'graus:', r2.graus, 'pValor:', r2.pValor.toFixed(4));
console.log('  Expected from plan: chi2≈23.63, p≈0.0007 (with correction)');

// Test Quina
const registrosQ = Array.from({length: 100}, (_, i) => Array.from({length: 5}, (_, j) => (i*5+j)%80+1));
const r3 = quiQuadrado(registrosQ, 80);
console.log('\nQuina 100/80:');
console.log('  chi2:', r3.chi2.toFixed(2), 'graus:', r3.graus, 'pValor:', r3.pValor.toFixed(4));
console.log('  Expected from plan: chi2≈96.22, p≈0.0467 (with correction)');

// Test Lotomania
const registrosLM = Array.from({length: 100}, (_, i) => Array.from({length: 20}, (_, j) => (i*20+j)%100));
const r4 = quiQuadrado(registrosLM, 100);
console.log('\nLotomania 100/100:');
console.log('  chi2:', r4.chi2.toFixed(2), 'graus:', r4.graus, 'pValor:', r4.pValor.toFixed(4));
console.log('  Expected from plan: chi2≈82.60, p≈0.3927 (with correction)');