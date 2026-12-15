export const MODALIDADES = [
  {
    id: 'mega-sena',
    nome: 'Mega-Sena',
    universo: 60,
    dezenasSorteadas: 6,
    minDezenas: 6,
    maxDezenas: 20,
    precoMinimo: 'R$ 6,00',
    precoReferenciaData: '2026-10-23',
  },
  {
    id: 'lotofacil',
    nome: 'Lotofácil',
    universo: 25,
    dezenasSorteadas: 15,
    minDezenas: 15,
    maxDezenas: 20,
    precoMinimo: 'R$ 3,50',
    precoReferenciaData: '2026-10-23',
  },
  {
    id: 'quina',
    nome: 'Quina',
    universo: 80,
    dezenasSorteadas: 5,
    minDezenas: 5,
    maxDezenas: 15,
    precoMinimo: 'R$ 3,00',
    precoReferenciaData: '2026-10-23',
  },
  {
    id: 'lotomania',
    nome: 'Lotomania',
    universo: 100,
    dezenasSorteadas: 20,
    minDezenas: 50,
    maxDezenas: 50,
    precoMinimo: 'R$ 3,00',
    precoReferenciaData: '2026-10-23',
  },
];

export function modalidadePorId(id: string) {
  const mod = MODALIDADES.find((m) => m.id === id);
  if (!mod) throw new Error(`Modalidade não encontrada: ${id}`);
  return mod;
}
