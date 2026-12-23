import React from 'react';
import { CATEGORIES } from '../data/categories';
import { CategoryIcon } from './CategoryIcon';
import type { Lang } from '../data/i18n';

interface Props {
  lang: Lang;
  selected: string;
  onSelect: (categoryId: string) => void;
}

export function CategorySelector({ lang, selected, onSelect }: Props): React.ReactElement {
  return (
    <div className="category-grid">
      {CATEGORIES.map((c) => (
        <button
          key={c.id}
          type="button"
          className={`category-btn${selected === c.id ? ' active' : ''}`}
          onClick={() => onSelect(c.id)}
          aria-pressed={selected === c.id}
        >
          <span className="category-btn__icon">
            <CategoryIcon icon={c.icon} />
          </span>
          <span className="category-btn__label">
            {lang === 'zh' ? c.nameZh : c.nameEn}
            <span className="category-btn__label-en">{lang === 'zh' ? c.nameEn : c.nameZh}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
