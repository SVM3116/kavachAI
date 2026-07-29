import React from 'react';

export const StateEmblem = ({ className, size = 60, style }) => {
  return (
    <img
      src="/karnataka_govt_logo.png"
      alt="Government of Karnataka Emblem"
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

