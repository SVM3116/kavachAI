import React, { useState, useEffect, useRef } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

const MONTH_NAMES_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const MONTH_NAMES_KN = [
  'ಜನವರಿ', 'ಫೆಬ್ರವರಿ', 'ಮಾರ್ಚ್', 'ಏಪ್ರಿಲ್', 'ಮೇ', 'ಜೂನ್',
  'ಜುಲೈ', 'ಆಗಸ್ಟ್', 'ಸೆಪ್ಟೆಂಬರ್', 'ಅಕ್ಟೋಬರ್', 'ನವೆಂಬರ್', 'ಡಿಸೆಂಬರ್'
];

const WEEK_DAYS_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const WEEK_DAYS_KN = ['ಭಾ', 'ಸೋ', 'ಮಂ', 'ಬು', 'ಗು', 'ಶು', 'ಶ'];

/**
 * Parses date string in YYYY-MM-DD or DD-MM-YYYY safely without timezone shifts
 */
const parseDateString = (str) => {
  if (!str || typeof str !== 'string') return null;
  const trimmed = str.trim();
  
  // YYYY-MM-DD
  const matchYMD = trimmed.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (matchYMD) {
    const y = parseInt(matchYMD[1], 10);
    const m = parseInt(matchYMD[2], 10) - 1;
    const d = parseInt(matchYMD[3], 10);
    return { year: y, month: m, day: d, format: 'YYYY-MM-DD' };
  }
  
  // DD-MM-YYYY
  const matchDMY = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (matchDMY) {
    const d = parseInt(matchDMY[1], 10);
    const m = parseInt(matchDMY[2], 10) - 1;
    const y = parseInt(matchDMY[3], 10);
    return { year: y, month: m, day: d, format: 'DD-MM-YYYY' };
  }
  
  return null;
};

const formatDateOutput = (year, month, day, format = 'YYYY-MM-DD') => {
  const pad = (n) => String(n).padStart(2, '0');
  if (format === 'DD-MM-YYYY') {
    return `${pad(day)}-${pad(month + 1)}-${year}`;
  }
  return `${year}-${pad(month + 1)}-${pad(day)}`;
};

/**
 * Standardized CustomDatePicker component matching CustomSelect.jsx UI theme tokens.
 * Completely disables keyboard entry; selection is done via interactive popover.
 */
