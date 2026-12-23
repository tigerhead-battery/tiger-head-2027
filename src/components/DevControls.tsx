import React, { useCallback, useRef, useState } from 'react';
import type { Point, ProductConfig } from '../types';
import { DESIGN_W, DESIGN_H } from '../renderer/RenderEngine';
import { downloadBlob } from '../export/fileName';

/**
 * Developer scene-debug panel — hidden unless ?dev=1.
 * Drag handles on the preview adjust product / mascot / numerals / wire points.
 * Export the tuned JSON config for pasting into products.json.
 */

export interface DevState {
  overrides: Partial<ProductConfig>;
  setOverrides: (o: Partial<ProductConfig>) => void;
}

interface Handle {
  key: string;
  color: string;
  get: (p: ProductConfig) => Point;
  set: (p: ProductConfig, pt: Point) => ProductConfig;
}

const HANDLES: Handle[] = [
  {
    key: 'product',
    color: '#FF9D36',
    get: (p) => ({ x: p.placement.x, y: p.placement.y }),
    set: (p, pt) => ({ ...p, placement: { ...p.placement, x: Math.round(pt.x), y: Math.round(pt.y) } }),
  },
  {
    key: 'mascot',
    color: '#E84036',
    get: (p) => ({ x: p.mascot.x, y: p.mascot.y }),
    set: (p, pt) => ({ ...p, mascot: { ...p.mascot, x: Math.round(pt.x), y: Math.round(pt.y) } }),
  },
  {
    key: 'numbers',
    color: '#FFD666',
    get: (p) => ({ x: p.numbers.x, y: p.numbers.y }),
    set: (p, pt) => ({ ...p, numbers: { ...p.numbers, x: Math.round(pt.x), y: Math.round(pt.y) } }),
  },
  {
    key: 'origin',
    color: '#83D8B6',
    get: (p) => p.effectOrigin,
    set: (p, pt) => ({ ...p, effectOrigin: { x: Math.round(pt.x), y: Math.round(pt.y) } }),
  },
  {
    key: 'target',
    color: '#A9E1F4',
    get: (p) => p.effectTarget,
    set: (p, pt) => ({ ...p, effectTarget: { x: Math.round(pt.x), y: Math.round(pt.y) } }),
  },
];

const WIRE_KEYS: { key: keyof NonNullable<ProductConfig['wire']>; color: string }[] = [
  { key: 'from', color: '#FF6B5E' },
  { key: 'cp1', color: '#C39BD3' },
  { key: 'cp2', color: '#C39BD3' },
  { key: 'to', color: '#FF6B5E' },
];

const HANDLE_LABELS: Record<string, string> = {
  product: '产品位置',
  mascot: 'IP人偶位置',
  numbers: '2027数字位置',
  origin: '特效起点',
  target: '特效目标点',
  'wire-from': '电线起点',
  'wire-cp1': '电线控制点1',
  'wire-cp2': '电线控制点2',
  'wire-to': '电线终点',
};

interface OverlayProps {
  stageRef: React.RefObject<HTMLDivElement | null>;
  product: ProductConfig;
  onChange: (p: ProductConfig) => void;
}

export function DevOverlay({ stageRef, product, onChange }: OverlayProps): React.ReactElement {
  const dragRef = useRef<{
    handle: Handle;
    pointerId: number;
  } | null>(null);

  const toDesign = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: ((clientX - rect.left) / rect.width) * DESIGN_W,
        y: ((clientY - rect.top) / rect.height) * DESIGN_H,
      };
    },
    [stageRef],
  );

  const allHandles: Handle[] = [...HANDLES];
  if (product.wire) {
    for (const wk of WIRE_KEYS) {
      allHandles.push({
        key: `wire-${wk.key}`,
        color: wk.color,
        get: (p) => p.wire![wk.key],
        set: (p, pt) => ({ ...p, wire: { ...p.wire!, [wk.key]: { x: Math.round(pt.x), y: Math.round(pt.y) } } }),
      });
    }
  }

  const onPointerDown = (h: Handle) => (e: React.PointerEvent<HTMLDivElement>): void => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { handle: h, pointerId: e.pointerId };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>): void => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const pt = toDesign(e.clientX, e.clientY);
    onChange(drag.handle.set(product, pt));
  };
  const onPointerUp = (): void => {
    dragRef.current = null;
  };

  return (
    <div className="dev-handle-layer">
      {allHandles.map((h) => {
        const pt = h.get(product);
        return (
          <div
            key={h.key}
            className="dev-handle"
            title={HANDLE_LABELS[h.key] ?? h.key}
            style={{
              left: `${(pt.x / DESIGN_W) * 100}%`,
              top: `${(pt.y / DESIGN_H) * 100}%`,
              background: h.color,
            }}
            onPointerDown={onPointerDown(h)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
          />
        );
      })}
    </div>
  );
}

