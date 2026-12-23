import type { CategoryMeta, ProductConfig } from '../types';
import productsJson from './products.json';

export const CATEGORIES: CategoryMeta[] = [
  { id: 'dry-batteries', nameEn: 'Dry Batteries', nameZh: '干电池', icon: 'battery' },
  { id: 'automotive-batteries', nameEn: 'Automotive Batteries', nameZh: '汽车蓄电池', icon: 'car-battery' },
  { id: 'portable-power-stations', nameEn: 'Portable Power Stations', nameZh: '户外储能', icon: 'power-station' },
  { id: 'fans', nameEn: 'Fans', nameZh: '风扇', icon: 'fan' },
  { id: 'clip-lights', nameEn: 'Clip Lights', nameZh: '夹子灯', icon: 'light' },
  { id: 'fufu-makers', nameEn: 'Fufu Makers', nameZh: 'Fufu机', icon: 'fufu' },
];

export const PRODUCTS: ProductConfig[] = productsJson as ProductConfig[];

export function productsByCategory(categoryId: string): ProductConfig[] {
  return PRODUCTS.filter((p) => p.category === categoryId && p.enabled);
}

export function getProduct(id: string): ProductConfig | undefined {
  return PRODUCTS.find((p) => p.id === id);
}