export const CustomDatePicker = ({
  value,
  onChange,
  placeholder,
  disabled = false,
  format, // 'YYYY-MM-DD' or 'DD-MM-YYYY'
  dropUp = false,
  style = {},
  buttonStyle = {},
  className = '',
  label = '',
  hasError = false,
  minYear = 1950,
  maxYear = 2035,
  allowClear = false
}) => {
  let language = 'en';
  try {
    const ctx = useLanguage();
    if (ctx?.language) language = ctx.language;
  } catch (_) {}

  const defaultPlaceholder = language === 'kn' ? 'ದಿನಾಂಕ ಆಯ್ಕೆಮಾಡಿ...' : 'Select Date...';
  const effectivePlaceholder = placeholder || defaultPlaceholder;

  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  // Parse current active value
  const parsed = parseDateString(value);
  const outputFormat = format || (parsed?.format ?? 'YYYY-MM-DD');

  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();
  const currentDay = today.getDate();

  // Calendar view navigation state (year & month currently browsed)
  const [viewYear, setViewYear] = useState(parsed ? parsed.year : currentYear);
  const [viewMonth, setViewMonth] = useState(parsed ? parsed.month : currentMonth);

  // Sync calendar browsed view when value changes or when opened
  useEffect(() => {
    if (parsed) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
  }, [value]);

  // Click outside listener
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

  const handlePrevMonth = (e) => {
    e.stopPropagation();
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = (e) => {
    e.stopPropagation();
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (day, m = viewMonth, y = viewYear) => {
    const formatted = formatDateOutput(y, m, day, outputFormat);
    onChange(formatted);
    setIsOpen(false);
  };

  const handleSelectToday = (e) => {
    e.stopPropagation();
    const formatted = formatDateOutput(currentYear, currentMonth, currentDay, outputFormat);
    setViewYear(currentYear);
    setViewMonth(currentMonth);
    onChange(formatted);
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange('');
    setIsOpen(false);
  };

  // Calendar Day Grid Computation
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay(); // 0 is Sunday
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

  const calendarDays = [];

  // Prev month filler days
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    calendarDays.push({
      day: daysInPrevMonth - i,
      month: viewMonth === 0 ? 11 : viewMonth - 1,
      year: viewMonth === 0 ? viewYear - 1 : viewYear,
      isCurrentMonth: false
    });
  }

  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    calendarDays.push({
      day: d,
      month: viewMonth,
      year: viewYear,
      isCurrentMonth: true
    });
  }

  // Next month filler days (fill up to 42 cells)
  const remainingCells = 42 - calendarDays.length;
  for (let d = 1; d <= remainingCells; d++) {
    calendarDays.push({
      day: d,
      month: viewMonth === 11 ? 0 : viewMonth + 1,
      year: viewMonth === 11 ? viewYear + 1 : viewYear,
      isCurrentMonth: false
    });
  }

  // Year options list
  const yearOptions = [];
  for (let y = maxYear; y >= minYear; y--) {
    yearOptions.push(y);
  }

  const monthNames = language === 'kn' ? MONTH_NAMES_KN : MONTH_NAMES_EN;
  const weekDayNames = language === 'kn' ? WEEK_DAYS_KN : WEEK_DAYS_EN;

  return (
    <div
      ref={containerRef}
      className={`custom-datepicker-container ${className}`}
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
          color: value ? 'var(--color-navy)' : 'var(--color-text-secondary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.6 : 1,
          boxSizing: 'border-box',
          textAlign: 'left',
          fontWeight: value ? '600' : '400',
          transition: 'all 0.15s ease',
          boxShadow: isOpen ? '0 0 0 3px rgba(11, 25, 44, 0.08)' : 'none',
          ...buttonStyle
        }}
      >
        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginRight: '8px' }}>
          {value || effectivePlaceholder}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {allowClear && value && !disabled && (
            <span
              onClick={handleClear}
              title={language === 'kn' ? 'ಅಳಿಸಿ' : 'Clear'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#94a3b8',
                cursor: 'pointer',
                borderRadius: '50%',
                padding: '2px'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
              onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
            >
              <X size={14} />
            </span>
          )}
          <CalendarIcon
            size={16}
            style={{
              flexShrink: 0,
              color: isOpen ? 'var(--color-navy)' : 'var(--color-text-secondary)',
              transition: 'color 0.15s'
            }}
          />
        </div>
      </button>

      {/* Popover Calendar */}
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
          {/* Calendar Header: Month/Year navigation */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '10px',
              paddingBottom: '8px',
              borderBottom: '1px solid #f1f5f9'
            }}
          >
            <button
              type="button"
              onClick={handlePrevMonth}
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: '6px',
                background: '#f8fafc',
                cursor: 'pointer',
                padding: '4px 6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--color-navy)',
                transition: 'background 0.15s'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = '#e2e8f0')}
              onMouseLeave={(e) => (e.currentTarget.style.background = '#f8fafc')}
              title={language === 'kn' ? 'ಹಿಂದಿನ ತಿಂಗಳು' : 'Previous Month'}
            >
              <ChevronLeft size={16} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              {/* Month Dropdown */}
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(parseInt(e.target.value, 10))}
                style={{
                  fontSize: '13px',
                  fontWeight: '700',
                  color: 'var(--color-navy)',
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  padding: '4px 6px',
                  cursor: 'pointer',
                  outline: 'none'
                }}
              >
                {monthNames.map((name, idx) => (
                  <option key={idx} value={idx}>
                    {name}
                  </option>
                ))}
              </select>

              {/* Year Dropdown */}
              <select
                value={viewYear}
                onChange={(e) => setViewYear(parseInt(e.target.value, 10))}
                style={{
                  fontSize: '13px',
                  fontWeight: '700',
                  color: 'var(--color-navy)',
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  padding: '4px 6px',
                  cursor: 'pointer',
                  outline: 'none'
                }}
              >
                {yearOptions.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: '6px',
                background: '#f8fafc',
                cursor: 'pointer',
                padding: '4px 6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--color-navy)',
                transition: 'background 0.15s'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = '#e2e8f0')}
              onMouseLeave={(e) => (e.currentTarget.style.background = '#f8fafc')}
              title={language === 'kn' ? 'ಮುಂದಿನ ತಿಂಗಳು' : 'Next Month'}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Weekday Column Headers */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              textAlign: 'center',
              marginBottom: '6px'
            }}
          >
            {weekDayNames.map((d, i) => (
              <div
                key={i}
                style={{
                  fontSize: '11px',
                  fontWeight: '700',
                  color: i === 0 ? '#ef4444' : 'var(--color-text-secondary)',
                  padding: '4px 0',
                  textTransform: 'uppercase'
                }}
              >
                {d}
              </div>
            ))}
          </div>

          {/* 7-Column Day Grid (42 cells) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: '3px'
            }}
          >
            {calendarDays.map((item, idx) => {
              const isSelected =
                parsed &&
                parsed.day === item.day &&
                parsed.month === item.month &&
                parsed.year === item.year;

              const isToday =
                item.day === currentDay &&
                item.month === currentMonth &&
                item.year === currentYear;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectDay(item.day, item.month, item.year)}
                  style={{
                    height: '34px',
                    width: '100%',
                    border: isSelected
                      ? '1.5px solid var(--color-saffron)'
                      : isToday
                      ? '1.5px solid var(--color-navy)'
                      : 'none',
                    borderRadius: '6px',
                    background: isSelected
                      ? 'var(--color-navy)'
                      : isToday
                      ? 'rgba(11, 25, 44, 0.05)'
                      : 'transparent',
                    color: isSelected
                      ? 'var(--color-white)'
                      : !item.isCurrentMonth
                      ? '#cbd5e1'
                      : 'var(--color-navy)',
                    fontSize: '12.5px',
                    fontWeight: isSelected ? '700' : isToday ? '700' : item.isCurrentMonth ? '500' : '400',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                    transition: 'all 0.1s ease',
                    padding: 0
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.background = 'rgba(11, 25, 44, 0.08)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.background = isToday
                        ? 'rgba(11, 25, 44, 0.05)'
                        : 'transparent';
                    }
                  }}
                >
                  <span>{item.day}</span>
                  {isToday && !isSelected && (
                    <span
                      style={{
                        position: 'absolute',
                        bottom: '3px',
                        width: '4px',
                        height: '4px',
                        borderRadius: '50%',
                        background: 'var(--color-saffron)'
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Quick Action Footer */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: '10px',
              paddingTop: '8px',
              borderTop: '1px solid #f1f5f9'
            }}
          >
            <button
              type="button"
              onClick={handleSelectToday}
              style={{
                fontSize: '12px',
                fontWeight: '700',
                color: 'var(--color-saffron)',
                background: 'rgba(212, 134, 11, 0.08)',
                border: '1px solid rgba(212, 134, 11, 0.3)',
                borderRadius: '6px',
                padding: '4px 10px',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(212, 134, 11, 0.15)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(212, 134, 11, 0.08)')}
            >
              {language === 'kn' ? 'ಇಂದು (Today)' : 'Today'}
            </button>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              style={{
                fontSize: '12px',
                fontWeight: '600',
                color: 'var(--color-text-secondary)',
                background: '#f8fafc',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '4px 10px',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = '#e2e8f0')}
              onMouseLeave={(e) => (e.currentTarget.style.background = '#f8fafc')}
            >
              {language === 'kn' ? 'ಮುಚ್ಚು' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomDatePicker;
