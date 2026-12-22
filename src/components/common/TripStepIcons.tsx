import React from 'react';

export interface TripStepIconProps {
  className?: string;
}

/**
 * Bước 1 — Cân bì (Xe tải sàn phẳng không hàng — full-bleed x=1.2..22.8, bánh r=2.8).
 */
export const Step1TareWeighIcon: React.FC<TripStepIconProps> = ({ className = 'w-[22px] h-[22px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
    <path
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M14.2 6.2h3.7c.7 0 1.4.4 1.8 1l2.5 3.6c.4.6.6 1.3.6 2v3.1c0 .6-.5 1-1.1 1H2.3c-.6 0-1.1-.4-1.1-1v-2c0-.6.5-1 1.1-1H13V7.4c0-.7.5-1.2 1.2-1.2zm1.5 1.7v3.4h4.9l-2.2-3.1c-.2-.2-.4-.3-.7-.3h-2z"
    />
    <path
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M6.1 14.9a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 1 0 0-5.6zm0 1.8a1 1 0 1 1 0 2 1 1 0 1 1 0-2zm12-1.8a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 1 0 0-5.6zm0 1.8a1 1 0 1 1 0 2 1 1 0 1 1 0-2z"
    />
  </svg>
);

/**
 * Bước 2 — Kho (Nhà kho công nghiệp mái vát rộng ngang x=1.2..22.8, cửa mở & kiện hàng bên trong).
 */
export const Step2WarehouseIcon: React.FC<TripStepIconProps> = ({ className = 'w-[22px] h-[22px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
    <path
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2.6 1.6 8.2c-.3.2-.4.5-.4.8v11.3c0 .6.5 1.1 1.1 1.1h19.4c.6 0 1.1-.5 1.1-1.1V9c0-.3-.1-.6-.4-.8L12 2.6zm-5.2 8.7c0-.6.5-1.1 1.1-1.1h8.2c.6 0 1.1.5 1.1 1.1v8.9H6.8v-8.9z"
    />
    <path
      fill="currentColor"
      d="M8.3 15.8h3.2c.2 0 .4.2.4.4v3.2H7.9v-3.2c0-.2.2-.4.4-.4zm4.5 0h2.9c.2 0 .4.2.4.4v3.2h-3.7v-3.2c0-.2.2-.4.4-.4zm-2.2-3.6h2.8c.2 0 .4.2.4.4v2.4h-3.6v-2.4c0-.2.2-.4.4-.4z"
    />
  </svg>
);

/**
 * Bước 3 — Cân tổng (Xe tải chở đầy thùng container hàng, khung đồng bộ Bước 1 x=1.2..22.8).
 */
export const Step3GrossWeighIcon: React.FC<TripStepIconProps> = ({ className = 'w-[22px] h-[22px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
    <path
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M2.3 3.9h8.9c.6 0 1.1.5 1.1 1.1v6.2c0 .6-.5 1-1.1 1H2.3c-.6 0-1.1-.4-1.1-1V5c0-.6.5-1.1 1.1-1.1zm2.1 1.7v4.9h1.2V5.6H4.4zm3.5 0v4.9h1.2V5.6H7.9z"
    />
    <path
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M14.2 6.2h3.7c.7 0 1.4.4 1.8 1l2.5 3.6c.4.6.6 1.3.6 2v3.1c0 .6-.5 1-1.1 1H2.3c-.6 0-1.1-.4-1.1-1v-2c0-.6.5-1 1.1-1H13V7.4c0-.7.5-1.2 1.2-1.2zm1.5 1.7v3.4h4.9l-2.2-3.1c-.2-.2-.4-.3-.7-.3h-2z"
    />
    <path
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M6.1 14.9a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 1 0 0-5.6zm0 1.8a1 1 0 1 1 0 2 1 1 0 1 1 0-2zm12-1.8a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 1 0 0-5.6zm0 1.8a1 1 0 1 1 0 2 1 1 0 1 1 0-2z"
    />
  </svg>
);

/**
 * Bước 4 — Cổng (Bảo vệ) (Hình cái cổng 2 cánh có trụ đứng).
 */
export const Step4SecurityGateIcon: React.FC<TripStepIconProps> = ({ className = 'w-[22px] h-[22px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
    <path
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M1.2 3.2h3.8v1.6h-.6v15.4h.6V21.5H1.2v-1.3h.6V4.8h-.6V3.2zm17.8 0h3.8v1.6h-.6v15.4h.6V21.5H19v-1.3h.6V4.8H19V3.2zM5.4 7.2c2.2-1.4 4.3-1.7 6-1.7v14.7H5.4V7.2zm2 1.3v9.7h1.1V8.5H7.4zm2.2-.3v10h1V8.2h-1zm3-2.7c1.7 0 3.8.3 6 1.7v13h-6V5.5zm1 2.7v10h1V8.2h-1zm2.2.3v9.7h1.1V8.5h-1.1z"
    />
  </svg>
);

/**
 * Bước 5 — Cảng (Hình tàu chở hàng & sóng nước).
 */
export const Step5PortIcon: React.FC<TripStepIconProps> = ({ className = 'w-[22px] h-[22px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
    <path
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M5.2 3.2h2.4v2.3h3.2c.6 0 1 .4 1 1v3H4.2v-3c0-.6.4-1 1-1V3.2zm.7 3.7v1.3h1.5V6.9H5.9zm2.6 0v1.3H10V6.9H8.5zM13 6.2h5.2c.5 0 .9.4.9.9v2.4H13V6.2zM1.4 10.6h21.2c.5 0 .8.5.6 1l-2.3 4.8c-.3.7-1 1.1-1.8 1.1H4.9c-.8 0-1.5-.4-1.8-1.1L.8 11.6c-.2-.5.1-1 .6-1zm4.8 2.2a1 1 0 1 0 0 2 1 1 0 1 0 0-2zm4.2 0a1 1 0 1 0 0 2 1 1 0 1 0 0-2zm4.2 0a1 1 0 1 0 0 2 1 1 0 1 0 0-2z"
    />
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      d="M2 20.2c2.1 1.2 4.1 1.2 6.2 0 2.1-1.2 4.1-1.2 6.2 0 2.1 1.2 4.1 1.2 6.2 0"
    />
  </svg>
);

// Alias tương thích ngược cho các import cũ (nếu còn dùng ở đâu đó)
export const Step1WeighEmptyIcon = Step1TareWeighIcon;
export const Step2WarehouseInIcon = Step2WarehouseIcon;
export const Step3WarehouseOutIcon = Step2WarehouseIcon;
export const Step4WeighLoadedIcon = Step3GrossWeighIcon;
