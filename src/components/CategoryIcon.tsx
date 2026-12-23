import React from 'react';

/**
 * Cute rounded category icons in the Animal Island visual language.
 * Each icon echoes the look of its real product category.
 */
export function CategoryIcon({ icon }: { icon: string }): React.ReactElement {
  switch (icon) {
    case 'battery':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="15" y="6" width="18" height="6" rx="2.5" fill="#927C64" />
          <rect x="11" y="11" width="26" height="33" rx="6" fill="#FF9D36" stroke="#604B37" strokeWidth="2.4" />
          <rect x="11" y="22" width="26" height="12" fill="#604B37" />
          <path d="M26 15l-6 9h5l-4 8 10-11h-5.5L26 15z" fill="#FFD666" stroke="#604B37" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'car-battery':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="7" y="16" width="34" height="24" rx="6" fill="#4A4F70" stroke="#2E3252" strokeWidth="2.4" />
          <rect x="12" y="11" width="8" height="7" rx="2" fill="#E84036" stroke="#2E3252" strokeWidth="2" />
          <rect x="28" y="11" width="8" height="7" rx="2" fill="#A9E1F4" stroke="#2E3252" strokeWidth="2" />
          <text x="24" y="33" textAnchor="middle" fontSize="12" fontWeight="900" fill="#FFD666" fontFamily="Nunito, sans-serif">12V</text>
        </svg>
      );
    case 'power-station':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="9" y="12" width="30" height="28" rx="7" fill="#83D8B6" stroke="#3E7A5A" strokeWidth="2.4" />
          <path d="M15 12c0-3 4-5 9-5s9 2 9 5" stroke="#3E7A5A" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <rect x="15" y="18" width="18" height="8" rx="3" fill="#FFFEF8" stroke="#3E7A5A" strokeWidth="1.8" />
          <path d="M25.5 30l-4.5 6.5h3.8L21.5 43l8-8.5h-3.8l3.5-4.5h-3.7z" fill="#FFD666" stroke="#8a6a10" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      );
    case 'fan':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle cx="24" cy="19" r="14" fill="#EAF7FF" stroke="#6FA8C8" strokeWidth="2.4" />
          <path d="M24 19c4-1 7-4 6-8-5 0-8 3-6 8zm0 0c1 4 4 7 8 6 0-5-3-8-8-6zm0 0c-4 1-7 4-6 8 5 0 8-3 6-8zm0 0c-1-4-4-7-8-6 0 5 3 8 8 6z" fill="#A9E1F4" stroke="#6FA8C8" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="24" cy="19" r="3" fill="#FFD666" stroke="#8a6a10" strokeWidth="1.4" />
          <path d="M24 33v6M17 43h14" stroke="#6FA8C8" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'light':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="14" y="8" width="20" height="22" rx="6" fill="#4A4F70" stroke="#2E3252" strokeWidth="2.4" />
          <rect x="18" y="12" width="5" height="5" rx="1.4" fill="#FFD666" />
          <rect x="26" y="12" width="5" height="5" rx="1.4" fill="#FFD666" />
          <rect x="18" y="20" width="5" height="5" rx="1.4" fill="#FFE9B0" />
          <rect x="26" y="20" width="5" height="5" rx="1.4" fill="#FFE9B0" />
          <path d="M10 36c4-2 24-2 28 0" stroke="#927C64" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M24 30v6" stroke="#927C64" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M8 8l3 3M40 8l-3 3" stroke="#FFD666" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'fufu':
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="12" y="10" width="24" height="18" rx="6" fill="#B9C4CC" stroke="#5A6A75" strokeWidth="2.4" />
          <rect x="18" y="6" width="12" height="6" rx="3" fill="#5A6A75" />
          <path d="M12 28c0 8 5 12 12 12s12-4 12-12" fill="#8A9AA5" stroke="#5A6A75" strokeWidth="2.4" />
          <circle cx="21" cy="38" r="1.6" fill="#FFD666" />
          <path d="M20 16c2 2 6 2 8 0" stroke="#FFF" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="16" fill="#FFD666" stroke="#8a6a10" strokeWidth="2.4" />
        </svg>
      );
  }
}
