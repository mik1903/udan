import React, { useEffect, useRef, useState } from 'react';

export function BusinessCardPreview({ html, onPick, onElementChange }: { html: string; onPick?: (id: string) => void; onElementChange?: (id: string, x?: number, y?: number) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(220);
  useEffect(() => {
    const element = frame.current;
    const load = () => {
      const doc = element?.contentDocument;
      if (!doc) return;
      const resize = () => setHeight(Math.ceil(doc.getElementById('business-card')?.getBoundingClientRect().height || 0));
      doc.addEventListener('click', event => {
        const button = (event.target as HTMLElement).closest<HTMLElement>('[data-template]');
        if (button?.dataset.template) onPick?.(button.dataset.template);
        const item = (event.target as HTMLElement).closest<HTMLElement>('[data-element]');
        if (item?.dataset.element) onElementChange?.(item.dataset.element);
      });
      doc.addEventListener('pointerdown', event => {
        const item = (event.target as HTMLElement).closest<HTMLElement>('[data-element]');
        const container = doc.querySelector<HTMLElement>('.card-face');
        if (!item?.dataset.element || !container || !onElementChange) return;
        event.preventDefault();
        const startX = event.clientX, startY = event.clientY, width = container.clientWidth;
        const x = parseFloat(item.style.getPropertyValue('--dx')) || 0, y = parseFloat(item.style.getPropertyValue('--dy')) || 0;
        const move = (e: PointerEvent) => { item.style.setProperty('--dx', `${x + (e.clientX-startX)*100/width}vw`); item.style.setProperty('--dy', `${y + (e.clientY-startY)*100/width}vw`); };
        const end = () => { doc.removeEventListener('pointermove', move); doc.removeEventListener('pointerup', end); onElementChange(item.dataset.element!, parseFloat(item.style.getPropertyValue('--dx')) || x, parseFloat(item.style.getPropertyValue('--dy')) || y); };
        doc.addEventListener('pointermove', move); doc.addEventListener('pointerup', end);
      });
      resize();
    };
    element?.addEventListener('load', load);
    return () => element?.removeEventListener('load', load);
  }, [html, onPick, onElementChange]);
  return <iframe ref={frame} srcDoc={html} title="Business card preview" style={{ border: 0, width: '100%', height }} />;
}
