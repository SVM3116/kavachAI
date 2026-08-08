import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, Check, Search } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

/**
 * Standardized CustomSelect component matching standard UI design reference.
 */
export const CustomSelect = ({
  value,
  onChange,
  options = [],
  placeholder,
  disabled = false,
  searchable = false,
  dropUp = false,
  style = {},
  buttonStyle = {},
  className = '',
  label = '',
  hasError = false
}) => {
  let language = 'en';
  try {
    const ctx = useLanguage();
    if (ctx?.language) language = ctx.language;
  } catch (_) {}

  const defaultPlaceholder = language === 'kn' ? 'ಆಯ್ಕೆಮಾಡಿ...' : 'Select...';
  const effectivePlaceholder = placeholder || defaultPlaceholder;

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Normalize options into standard format: { value, label, subtitle }
  const normalizedOptions = options.map((opt) => {
    if (typeof opt === 'string' || typeof opt === 'number') {
      return { value: opt, label: String(opt), subtitle: null };
    }
    if (!opt) return { value: '', label: '', subtitle: null };
    const val = opt.value ?? opt.kgidNumber ?? opt.id ?? '';
    const mainLabel = opt.label ?? opt.name ?? opt.title ?? String(val);
    let sub = opt.subtitle ?? opt.secondaryText ?? null;
    if (!sub && (opt.designation || opt.kgidNumber)) {
      const parts = [opt.designation, opt.kgidNumber].filter(Boolean);
      sub = parts.join(' • ');
    }
    return { value: val, label: mainLabel, subtitle: sub, raw: opt };
  });

  const selectedOpt = normalizedOptions.find((o) => String(o.value) === String(value));

  const filteredOptions = normalizedOptions.filter((o) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const lMatch = String(o.label || '').toLowerCase().includes(q);
    const sMatch = String(o.subtitle || '').toLowerCase().includes(q);
    const vMatch = String(o.value || '').toLowerCase().includes(q);
    return lMatch || sMatch || vMatch;
  });

  return (
    <div
      ref={dropdownRef}
      className={`custom-select-container ${className}`}
      style={{ position: 'relative', width: '100%', boxSizing: 'border-box', ...style }}
    >
      {label && (
        <label style={{ fontSize: '11px', fontWeight: '600', color: 'var(--color-text-secondary)', display: 'block', marginBottom: '4px', textTransform: 'uppercase' }}>
          {label}
        </label>
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        style={{
          width: '100%',
          height: '44px',
          minHeight: '44px',
          padding: '0.65rem 0.85rem',
          borderRadius: '6px',
          border: hasError ? '1.5px solid #ef4444' : (isOpen ? '1.5px solid var(--color-navy)' : '1px solid #cbd5e1'),
          fontSize: '13.5px',
          background: 'var(--color-white)',
          color: selectedOpt ? 'var(--color-navy)' : 'var(--color-text-secondary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.6 : 1,
          boxSizing: 'border-box',
          textAlign: 'left',
          fontWeight: selectedOpt ? '600' : '400',
          transition: 'all 0.15s ease',
          ...buttonStyle
        }}
      >
        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginRight: '8px' }}>
          {selectedOpt ? selectedOpt.label : effectivePlaceholder}
        </span>
        <ChevronDown size={15} style={{ flexShrink: 0, color: 'var(--color-text-secondary)', transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
      </button>

      {isOpen && (
        <div
          style={{
            position: 'absolute',
            ...(dropUp ? { bottom: '105%', top: 'auto', marginBottom: '4px' } : { top: '105%', marginTop: '4px' }),
            left: 0,
            right: 0,
            minWidth: '100%',
            background: '#ffffff',
            border: '1px solid var(--color-border)',
            borderRadius: '8px',
            boxShadow: '0 10px 25px rgba(0, 0, 0, 0.18)',
            zIndex: 99999,
            maxHeight: '230px',
            overflowY: 'auto',
            padding: '4px 0',
            boxSizing: 'border-box'
          }}
        >
          {(searchable || options.length > 8) && (
            <div style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Search size={14} style={{ color: '#94a3b8' }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={language === 'kn' ? 'ಹುಡುಕಿ...' : 'Search...'}
                style={{ width: '100%', border: 'none', outline: 'none', fontSize: '12px', background: 'transparent' }}
                autoFocus
              />
            </div>
          )}

          {filteredOptions.length === 0 ? (
            <div style={{ padding: '10px 12px', fontSize: '12px', color: 'var(--color-text-secondary)', textAlign: 'center' }}>
              No matches found
            </div>
          ) : (
            filteredOptions.map((opt, idx) => {
              const isSelected = String(opt.value) === String(value);
              return (
                <div
                  key={idx}
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                    setSearchQuery('');
                  }}
                  style={{
                    padding: '8px 12px',
                    cursor: 'pointer',
                    background: isSelected ? 'rgba(11, 25, 44, 0.06)' : 'transparent',
                    borderBottom: '1px solid #f8fafc',
                    display: 'flex',
                    alignItems: 'center',
                    justify: 'space-between',
                    gap: '8px',
                    transition: 'background 0.1s ease'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = isSelected ? 'rgba(11, 25, 44, 0.08)' : 'rgba(11, 25, 44, 0.03)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = isSelected ? 'rgba(11, 25, 44, 0.06)' : 'transparent')}
                >
                  <div style={{ overflow: 'hidden' }}>
                    <div style={{ fontSize: '13px', fontWeight: isSelected ? '700' : '600', color: isSelected ? 'var(--color-navy)' : 'var(--color-text)' }}>
                      {opt.label}
                    </div>
                    {opt.subtitle && (
                      <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)', marginTop: '1px' }}>
                        {opt.subtitle}
                      </div>
                    )}
                  </div>
                  {isSelected && <Check size={14} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export default CustomSelect;
