import React from 'react';

export const KspLogo = ({ className, size = 60, style }) => {
  return (
    <img
      src="/ksp_logo.svg"
      alt="Karnataka State Police Logo"
      className={className}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        objectFit: 'contain',
        ...style
      }}
    />
  );
};

