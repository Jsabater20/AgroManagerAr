export function wmoInfo(codigo: number | null | undefined): { label: string; emoji: string } {
  if (codigo === 0) return { label: 'Despejado', emoji: '☀️' };
  if (codigo === 1) return { label: 'Mayormente despejado', emoji: '🌤️' };
  if (codigo === 2) return { label: 'Parcialmente nublado', emoji: '⛅' };
  if (codigo === 3) return { label: 'Nublado', emoji: '☁️' };
  if (codigo === 45 || codigo === 48) return { label: 'Niebla', emoji: '🌫️' };
  if (codigo !== undefined && codigo !== null && codigo >= 51 && codigo <= 55) return { label: 'Llovizna', emoji: '🌦️' };
  if (codigo !== undefined && codigo !== null && codigo >= 61 && codigo <= 65) return { label: 'Lluvia', emoji: '🌧️' };
  if (codigo !== undefined && codigo !== null && codigo >= 71 && codigo <= 77) return { label: 'Nieve o granizo fino', emoji: '🌨️' };
  if (codigo !== undefined && codigo !== null && codigo >= 80 && codigo <= 82) return { label: 'Chubascos', emoji: '🌦️' };
  if (codigo === 85 || codigo === 86) return { label: 'Nevadas', emoji: '🌨️' };
  if (codigo !== undefined && codigo !== null && codigo >= 95) return { label: 'Tormenta', emoji: '⛈️' };
  return { label: 'Condiciones variables', emoji: '🌤️' };
}
