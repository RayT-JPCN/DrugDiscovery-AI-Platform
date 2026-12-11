import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 28,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Molecular hexagon outer frame */}
      <path
        d="M16 2.5L27.7 9.25V22.75L16 29.5L4.3 22.75V9.25L16 2.5Z"
        fill="#1D4ED8"
      />
      {/* Subtle inner aromatic ring */}
      <path
        d="M16 5.2L25.35 10.6V21.4L16 26.8L6.65 21.4V10.6L16 5.2Z"
        stroke="#93C5FD"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      {/* Minimalist geometric Shiba / "旺财" emblem */}
      <path
        d="M10.4 13.6L11.6 8.8L14.5 11.4H17.5L20.4 8.8L21.6 13.6L22.2 17.3C22.2 20.4 19.4 22.4 16 22.4C12.6 22.4 9.8 20.4 9.8 17.3L10.4 13.6Z"
        fill="#FFFFFF"
      />
      {/* Eyes */}
      <circle cx="13.4" cy="15.8" r="1.1" fill="#0F172A" />
      <circle cx="18.6" cy="15.8" r="1.1" fill="#0F172A" />
      {/* Nose & subtle smile */}
      <path
        d="M15 18.1H17L16 19.3L15 18.1Z"
        fill="#1D4ED8"
      />
      <path
        d="M14.3 20.1C14.8 20.6 15.4 20.8 16 20.8C16.6 20.8 17.2 20.6 17.7 20.1"
        stroke="#0F172A"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  );
};
