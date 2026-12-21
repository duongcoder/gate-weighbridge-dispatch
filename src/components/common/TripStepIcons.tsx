import React from 'react';

export interface TripStepIconProps {
  className?: string;
}

/**
 * Bước 1 — Cân lần 1 (Xe tải sàn phẳng không hàng — full-bleed 24×24).
 */
export const Step1WeighEmptyIcon: React.FC<TripStepIconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
    <path
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M14.2 6.8h3.5c.7 0 1.3.4 1.7 1l2.4 3.4c.4.6.7 1.3.7 2v2.8c0 .6-.5 1-1.1 1H2.5c-.6 0-1-.4-1-1v-1.8c0-.6.4-1 1-1H13V8c0-.7.5-1.2 1.2-1.2zm1.4 1.6v3.3h4.7l-2.1-3c-.2-.2-.4-.3-.7-.3h-1.9z"
    />
    <path
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M6.2 15.1a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 1 0 0-5.4zm0 1.7a1 1 0 1 1 0 2 1 1 0 1 1 0-2zm11.8-1.7a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 1 0 0-5.4zm0 1.7a1 1 0 1 1 0 2 1 1 0 1 1 0-2z"
    />
  </svg>
);

/**
 * Bước 2 — Vào kho (Nhà kho rộng mái vát bên phải + mũi tên đậm đi vào).
 */
export const Step2WarehouseInIcon: React.FC<TripStepIconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
    <path
      fill="currentColor"
      d="M15.5 3.5 22.5 7.8v11.7c0 .6-.5 1-1.1 1h-1.9v-9.3c0-.7-.5-1.2-1.2-1.2h-7.1c-.7 0-1.2.5-1.2 1.2v.6H8.5v-4l7-4.3z"
    />
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M1.8 15.8h13.4M11.8 12.4l3.8 3.4-3.8 3.4"
    />
  </svg>
);

/**
 * Bước 3 — Ra kho (Nhà kho rộng mái vát bên trái + mũi tên đậm đi ra).
 */
export const Step3WarehouseOutIcon: React.FC<TripStepIconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
    <path
      fill="currentColor"
      d="M8.5 3.5 15.5 7.8v4H14v-.6c0-.7-.5-1.2-1.2-1.2H5.7c-.7 0-1.2.5-1.2 1.2v9.3H2.6c-.6 0-1.1-.4-1.1-1V7.8l7-4.3z"
    />
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M8.6 15.8H22M18.6 12.4l3.8 3.4-3.8 3.4"
    />
  </svg>
);

/**
 * Bước 4 — Cân lần 2 (Xe tải chở thùng container hàng lớn có 2 khe gân âm bản).
 */
export const Step4WeighLoadedIcon: React.FC<TripStepIconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
    <path
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M2.5 4.5h8.7c.6 0 1 .4 1 1v5.9c0 .6-.4 1-1 1H2.5c-.6 0-1-.4-1-1V5.5c0-.6.4-1 1-1zm2.1 1.6v4.7h1.1V6.1H4.6zm3.4 0v4.7h1.1V6.1H8z"
    />
    <path
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M14.2 6.8h3.5c.7 0 1.3.4 1.7 1l2.4 3.4c.4.6.7 1.3.7 2v2.8c0 .6-.5 1-1.1 1H2.5c-.6 0-1-.4-1-1v-1.8c0-.6.4-1 1-1H13V8c0-.7.5-1.2 1.2-1.2zm1.4 1.6v3.3h4.7l-2.1-3c-.2-.2-.4-.3-.7-.3h-1.9z"
    />
    <path
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M6.2 15.1a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 1 0 0-5.4zm0 1.7a1 1 0 1 1 0 2 1 1 0 1 1 0-2zm11.8-1.7a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 1 0 0-5.4zm0 1.7a1 1 0 1 1 0 2 1 1 0 1 1 0-2z"
    />
  </svg>
);
