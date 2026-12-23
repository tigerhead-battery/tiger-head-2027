import React from 'react';
import type { ProductConfig } from '../types';
import type { Lang } from '../data/i18n';

interface Props {
  lang: Lang;
  products: ProductConfig[];
  selectedId: string | null;
  onSelect: (product: ProductConfig) => void;
}

function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return base.replace(/\/$/, '') + '/' + path.replace(/^\//, '');
}

export function ProductSelector({ lang, products, selectedId, onSelect }: Props): React.ReactElement {
  return (
    <div className="product-list">
      {products.map((p) => (
        <button
          key={p.id}
          type="button"
          className={`product-card${selectedId === p.id ? ' active' : ''}`}
          onClick={() => onSelect(p)}
          aria-pressed={selectedId === p.id}
        >
          <span className="product-card__thumb">
            <img src={assetUrl(p.productImage)} alt={p.name} loading="lazy" />
          </span>
          <span>
            <span className="product-card__name">{lang === 'zh' ? p.nameZh : p.name}</span>
            <span className="product-card__model" style={{ display: 'block' }}>
              {lang === 'zh' ? p.name : p.nameZh}
              {p.model ? ` · ${p.model}` : ''}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
