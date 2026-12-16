const TORRE =
  "M17 3 8.5 9.5h17zM10.5 11.5h13v7h-13zM7.5 20.5h19v3h-19zM12.3 23.5h4.3L8.9 45H4.5zM17.4 23.5h4.3L29.5 45h-4.4zM10 34.5h14v4H10z";

/**
 * Torre de vigia: as pernas formam o "A" de Atalaia e a luz sai da cabine.
 * A torre usa a cor do texto em volta; o facho é sempre âmbar.
 */
export function Simbolo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={className}>
      <path d="M24 13.5 46 6v17L24 16.5z" fill="var(--farol)" />
      <path d={TORRE} fill="currentColor" />
    </svg>
  );
}

/** A torre em tamanho grande, com a luz saindo da moldura e se apagando ao longe. */
export function TorreIluminando({ className }: { className?: string }) {
  return (
    <svg viewBox="4 2 26 43" overflow="visible" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="luz" gradientUnits="userSpaceOnUse" x1="24" x2="100" y1="0" y2="0">
          <stop offset="0" stopColor="var(--farol)" />
          <stop offset="1" stopColor="var(--farol)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M24 13.5 124 -21v72L24 16.5z" fill="url(#luz)" />
      <path d={TORRE} fill="currentColor" />
    </svg>
  );
}
