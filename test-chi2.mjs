import { pValorChiQuadradoExato } from './src/domain/stats';

const testCases = [
  { chi2: 3.84, gl: 1, expected: 0.05004 },
  { chi2: 24, gl: 24, expected: 0.4616 },
  { chi2: 59, gl: 59, expected: 0.47551 },
  { chi2: 80, gl: 59, expected: 0.03578 },
  { chi2: 120, gl: 99, expected: 0.07424 },
  { chi2: 10, gl: 5, expected: 0.07524 },
  { chi2: 35, gl: 24, expected: 0.0684 },
  { chi2: 99, gl: 99, expected: 0.4811 },
  { chi2: 300, gl: 99, expected: 0.0 },
];

for (const { chi2, gl, expected } of testCases) {
  const result = pValorChiQuadradoExato(chi2, gl);
  const diff = Math.abs(result - expected);
  console.log(`χ²=${chi2}, gl=${gl}: got=${result.toFixed(5)}, expected=${expected}, diff=${diff.toFixed(5)} ${diff < 1e-4 ? '✅' : '❌'}`);
}