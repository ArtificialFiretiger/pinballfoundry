import React, { useEffect, useRef } from 'react';
import { renderPlayfield } from '../canvas/renderer';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../physics/engine';
import { TableConfig } from '../types/pinball';

interface TableThumbnailProps {
  table: TableConfig;
  className?: string;
}

export const TableThumbnail: React.FC<TableThumbnailProps> = ({
  table,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const thumbScale = 0.5;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(WORLD_WIDTH * thumbScale);
    const targetH = Math.round(WORLD_HEIGHT * thumbScale);

    canvas.width = Math.round(targetW * dpr);
    canvas.height = Math.round(targetH * dpr);

    const draw = () => {
      ctx.setTransform(thumbScale * dpr, 0, 0, thumbScale * dpr, 0, 0);
      renderPlayfield(ctx, table, null, {
        mode: 'play',
        selectedId: null,
        selectedDecalId: null,
        selectedTrigger: null,
        hoveredId: null,
        gridSnap: false,
        gridSize: 10,
        ghostElement: null,
      });
    };

    draw();

    // Redraw shortly after in case decal images finished decoding
    if ((table.decals?.length ?? 0) > 0) {
      const timer = setTimeout(draw, 220);
      return () => clearTimeout(timer);
    }
  }, [table]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={`${table.name} playfield preview`}
      className={`block w-full h-full object-cover ${className}`}
    />
  );
};
