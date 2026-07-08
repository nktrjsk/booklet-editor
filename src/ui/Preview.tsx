import { useEffect, useRef } from 'react';

interface PreviewProps {
  canvases: HTMLCanvasElement[];
}

export function Preview({ canvases }: PreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.innerHTML = '';
    for (const canvas of canvases) {
      canvas.className = 'preview-page';
      container.appendChild(canvas);
    }
    return () => {
      container.innerHTML = '';
    };
  }, [canvases]);

  return <div className="preview" ref={containerRef} />;
}
