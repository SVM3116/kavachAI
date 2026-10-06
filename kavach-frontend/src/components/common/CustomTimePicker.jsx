import React, { useState, useEffect, useRef } from 'react';
import { Clock, Check } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

/**
 * Standardized CustomTimePicker component matching CustomSelect.jsx UI design tokens.
 * Completely disables keyboard entry; selection is done via interactive popover.
 * Supports both 12-hour (e.g. "10:00 AM") and 24-hour (e.g. "10:00") string formats.
 */
export const CustomTimePicker = ({
  value,
  onChange,
  placeholder,
  disabled = false,
  format, // '12h' or '24h'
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

  // Determine effective format: '12h' or '24h'
  const is12HourExplicit = format === '12h';
  const is24HourExplicit = format === '24h';
  const hasAmPmInValue = typeof value === 'string' && /[ap]m/i.test(value);
  const effectiveFormat = is24HourExplicit ? '24h' : is12HourExplicit ? '12h' : (hasAmPmInValue ? '12h' : '12h');

  const defaultPlaceholder =
    language === 'kn'
      ? effectiveFormat === '12h'
        ? 'ಸಮಯ ಆಯ್ಕೆಮಾಡಿ (12H)'
        : 'ಸಮಯ ಆಯ್ಕೆಮಾಡಿ'
      : effectiveFormat === '12h'
      ? 'Select Time (12H)'
      : 'Select Time';
  const effectivePlaceholder = placeholder || defaultPlaceholder;

  const [isOpen, setIsOpen] = useState(false);
  const [activeUnit, setActiveUnit] = useState('hour'); // 'hour' or 'minute'

  // Internal state for 12-hour elements
  const [hour, setHour] = useState(10); // 1 to 12
  const [minute, setMinute] = useState(0); // 0 to 59
  const [ampm, setAmpm] = useState('AM'); // 'AM' or 'PM'

  const containerRef = useRef(null);

  // Sync internal state with input value from prop
  useEffect(() => {
    if (value && typeof value === 'string') {
      const clean = value.trim();
      const match12 = clean.match(/^(\d{1,2}):(\d{2})(?:\s*([ap]m))?$/i);
      if (match12) {
        let h = parseInt(match12[1], 10);
        let m = parseInt(match12[2], 10);
        let suffix = match12[3] ? match12[3].toUpperCase() : null;

        if (suffix) {
          // Explicit 12-hour
          if (h === 0) h = 12;
          if (h > 12) h = h % 12;
          setHour(h || 12);
          setMinute(isNaN(m) ? 0 : m);
          setAmpm(suffix);
        } else {
          // 24-hour string like "14:30"
          let suf = h >= 12 ? 'PM' : 'AM';
          let h12 = h % 12;
          if (h12 === 0) h12 = 12;
          setHour(h12);
          setMinute(isNaN(m) ? 0 : m);
          setAmpm(suf);
        }
      }
    }
  }, [value]);

  // Compute output string and trigger onChange
  const emitChange = (newHour, newMin, newAmpm) => {
    const padMin = String(newMin).padStart(2, '0');

    if (effectiveFormat === '24h') {
      let h24 = newHour % 12;
      if (newAmpm === 'PM') h24 += 12;
      const padHour = String(h24).padStart(2, '0');
      onChange(`${padHour}:${padMin}`);
    } else {
      // 12-hour format e.g. "10:00 AM"
      const padHour = String(newHour).padStart(2, '0');
      onChange(`${padHour}:${padMin} ${newAmpm}`);
    }
  };

  const handleClockNumberClick = (num) => {
    if (activeUnit === 'hour') {
      setHour(num);
      emitChange(num, minute, ampm);
      setActiveUnit('minute'); // Auto switch focus to minute selection
    } else {
      const minVal = num === 12 ? 0 : num * 5;
      setMinute(minVal);
      emitChange(hour, minVal, ampm);
    }
  };

  const handleAmpmSelect = (suffix) => {
    setAmpm(suffix);
    emitChange(hour, minute, suffix);
  };

  const handleHourDropdownChange = (e) => {
    const val = parseInt(e.target.value, 10);
    setHour(val);
    emitChange(val, minute, ampm);
  };

  const handleMinuteDropdownChange = (e) => {
    const val = parseInt(e.target.value, 10);
    setMinute(val);
    emitChange(hour, val, ampm);
  };

  // Quick preset selection
  const handleQuickPreset = (h, m, suf) => {
    setHour(h);
    setMinute(m);
    setAmpm(suf);
    emitChange(h, m, suf);
  };

  const handleCurrentTime = () => {
    const now = new Date();
    let h24 = now.getHours();
    let m = now.getMinutes();
    let suf = h24 >= 12 ? 'PM' : 'AM';
    let h12 = h24 % 12;
    if (h12 === 0) h12 = 12;
    setHour(h12);
    setMinute(m);
    setAmpm(suf);
    emitChange(h12, m, suf);
  };

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Display string for the trigger button
  const displayString = value ? String(value) : '';

  // Coordinates calculation for clock numbers
  const getNumberStyle = (index, total) => {
    const radius = 68; // px
    const angle = (index * (360 / total) - 90) * (Math.PI / 180);
    const x = 85 + radius * Math.cos(angle);
    const y = 85 + radius * Math.sin(angle);
    return {
      position: 'absolute',
      left: `${x}px`,
      top: `${y}px`,
      transform: 'translate(-50%, -50%)',
      width: '24px',
      height: '24px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '12px',
      fontWeight: '700',
      cursor: 'pointer',
      borderRadius: '50%',
      transition: 'all 0.15s ease'
    };
  };

  const hourOptions = Array.from({ length: 12 }, (_, i) => i + 1);
  const minuteOptions = Array.from({ length: 60 }, (_, i) => i);

  return (
    <div
      ref={containerRef}
      className={`custom-timepicker-container ${className}`}
      style={{ position: 'relative', width: '100%', boxSizing: 'border-box', ...style }}
    >
      {label && (
        <label
          style={{
            fontSize: '11px',
            fontWeight: '600',
            color: 'var(--color-text-secondary)',
            display: 'block',
            marginBottom: '4px',
            textTransform: 'uppercase'
          }}
        >
          {label}
        </label>
      )}

      {/* Button trigger: zero keyboard input possible, matching CustomSelect.jsx */}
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
          border: hasError
            ? '1.5px solid #ef4444'
            : isOpen
            ? '1.5px solid var(--color-navy)'
            : '1px solid #cbd5e1',
          fontSize: '13.5px',
          background: 'var(--color-white)',
          color: displayString ? 'var(--color-navy)' : 'var(--color-text-secondary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.6 : 1,
          boxSizing: 'border-box',
          textAlign: 'left',
          fontWeight: displayString ? '600' : '400',
          transition: 'all 0.15s ease',
          boxShadow: isOpen ? '0 0 0 3px rgba(11, 25, 44, 0.08)' : 'none',
          ...buttonStyle
        }}
      >
        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginRight: '8px' }}>
          {displayString || effectivePlaceholder}
        </span>
        <Clock
          size={16}
          style={{
            flexShrink: 0,
            color: isOpen ? 'var(--color-navy)' : 'var(--color-text-secondary)',
            transition: 'color 0.15s'
          }}
        />
      </button>

      {/* Popover */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            ...(dropUp ? { bottom: '105%', top: 'auto', marginBottom: '4px' } : { top: '105%', marginTop: '4px' }),
            left: 0,
            width: '310px',
            maxWidth: '100vw',
            background: '#ffffff',
            border: '1px solid var(--color-border)',
            borderRadius: '8px',
            boxShadow: '0 10px 25px rgba(0, 0, 0, 0.18)',
            zIndex: 99999,
            padding: '12px',
            boxSizing: 'border-box',
            animation: 'fadeIn 0.15s ease-out'
          }}
        >
          {/* Numerical Selectors & AM/PM Toggle */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              borderBottom: '1px solid #f1f5f9',
              paddingBottom: '8px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <select
                value={hour}
                onChange={handleHourDropdownChange}
                onClick={() => setActiveUnit('hour')}
                style={{
                  width: '60px',
                  padding: '4px 6px',
                  fontSize: '13px',
                  fontWeight: '700',
                  color: 'var(--color-navy)',
                  background: activeUnit === 'hour' ? 'rgba(212, 134, 11, 0.08)' : '#f8fafc',
                  border: activeUnit === 'hour' ? '1.5px solid var(--color-saffron)' : '1px solid #cbd5e1',
                  borderRadius: '6px',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                {hourOptions.map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}
                  </option>
                ))}
              </select>

              <span style={{ fontWeight: '700', fontSize: '15px', color: 'var(--color-navy)' }}>:</span>

              <select
                value={minute}
                onChange={handleMinuteDropdownChange}
                onClick={() => setActiveUnit('minute')}
                style={{
                  width: '60px',
                  padding: '4px 6px',
                  fontSize: '13px',
                  fontWeight: '700',
                  color: 'var(--color-navy)',
                  background: activeUnit === 'minute' ? 'rgba(212, 134, 11, 0.08)' : '#f8fafc',
                  border: activeUnit === 'minute' ? '1.5px solid var(--color-saffron)' : '1px solid #cbd5e1',
                  borderRadius: '6px',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                {minuteOptions.map((m) => (
                  <option key={m} value={m}>
                    {String(m).padStart(2, '0')}
                  </option>
                ))}
              </select>
            </div>

            {/* AM / PM Toggle */}
            <div
              style={{
                display: 'flex',
                gap: '2px',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '2px',
                backgroundColor: '#f8fafc'
              }}
            >
              <button
                type="button"
                onClick={() => handleAmpmSelect('AM')}
                style={{
                  padding: '4px 8px',
                  fontSize: '11px',
                  fontWeight: '700',
                  border: 'none',
                  backgroundColor: ampm === 'AM' ? 'var(--color-navy)' : 'transparent',
                  color: ampm === 'AM' ? 'var(--color-white)' : 'var(--color-text-secondary)',
                  cursor: 'pointer',
                  borderRadius: '4px',
                  transition: 'all 0.15s ease'
                }}
              >
                AM
              </button>
              <button
                type="button"
                onClick={() => handleAmpmSelect('PM')}
                style={{
                  padding: '4px 8px',
                  fontSize: '11px',
                  fontWeight: '700',
                  border: 'none',
                  backgroundColor: ampm === 'PM' ? 'var(--color-navy)' : 'transparent',
                  color: ampm === 'PM' ? 'var(--color-white)' : 'var(--color-text-secondary)',
                  cursor: 'pointer',
                  borderRadius: '4px',
                  transition: 'all 0.15s ease'
                }}
              >
                PM
              </button>
            </div>
          </div>

          {/* Quick preset chips */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '4px',
              padding: '6px 0',
              borderBottom: '1px solid #f1f5f9'
            }}
          >
            <button
              type="button"
              onClick={handleCurrentTime}
              style={{
                fontSize: '11px',
                fontWeight: '700',
                color: 'var(--color-saffron)',
                background: 'rgba(212, 134, 11, 0.08)',
                border: '1px solid rgba(212, 134, 11, 0.3)',
                borderRadius: '4px',
                padding: '2px 6px',
                cursor: 'pointer'
              }}
            >
              {language === 'kn' ? 'ಈಗ (Now)' : 'Now'}
            </button>
            {[
              { h: 9, m: 0, s: 'AM' },
              { h: 10, m: 0, s: 'AM' },
              { h: 11, m: 30, s: 'AM' },
              { h: 12, m: 30, s: 'PM' },
              { h: 2, m: 30, s: 'PM' },
              { h: 5, m: 0, s: 'PM' }
            ].map((p, idx) => {
              const labelText = `${String(p.h).padStart(2, '0')}:${String(p.m).padStart(2, '0')} ${p.s}`;
              const isMatch = hour === p.h && minute === p.m && ampm === p.s;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleQuickPreset(p.h, p.m, p.s)}
                  style={{
                    fontSize: '11px',
                    fontWeight: isMatch ? '700' : '500',
                    color: isMatch ? '#ffffff' : 'var(--color-navy)',
                    background: isMatch ? 'var(--color-navy)' : '#f8fafc',
                    border: '1px solid #cbd5e1',
                    borderRadius: '4px',
                    padding: '2px 6px',
                    cursor: 'pointer',
                    transition: 'all 0.1s ease'
                  }}
                >
                  {labelText}
                </button>
              );
            })}
          </div>

          {/* Prompt / Helper Header */}
          <div
            style={{
              fontSize: '11px',
              color: 'var(--color-text-secondary)',
              fontWeight: '600',
              display: 'flex',
              justifyContent: 'space-between',
              padding: '6px 2px 2px 2px'
            }}
          >
            <span>{language === 'kn' ? 'ಗಡಿಯಾರದ ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ' : 'CLICK CLOCK TO ADJUST'}</span>
            <span style={{ color: 'var(--color-navy)', fontWeight: '700' }}>
              {activeUnit === 'hour'
                ? language === 'kn'
                  ? 'ಗಂಟೆ ಹೊಂದಿಸಿ'
                  : 'Setting Hour'
                : language === 'kn'
                ? 'ನಿಮಿಷ ಹೊಂದಿಸಿ'
                : 'Setting Minute'}
            </span>
          </div>

          {/* Interactive Analog Clock Face */}
          <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0' }}>
            <div
              style={{
                position: 'relative',
                width: '170px',
                height: '170px',
                borderRadius: '50%',
                backgroundColor: '#f8fafc',
                border: '2px solid #e2e8f0'
              }}
            >
              {/* Clock center pivot */}
              <div
                style={{
                  position: 'absolute',
                  left: '85px',
                  top: '85px',
                  transform: 'translate(-50%, -50%)',
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--color-navy)',
                  zIndex: 10
                }}
              />

              {/* Hour hand */}
              <div
                style={{
                  position: 'absolute',
                  left: '85px',
                  top: '85px',
                  height: '38px',
                  width: '3.5px',
                  backgroundColor: 'var(--color-navy)',
                  transformOrigin: 'top center',
                  transform: `translate(-50%, 0) rotate(${hour * 30 + minute * 0.5 + 180}deg)`,
                  zIndex: 6,
                  borderRadius: '2px'
                }}
              />

              {/* Minute hand */}
              <div
                style={{
                  position: 'absolute',
                  left: '85px',
                  top: '85px',
                  height: '58px',
                  width: '2px',
                  backgroundColor: 'var(--color-saffron)',
                  transformOrigin: 'top center',
                  transform: `translate(-50%, 0) rotate(${minute * 6 + 180}deg)`,
                  zIndex: 5
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    left: '50%',
                    transform: 'translate(-50%, 50%)',
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    backgroundColor: 'var(--color-saffron)'
                  }}
                />
              </div>

              {/* Clock Face Numbers: 1 to 12 */}
              {Array.from({ length: 12 }, (_, i) => i + 1).map((num) => {
                const isHourActive = hour === num;
                const roundedMin = Math.round(minute / 5);
                const isMinuteActive =
                  roundedMin === num || (num === 12 && (roundedMin === 0 || roundedMin === 12));

                let numBg = 'transparent';
                let numColor = 'var(--color-text)';

                if (isHourActive && isMinuteActive) {
                  numBg = 'linear-gradient(135deg, var(--color-navy) 50%, var(--color-saffron) 50%)';
                  numColor = '#ffffff';
                } else if (isHourActive) {
                  numBg = 'var(--color-navy)';
                  numColor = '#ffffff';
                } else if (isMinuteActive) {
                  numBg = 'var(--color-saffron)';
                  numColor = '#ffffff';
                }

                return (
                  <div
                    key={num}
                    onClick={() => handleClockNumberClick(num)}
                    style={{
                      ...getNumberStyle(num, 12),
                      background: numBg,
                      color: numColor,
                      boxShadow: isHourActive || isMinuteActive ? '0 1px 4px rgba(0,0,0,0.2)' : 'none'
                    }}
                    title={
                      language === 'kn'
                        ? `ಗಂಟೆ: ${num}, ನಿಮಿಷ: ${num === 12 ? '00' : String(num * 5).padStart(2, '0')}`
                        : `Hour: ${num}, Min: ${num === 12 ? '00' : String(num * 5).padStart(2, '0')}`
                    }
                  >
                    {num}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Confirm Button */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              marginTop: '6px',
              paddingTop: '6px',
              borderTop: '1px solid #f1f5f9'
            }}
          >
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              style={{
                fontSize: '12px',
                fontWeight: '700',
                color: '#ffffff',
                background: 'var(--color-navy)',
                border: 'none',
                borderRadius: '6px',
                padding: '5px 14px',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              {language === 'kn' ? 'ಖಚಿತಪಡಿಸಿ' : 'Done'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomTimePicker;
