import React, { useState, useEffect, useRef } from 'react';
import { Clock } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const CustomTimePicker = ({ value, onChange, disabled }) => {
  const { language } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [activeUnit, setActiveUnit] = useState('hour'); // 'hour' or 'minute'
  
  // Internal state for 12-hour elements
  const [hour, setHour] = useState(10); // 1 to 12
  const [minute, setMinute] = useState(30); // 0 to 59
  const [ampm, setAmpm] = useState('PM'); // 'AM' or 'PM'
  
  const containerRef = useRef(null);

  // Sync internal state with 24-hour value from prop (format: "HH:MM")
  useEffect(() => {
    if (value) {
      const parts = value.split(':');
      if (parts.length === 2) {
        let h24 = parseInt(parts[0], 10);
        let m = parseInt(parts[1], 10);
        
        let suffix = h24 >= 12 ? 'PM' : 'AM';
        let h12 = h24 % 12;
        if (h12 === 0) h12 = 12;
        
        setHour(h12);
        setMinute(isNaN(m) ? 0 : m);
        setAmpm(suffix);
      }
    }
  }, [value]);

  // Compute 24-hour string and trigger onChange
  const updateTime = (newHour, newMin, newAmpm) => {
    let h24 = newHour % 12;
    if (newAmpm === 'PM') {
      h24 += 12;
    }
    const padHour = String(h24).padStart(2, '0');
    const padMin = String(newMin).padStart(2, '0');
    onChange(`${padHour}:${padMin}`);
  };

  const handleClockNumberClick = (num) => {
    if (activeUnit === 'hour') {
      setHour(num);
      updateTime(num, minute, ampm);
      setActiveUnit('minute'); // Auto switch focus to minute selection
    } else {
      const minVal = num === 12 ? 0 : num * 5;
      setMinute(minVal);
      updateTime(hour, minVal, ampm);
    }
  };

  const handleAmpmSelect = (suffix) => {
    setAmpm(suffix);
    updateTime(hour, minute, suffix);
  };

  const handleHourDropdownChange = (e) => {
    const val = parseInt(e.target.value, 10);
    setHour(val);
    updateTime(val, minute, ampm);
  };

  const handleMinuteDropdownChange = (e) => {
    const val = parseInt(e.target.value, 10);
    setMinute(val);
    updateTime(hour, val, ampm);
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
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Format 12-hour string for input display
  const getDisplayString = () => {
    if (!value) return '';
    const padHour = String(hour).padStart(2, '0');
    const padMin = String(minute).padStart(2, '0');
    return `${padHour}:${padMin} ${ampm}`;
  };

  // Helper to generate coordinates for clock numbers
  const getNumberStyle = (index, total) => {
    const radius = 70; // px
    const angle = (index * (360 / total) - 90) * (Math.PI / 180);
    const x = 90 + radius * Math.cos(angle);
    const y = 90 + radius * Math.sin(angle);
    return {
      position: 'absolute',
      left: `${x}px`,
      top: `${y}px`,
      transform: 'translate(-50%, -50%)',
      width: '26px',
      height: '26px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '13px',
      fontWeight: '700',
      cursor: 'pointer',
      borderRadius: '50%',
      transition: 'all 0.15s ease'
    };
  };

  // Pre-generate hours and minutes options
  const hourOptions = Array.from({ length: 12 }, (_, i) => i + 1);
  const minuteOptions = Array.from({ length: 60 }, (_, i) => i);

  return (
    <div className="custom-timepicker-container" ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      <div 
        onClick={() => !disabled && setIsOpen(!isOpen)} 
        style={{ position: 'relative', width: '100%', cursor: disabled ? 'not-allowed' : 'pointer' }}
      >
        <input
          type="text"
          value={getDisplayString()}
          readOnly
          disabled={disabled}
          placeholder={language === 'kn' ? 'ಸಮಯ ಆಯ್ಕೆಮಾಡಿ (12H)' : 'Select incident time (12H)'}
          style={{ 
            width: '100%',
            height: '44px',
            minHeight: '44px',
            padding: '0.65rem 2.5rem 0.65rem 0.85rem',
            fontSize: '13.5px',
            fontWeight: '500',
            border: '1px solid #cbd5e1',
            borderRadius: '6px',
            boxSizing: 'border-box',
            cursor: disabled ? 'not-allowed' : 'pointer'
          }}
        />
        <Clock 
          size={16} 
          style={{ 
            position: 'absolute', 
            right: '0.75rem', 
            top: '50%', 
            transform: 'translateY(-50%)', 
            pointerEvents: 'none', 
            color: 'var(--color-text-secondary)' 
          }} 
        />
      </div>

      {isOpen && (
        <div className="timepicker-popover">
          {/* Numerical Input Controls & AM/PM Toggle */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', borderBottom: '1px solid var(--color-border)', paddingBottom: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <select 
                value={hour} 
                onChange={handleHourDropdownChange}
                onClick={() => setActiveUnit('hour')}
                style={{ 
                  width: '65px', 
                  padding: '0.35rem', 
                  fontSize: '14px', 
                  fontWeight: '600',
                  border: activeUnit === 'hour' ? '2px solid var(--color-saffron)' : '1px solid var(--color-border)',
                  outline: 'none',
                  backgroundColor: activeUnit === 'hour' ? 'rgba(212, 134, 11, 0.05)' : 'var(--color-white)',
                  transition: 'all 0.15s ease'
                }}
              >
                {hourOptions.map(h => (
                  <option key={h} value={h}>{String(h).padStart(2, '0')}</option>
                ))}
              </select>
              <span style={{ fontWeight: '700', fontSize: '16px' }}>:</span>
              <select 
                value={minute} 
                onChange={handleMinuteDropdownChange}
                onClick={() => setActiveUnit('minute')}
                style={{ 
                  width: '65px', 
                  padding: '0.35rem', 
                  fontSize: '14px', 
                  fontWeight: '600',
                  border: activeUnit === 'minute' ? '2px solid var(--color-saffron)' : '1px solid var(--color-border)',
                  outline: 'none',
                  backgroundColor: activeUnit === 'minute' ? 'rgba(212, 134, 11, 0.05)' : 'var(--color-white)',
                  transition: 'all 0.15s ease'
                }}
              >
                {minuteOptions.map(m => (
                  <option key={m} value={m}>{String(m).padStart(2, '0')}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: '2px', border: '1px solid var(--color-border)', borderRadius: 'var(--border-radius)', padding: '2px', backgroundColor: 'var(--color-off-white)' }}>
              <button 
                type="button"
                onClick={() => handleAmpmSelect('AM')}
                style={{
                  padding: '0.25rem 0.6rem',
                  fontSize: '11px',
                  fontWeight: '700',
                  border: 'none',
                  backgroundColor: ampm === 'AM' ? 'var(--color-navy)' : 'transparent',
                  color: ampm === 'AM' ? 'var(--color-white)' : 'var(--color-text-secondary)',
                  cursor: 'pointer',
                  borderRadius: 'var(--border-radius)',
                  transition: 'all 0.15s ease'
                }}
              >
                AM
              </button>
              <button 
                type="button"
                onClick={() => handleAmpmSelect('PM')}
                style={{
                  padding: '0.25rem 0.6rem',
                  fontSize: '11px',
                  fontWeight: '700',
                  border: 'none',
                  backgroundColor: ampm === 'PM' ? 'var(--color-navy)' : 'transparent',
                  color: ampm === 'PM' ? 'var(--color-white)' : 'var(--color-text-secondary)',
                  cursor: 'pointer',
                  borderRadius: 'var(--border-radius)',
                  transition: 'all 0.15s ease'
                }}
              >
                PM
              </button>
            </div>
          </div>

          {/* Prompt/Guide string */}
          <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)', fontWeight: '600', display: 'flex', justifyContent: 'space-between', padding: '0 0.25rem' }}>
            <span>{language === 'kn' ? 'ಗಡಿಯಾರದ ಮೇಲೆ ಕ್ಲಿಕ್ ಮಾಡಿ' : 'CLICK ON CLOCK TO SELECT'}</span>
            <span style={{ color: 'var(--color-navy)' }}>
              {activeUnit === 'hour' 
                ? (language === 'kn' ? 'ಗಂಟೆ ಹೊಂದಿಸಲಾಗುತ್ತಿದೆ' : 'Setting Hour') 
                : (language === 'kn' ? 'ನಿಮಿಷ ಹೊಂದಿಸಲಾಗುತ್ತಿದೆ' : 'Setting Minute')}
            </span>
          </div>

          {/* Interactive Analog Clock Face */}
          <div style={{ display: 'flex', justifyContent: 'center', padding: '0.5rem 0' }}>
            <div 
              style={{
                position: 'relative',
                width: '180px',
                height: '180px',
                borderRadius: '50%',
                backgroundColor: 'var(--color-off-white)',
                border: '2px solid var(--color-border)'
              }}
            >
              {/* Clock center pivot */}
              <div 
                style={{
                  position: 'absolute',
                  left: '90px',
                  top: '90px',
                  transform: 'translate(-50%, -50%)',
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--color-navy)',
                  zIndex: 10
                }}
              />

              {/* Hour hand (shorter, pointing to hour position with slight minute offset) */}
              <div 
                style={{
                  position: 'absolute',
                  left: '90px',
                  top: '90px',
                  height: '42px',
                  width: '3.5px',
                  backgroundColor: 'var(--color-navy)',
                  transformOrigin: 'top center',
                  transform: `translate(-50%, 0) rotate(${(hour * 30) + (minute * 0.5) + 180}deg)`, 
                  zIndex: 6,
                  borderRadius: '2px'
                }}
              />

              {/* Minute hand (longer, pointing to exact minute) */}
              <div 
                style={{
                  position: 'absolute',
                  left: '90px',
                  top: '90px',
                  height: '65px',
                  width: '2px',
                  backgroundColor: 'var(--color-saffron)',
                  transformOrigin: 'top center',
                  transform: `translate(-50%, 0) rotate(${(minute * 6) + 180}deg)`, 
                  zIndex: 5
                }}
              >
                {/* Minute hand tip circle */}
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

              {/* Unified Clock Face Numbers: 1 to 12 */}
              {Array.from({ length: 12 }, (_, i) => i + 1).map((num) => {
                const isHourActive = hour === num;
                const roundedMin = Math.round(minute / 5);
                const isMinuteActive = roundedMin === num || (num === 12 && roundedMin === 0 || num === 12 && roundedMin === 12);
                
                let numBg = 'transparent';
                let numColor = 'var(--color-text-primary)';
                
                if (isHourActive && isMinuteActive) {
                  // Both active: Gradient style
                  numBg = 'linear-gradient(135deg, var(--color-navy) 50%, var(--color-saffron) 50%)';
                  numColor = 'var(--color-white)';
                } else if (isHourActive) {
                  // Only hour active: Navy background
                  numBg = 'var(--color-navy)';
                  numColor = 'var(--color-white)';
                } else if (isMinuteActive) {
                  // Only minute active: Saffron background
                  numBg = 'var(--color-saffron)';
                  numColor = 'var(--color-navy)';
                }

                return (
                  <div 
                    key={num}
                    onClick={() => handleClockNumberClick(num)}
                    style={{
                      ...getNumberStyle(num, 12),
                      background: numBg,
                      color: numColor,
                      boxShadow: (isHourActive || isMinuteActive) ? '0 1px 4px rgba(0,0,0,0.2)' : 'none'
                    }}
                    className="clock-number"
                    title={language === 'kn' ? `ಗಂಟೆ: ${num}, ನಿಮಿಷ: ${num === 12 ? '00' : String(num * 5).padStart(2, '0')}` : `Hour: ${num}, Min: ${num === 12 ? '00' : String(num * 5).padStart(2, '0')}`}
                  >
                    {num}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Confirm Button */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
            <button 
              type="button" 
              onClick={() => setIsOpen(false)}
              className="btn btn-secondary"
              style={{ padding: '0.35rem 1rem', fontSize: '12px' }}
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