interface PanelProps {
  base: ProductConfig;
  product: ProductConfig;
  onChange: (p: ProductConfig) => void;
  onReset: () => void;
}

export function DevPanel({ base, product, onChange, onReset }: PanelProps): React.ReactElement {
  const [open, setOpen] = useState(true);

  const num = (
    label: string,
    value: number,
    min: number,
    max: number,
    set: (v: number) => void,
  ): React.ReactElement => (
    <div className="dev-row" key={label}>
      <label>{label}</label>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
      />
      <span className="val">{Math.round(value)}</span>
    </div>
  );

  const exportJson = (): void => {
    const blob = new Blob([JSON.stringify(product, null, 2)], { type: 'application/json' });
    downloadBlob(blob, `product-${product.id}.json`);
  };

  if (!open) {
    return (
      <div className="dev-panel" style={{ width: 'auto' }}>
        <button type="button" onClick={() => setOpen(true)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontWeight: 900 }}>
          🛠 调整布局
        </button>
      </div>
    );
  }

  return (
    <div className="dev-panel">
      <h4>
        🛠 调整贺卡布局
        <button type="button" onClick={() => setOpen(false)} style={{ float: 'right', border: 'none', background: 'none', cursor: 'pointer' }}>
          —
        </button>
      </h4>
      {num('产品 · 水平位置', product.placement.x, 0, 700, (v) => onChange({ ...product, placement: { ...product.placement, x: v } }))}
      {num('产品 · 垂直位置', product.placement.y, 0, 900, (v) => onChange({ ...product, placement: { ...product.placement, y: v } }))}
      {num('产品 · 大小', product.placement.width, 80, 560, (v) => onChange({ ...product, placement: { ...product.placement, width: v } }))}
      {num('IP人偶 · 水平位置', product.mascot.x, 0, 900, (v) => onChange({ ...product, mascot: { ...product.mascot, x: v } }))}
      {num('IP人偶 · 垂直位置', product.mascot.y, 200, 1000, (v) => onChange({ ...product, mascot: { ...product.mascot, y: v } }))}
      {num('IP人偶 · 大小', product.mascot.width, 100, 380, (v) => onChange({ ...product, mascot: { ...product.mascot, width: v } }))}
      {num('2027数字 · 水平位置', product.numbers.x, 200, 800, (v) => onChange({ ...product, numbers: { ...product.numbers, x: v } }))}
      {num('2027数字 · 垂直位置', product.numbers.y, 100, 700, (v) => onChange({ ...product, numbers: { ...product.numbers, y: v } }))}
      {num('2027数字 · 宽度', product.numbers.width, 300, 800, (v) => onChange({ ...product, numbers: { ...product.numbers, width: v } }))}
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button type="button" onClick={exportJson} style={devBtnStyle}>
          导出布局配置
        </button>
        <button type="button" onClick={onReset} style={devBtnStyle}>
          恢复默认
        </button>
      </div>
      <div style={{ marginTop: 8, color: '#927c64' }}>
        当前产品：{base.nameZh} · 可直接拖动画布上的彩色圆点调整位置
      </div>
    </div>
  );
}

const devBtnStyle: React.CSSProperties = {
  border: '2px solid var(--animal-border-color)',
  background: '#fffdf4',
  borderRadius: 10,
  padding: '5px 10px',
  fontWeight: 800,
  cursor: 'pointer',
};
