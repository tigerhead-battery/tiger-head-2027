import React from 'react';
import type { CategoryMeta } from '../types';
import { CategoryIcon } from './CategoryIcon';
import type { Lang } from '../data/i18n';

interface Props {
  lang: Lang;
  selected: string;
  onSelect: (categoryId: string) => void;
  categories: CategoryMeta[];
}

export function CategorySelector({ lang, selected, onSelect, categories }: Props): React.ReactElement {
  return (
    <div className="category-grid">
      {categories.map((c) => (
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
