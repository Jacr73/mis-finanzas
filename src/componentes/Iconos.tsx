const base = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  'stroke-width': 2,
  'stroke-linecap': 'round' as const,
  'stroke-linejoin': 'round' as const,
  'aria-hidden': true,
};

export const IconoPagos = () => (
  <svg {...base}><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M8 2v4M16 2v4M3 10h18M8 15l2.5 2.5L16 13" /></svg>
);
export const IconoMes = () => (
  <svg {...base}><path d="M4 20V10M10 20V4M16 20v-7M21 20H3" /></svg>
);
export const IconoLista = () => (
  <svg {...base}><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" /></svg>
);
export const IconoAjustes = () => (
  <svg {...base}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
);
export const IconoMas = () => (
  <svg {...base} width={30} height={30} stroke-width={2.6}><path d="M12 5v14M5 12h14" /></svg>
);
export const IconoSync = ({ girando }: { girando?: boolean }) => (
  <svg {...base} width={16} height={16} class={girando ? 'girando' : undefined}><path d="M21 12a9 9 0 0 1-15.5 6.2M3 12a9 9 0 0 1 15.5-6.2M18 2v4h-4M6 22v-4h4" /></svg>
);
export const IconoIzq = () => (
  <svg {...base}><path d="M15 18l-6-6 6-6" /></svg>
);
export const IconoDer = () => (
  <svg {...base}><path d="M9 18l6-6-6-6" /></svg>
);
export const IconoCerrar = () => (
  <svg {...base}><path d="M18 6L6 18M6 6l12 12" /></svg>
);
