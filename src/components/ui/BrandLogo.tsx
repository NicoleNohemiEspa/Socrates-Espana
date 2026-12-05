import React, { useState } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const OFFICIAL_LOGO_SRC = '/assets/aistudio/Logo_SE_0db98896.png';

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md', className = '' }) => {
  const [imgError, setImgError] = useState(false);

  const boxDims =
    size === 'sm'
      ? 'w-10 h-10 p-1'
      : size === 'lg'
        ? 'w-16 h-16 p-1.5'
        : 'w-12 h-12 p-1';

  if (imgError) {
    return (
      <div
        className={`${boxDims} rounded-lg bg-[#0A192F] border border-[#D4A017]/60 text-white flex items-center justify-center font-display font-bold text-xs shrink-0 ${className}`}
        aria-label="Logotipo oficial Sócrates España"
      >
        SE
      </div>
    );
  }

  return (
    <div
      className={`${boxDims} rounded-lg bg-white border border-[#D4A017]/60 shadow-xs flex items-center justify-center shrink-0 overflow-hidden ${className}`}
    >
      <img
        src={OFFICIAL_LOGO_SRC}
        alt="Logotipo oficial Sócrates España"
        onError={() => setImgError(true)}
        className="w-full h-full object-contain select-none"
      />
    </div>
  );
};
