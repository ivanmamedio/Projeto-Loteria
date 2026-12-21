import { mulberry32 } from './src/domain/rng.js';
import { generateGames } from './domain/generate.js';

const request = {
  modalidade: 'mega-sena',
  dezenasMarcadas: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],
  opcoes: {
    estrategia: ['E1', 'E3', 'E4'],
    filtros: true,
    diversificar: true,
    evitaCal: false,
    padroes: false,
    janela: 100,
  },
  quantidade: 3,
  concursos: [],
};

const result = generateGames(request, 3, mulberry32(123));
console.log('estrategiasAtivas:', result.meta.estrategiasAtivas);