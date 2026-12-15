// Formatar data YYYY-MM-DD para DD/MM/YYYY
export function formatarDataBR(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return '—';
  return `${d.toString().padStart(2, '0')}/${m.toString().padStart(2, '0')}/${y}`;
}

export function pad2(n: number): string {
  return n.toString().padStart(2, '0');
}
