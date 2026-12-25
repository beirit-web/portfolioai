/** Baut Elemente aus Text statt aus HTML-Zeichenketten: Daten der Wetter-Schnittstelle bleiben immer Text. */
export const el = (tag: string, className = "", ...children: (Node | string)[]) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...children);
  return element;
};
