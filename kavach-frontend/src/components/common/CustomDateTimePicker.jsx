import React, { useState, useEffect, useRef } from 'react';
import { Calendar as CalendarIcon, Clock, ChevronLeft, ChevronRight, Check } from 'lucide-react';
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
 * Splits and parses combined timestamp string e.g. "02-09-2026 09:30 AM" or "2026-09-02 10:00 AM"
 */
const parseDateTime = (str) => {
  const today = new Date();
  let defaultYear = today.getFullYear();
  let defaultMonth = today.getMonth();
  let defaultDay = today.getDate();
  let defaultHour = 10;
  let defaultMinute = 0;
  let defaultAmpm = 'AM';
  let dateFormat = 'DD-MM-YYYY';

  if (!str || typeof str !== 'string') {
    return {
      year: defaultYear,
      month: defaultMonth,
      day: defaultDay,
      hour: defaultHour,
      minute: defaultMinute,
      ampm: defaultAmpm,
      dateFormat
    };
  }

  const clean = str.trim();

  // Try extracting date and time with regex
  // Matches: [Date] [Time]
  const match = clean.match(/^(\d{1,4}[/-]\d{1,2}[/-]\d{1,4})\s+(.*)$/);
  let datePart = match ? match[1] : clean;
  let timePart = match ? match[2] : '';

  // Parse Date part
  const matchYMD = datePart.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (matchYMD) {
    defaultYear = parseInt(matchYMD[1], 10);
    defaultMonth = parseInt(matchYMD[2], 10) - 1;
    defaultDay = parseInt(matchYMD[3], 10);
    dateFormat = 'YYYY-MM-DD';
  } else {
    const matchDMY = datePart.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (matchDMY) {
      defaultDay = parseInt(matchDMY[1], 10);
      defaultMonth = parseInt(matchDMY[2], 10) - 1;
      defaultYear = parseInt(matchDMY[3], 10);
      dateFormat = 'DD-MM-YYYY';
    }
  }

  // Parse Time part
  if (timePart) {
    const timeMatch = timePart.match(/^(\d{1,2}):(\d{2})(?:\s*([ap]m))?$/i);
    if (timeMatch) {
      let h = parseInt(timeMatch[1], 10);
      let m = parseInt(timeMatch[2], 10);
      let suf = timeMatch[3] ? timeMatch[3].toUpperCase() : null;

      if (suf) {
        if (h === 0) h = 12;
        if (h > 12) h = h % 12;
        defaultHour = h;
        defaultMinute = isNaN(m) ? 0 : m;
        defaultAmpm = suf;
      } else {
        defaultAmpm = h >= 12 ? 'PM' : 'AM';
        let h12 = h % 12;
        if (h12 === 0) h12 = 12;
        defaultHour = h12;
        defaultMinute = isNaN(m) ? 0 : m;
      }
    }
  }

  return {
    year: defaultYear,
    month: defaultMonth,
    day: defaultDay,
    hour: defaultHour,
    minute: defaultMinute,
    ampm: defaultAmpm,
    dateFormat
  };
};

const formatCombinedDateTime = (y, m, d, h, min, ampm, dateFormat = 'DD-MM-YYYY') => {
  const pad = (n) => String(n).padStart(2, '0');
  const dateStr =
    dateFormat === 'YYYY-MM-DD'
      ? `${y}-${pad(m + 1)}-${pad(d)}`
      : `${pad(d)}-${pad(m + 1)}-${y}`;
  const timeStr = `${pad(h)}:${pad(min)} ${ampm}`;
  return `${dateStr} ${timeStr}`;
};

/**
 * Standardized CustomDateTimePicker component for combined date & time fields.
 * Disables keyboard entry and provides interactive tabbed calendar + clock selection.
 */
export const CustomDateTimePicker = ({
  value,
  onChange,
  placeholder,
  disabled = false,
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

  const defaultPlaceholder = language === 'kn' ? 'ದಿನಾಂಕ & ಸಮಯ ಆಯ್ಕೆಮಾಡಿ...' : 'Select Date & Time...';
  const effectivePlaceholder = placeholder || defaultPlaceholder;

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('date'); // 'date' or 'time'
  const containerRef = useRef(null);

  const initial = parseDateTime(value);
  const [year, setYear] = useState(initial.year);
  const [month, setMonth] = useState(initial.month);
  const [day, setDay] = useState(initial.day);
  const [hour, setHour] = useState(initial.hour);
  const [minute, setMinute] = useState(initial.minute);
  const [ampm, setAmpm] = useState(initial.ampm);
  const dateFormat = initial.dateFormat;

  // Calendar browsing month/year
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);

  // Sync state if external value changes
  useEffect(() => {
    if (value) {
      const p = parseDateTime(value);
      setYear(p.year);
      setMonth(p.month);
      setDay(p.day);
      setHour(p.hour);
      setMinute(p.minute);
      setAmpm(p.ampm);
      setViewYear(p.year);
      setViewMonth(p.month);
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

  const emitUpdate = (newY, newM, newD, newH, newMin, newAmpm) => {
    const formatted = formatCombinedDateTime(newY, newM, newD, newH, newMin, newAmpm, dateFormat);
    onChange(formatted);
  };

  const handleDaySelect = (selectedDay, selectedMonth, selectedYear) => {
    setDay(selectedDay);
    setMonth(selectedMonth);
    setYear(selectedYear);
    emitUpdate(selectedYear, selectedMonth, selectedDay, hour, minute, ampm);
    setActiveTab('time'); // Auto-advance to time tab
  };

  const handleTimeChange = (newH, newMin, newAmpm) => {
    setHour(newH);
    setMinute(newMin);
    setAmpm(newAmpm);
    emitUpdate(year, month, day, newH, newMin, newAmpm);
  };

  const handleSetCurrent = () => {
    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth();
    const curD = now.getDate();
    let h24 = now.getHours();
    let min = now.getMinutes();
    let suf = h24 >= 12 ? 'PM' : 'AM';
    let h12 = h24 % 12;
    if (h12 === 0) h12 = 12;

    setYear(curY);
    setMonth(curM);
    setDay(curD);
    setHour(h12);
    setMinute(min);
    setAmpm(suf);
    setViewYear(curY);
    setViewMonth(curM);
    emitUpdate(curY, curM, curD, h12, min, suf);
  };

  // Calendar Day Grid Computation
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay();
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

  const calendarDays = [];
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    calendarDays.push({
      day: daysInPrevMonth - i,
      month: viewMonth === 0 ? 11 : viewMonth - 1,
      year: viewMonth === 0 ? viewYear - 1 : viewYear,
      isCurrentMonth: false
    });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarDays.push({
      day: d,
      month: viewMonth,
      year: viewYear,
      isCurrentMonth: true
    });
  }
  const remainingCells = 42 - calendarDays.length;
  for (let d = 1; d <= remainingCells; d++) {
    calendarDays.push({
      day: d,
      month: viewMonth === 11 ? 0 : viewMonth + 1,
      year: viewMonth === 11 ? viewYear + 1 : viewYear,
      isCurrentMonth: false
    });
  }

  const today = new Date();
  const curDayNum = today.getDate();
  const curMonthNum = today.getMonth();
  const curYearNum = today.getFullYear();

  const monthNames = language === 'kn' ? MONTH_NAMES_KN : MONTH_NAMES_EN;
  const weekDayNames = language === 'kn' ? WEEK_DAYS_KN : WEEK_DAYS_EN;

  const hourOptions = Array.from({ length: 12 }, (_, i) => i + 1);
  const minuteOptions = Array.from({ length: 60 }, (_, i) => i);

  const pad = (n) => String(n).padStart(2, '0');
  const activeDateBadge = `${pad(day)}-${pad(month + 1)}-${year}`;
  const activeTimeBadge = `${pad(hour)}:${pad(minute)} ${ampm}`;

  return (
    <div
      ref={containerRef}
      className={`custom-datetime-picker-container ${className}`}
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

      {/* Button trigger: Zero keyboard input possible */}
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
          <CalendarIcon
            size={15}
            style={{
              flexShrink: 0,
              color: isOpen ? 'var(--color-navy)' : 'var(--color-text-secondary)'
            }}
          />
          <Clock
            size={14}
            style={{
              flexShrink: 0,
              color: isOpen ? 'var(--color-saffron)' : 'var(--color-text-secondary)'
            }}
          />
        </div>
      </button>

      {/* Popover */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            ...(dropUp ? { bottom: '105%', top: 'auto', marginBottom: '4px' } : { top: '105%', marginTop: '4px' }),
            left: 0,
            width: '320px',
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
          {/* Active Selection Badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '6px',
              padding: '6px 10px',
              marginBottom: '10px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12.5px', fontWeight: '700', color: 'var(--color-navy)' }}>
              <CalendarIcon size={14} style={{ color: 'var(--color-navy)' }} />
              <span>{activeDateBadge}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12.5px', fontWeight: '700', color: 'var(--color-saffron)' }}>
              <Clock size={14} style={{ color: 'var(--color-saffron)' }} />
              <span>{activeTimeBadge}</span>
            </div>
          </div>

          {/* Dual Tabs: Date & Time */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '4px',
              background: '#f1f5f9',
              padding: '3px',
              borderRadius: '6px',
              marginBottom: '10px'
            }}
          >
            <button
              type="button"
              onClick={() => setActiveTab('date')}
              style={{
                padding: '6px',
                fontSize: '12px',
                fontWeight: activeTab === 'date' ? '700' : '600',
                border: 'none',
                borderRadius: '5px',
                background: activeTab === 'date' ? 'var(--color-navy)' : 'transparent',
                color: activeTab === 'date' ? '#ffffff' : 'var(--color-text-secondary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                transition: 'all 0.15s ease'
              }}
            >
              <CalendarIcon size={13} />
              <span>{language === 'kn' ? 'ದಿನಾಂಕ' : 'Date'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('time')}
              style={{
                padding: '6px',
                fontSize: '12px',
                fontWeight: activeTab === 'time' ? '700' : '600',
                border: 'none',
                borderRadius: '5px',
                background: activeTab === 'time' ? 'var(--color-navy)' : 'transparent',
                color: activeTab === 'time' ? '#ffffff' : 'var(--color-text-secondary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                transition: 'all 0.15s ease'
              }}
            >
              <Clock size={13} />
              <span>{language === 'kn' ? 'ಸಮಯ' : 'Time'}</span>
            </button>
          </div>

          {/* Tab 1: Date View */}
          {activeTab === 'date' && (
            <div>
              {/* Month/Year Bar */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '8px'
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (viewMonth === 0) {
                      setViewMonth(11);
                      setViewYear((y) => y - 1);
                    } else {
                      setViewMonth((m) => m - 1);
                    }
                  }}
                  style={{
                    border: '1px solid #e2e8f0',
                    borderRadius: '5px',
                    background: '#f8fafc',
                    cursor: 'pointer',
                    padding: '3px 5px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <ChevronLeft size={15} />
                </button>

                <div style={{ display: 'flex', gap: '4px' }}>
                  <select
                    value={viewMonth}
                    onChange={(e) => setViewMonth(parseInt(e.target.value, 10))}
                    style={{
                      fontSize: '12px',
                      fontWeight: '700',
                      color: 'var(--color-navy)',
                      background: '#f8fafc',
                      border: '1px solid #cbd5e1',
                      borderRadius: '5px',
                      padding: '3px 5px'
                    }}
                  >
                    {monthNames.map((name, idx) => (
                      <option key={idx} value={idx}>
                        {name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={viewYear}
                    onChange={(e) => setViewYear(parseInt(e.target.value, 10))}
                    style={{
                      fontSize: '12px',
                      fontWeight: '700',
                      color: 'var(--color-navy)',
                      background: '#f8fafc',
                      border: '1px solid #cbd5e1',
                      borderRadius: '5px',
                      padding: '3px 5px'
                    }}
                  >
                    {Array.from({ length: 30 }, (_, i) => 2035 - i).map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (viewMonth === 11) {
                      setViewMonth(0);
                      setViewYear((y) => y + 1);
                    } else {
                      setViewMonth((m) => m + 1);
                    }
                  }}
                  style={{
                    border: '1px solid #e2e8f0',
                    borderRadius: '5px',
                    background: '#f8fafc',
                    cursor: 'pointer',
                    padding: '3px 5px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <ChevronRight size={15} />
                </button>
              </div>

              {/* Weekday headers */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, 1fr)',
                  textAlign: 'center',
                  marginBottom: '4px'
                }}
              >
                {weekDayNames.map((d, i) => (
                  <div
                    key={i}
                    style={{
                      fontSize: '10.5px',
                      fontWeight: '700',
                      color: i === 0 ? '#ef4444' : 'var(--color-text-secondary)'
                    }}
                  >
                    {d}
                  </div>
                ))}
              </div>

              {/* 42-day grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, 1fr)',
                  gap: '2px'
                }}
              >
                {calendarDays.map((item, idx) => {
                  const isSelected =
                    day === item.day && month === item.month && year === item.year;
                  const isToday =
                    item.day === curDayNum &&
                    item.month === curMonthNum &&
                    item.year === curYearNum;

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleDaySelect(item.day, item.month, item.year)}
                      style={{
                        height: '32px',
                        width: '100%',
                        border: isSelected
                          ? '1.5px solid var(--color-saffron)'
                          : isToday
                          ? '1.5px solid var(--color-navy)'
                          : 'none',
                        borderRadius: '5px',
                        background: isSelected
                          ? 'var(--color-navy)'
                          : isToday
                          ? 'rgba(11, 25, 44, 0.05)'
                          : 'transparent',
                        color: isSelected
                          ? '#ffffff'
                          : !item.isCurrentMonth
                          ? '#cbd5e1'
                          : 'var(--color-navy)',
                        fontSize: '12px',
                        fontWeight: isSelected || isToday ? '700' : '500',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 0
                      }}
                    >
                      {item.day}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tab 2: Time View */}
          {activeTab === 'time' && (
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 0',
                  borderBottom: '1px solid #f1f5f9'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <select
                    value={hour}
                    onChange={(e) => handleTimeChange(parseInt(e.target.value, 10), minute, ampm)}
                    style={{
                      width: '60px',
                      padding: '5px',
                      fontSize: '13px',
                      fontWeight: '700',
                      color: 'var(--color-navy)',
                      background: '#f8fafc',
                      border: '1px solid #cbd5e1',
                      borderRadius: '6px'
                    }}
                  >
                    {hourOptions.map((h) => (
                      <option key={h} value={h}>
                        {pad(h)}
                      </option>
                    ))}
                  </select>

                  <span style={{ fontWeight: '700', fontSize: '15px', color: 'var(--color-navy)' }}>:</span>

                  <select
                    value={minute}
                    onChange={(e) => handleTimeChange(hour, parseInt(e.target.value, 10), ampm)}
                    style={{
                      width: '60px',
                      padding: '5px',
                      fontSize: '13px',
                      fontWeight: '700',
                      color: 'var(--color-navy)',
                      background: '#f8fafc',
                      border: '1px solid #cbd5e1',
                      borderRadius: '6px'
                    }}
                  >
                    {minuteOptions.map((m) => (
                      <option key={m} value={m}>
                        {pad(m)}
                      </option>
                    ))}
                  </select>
                </div>

                {/* AM/PM toggle */}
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
                    onClick={() => handleTimeChange(hour, minute, 'AM')}
                    style={{
                      padding: '4px 8px',
                      fontSize: '11px',
                      fontWeight: '700',
                      border: 'none',
                      backgroundColor: ampm === 'AM' ? 'var(--color-navy)' : 'transparent',
                      color: ampm === 'AM' ? '#ffffff' : 'var(--color-text-secondary)',
                      cursor: 'pointer',
                      borderRadius: '4px'
                    }}
                  >
                    AM
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTimeChange(hour, minute, 'PM')}
                    style={{
                      padding: '4px 8px',
                      fontSize: '11px',
                      fontWeight: '700',
                      border: 'none',
                      backgroundColor: ampm === 'PM' ? 'var(--color-navy)' : 'transparent',
                      color: ampm === 'PM' ? '#ffffff' : 'var(--color-text-secondary)',
                      cursor: 'pointer',
                      borderRadius: '4px'
                    }}
                  >
                    PM
                  </button>
                </div>
              </div>

              {/* Quick time preset chips */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '4px',
                  padding: '8px 0'
                }}
              >
                {[
                  { h: 9, m: 0, s: 'AM' },
                  { h: 9, m: 30, s: 'AM' },
                  { h: 10, m: 0, s: 'AM' },
                  { h: 10, m: 30, s: 'AM' },
                  { h: 11, m: 30, s: 'AM' },
                  { h: 12, m: 30, s: 'PM' },
                  { h: 2, m: 30, s: 'PM' },
                  { h: 5, m: 0, s: 'PM' }
                ].map((p, idx) => {
                  const isMatch = hour === p.h && minute === p.m && ampm === p.s;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleTimeChange(p.h, p.m, p.s)}
                      style={{
                        fontSize: '11px',
                        fontWeight: isMatch ? '700' : '500',
                        color: isMatch ? '#ffffff' : 'var(--color-navy)',
                        background: isMatch ? 'var(--color-navy)' : '#f8fafc',
                        border: '1px solid #cbd5e1',
                        borderRadius: '4px',
                        padding: '3px 7px',
                        cursor: 'pointer'
                      }}
                    >
                      {`${pad(p.h)}:${pad(p.m)} ${p.s}`}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer Actions */}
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
              onClick={handleSetCurrent}
              style={{
                fontSize: '11.5px',
                fontWeight: '700',
                color: 'var(--color-saffron)',
                background: 'rgba(212, 134, 11, 0.08)',
                border: '1px solid rgba(212, 134, 11, 0.3)',
                borderRadius: '5px',
                padding: '4px 8px',
                cursor: 'pointer'
              }}
            >
              {language === 'kn' ? 'ಈಗಿನ ಸಮಯ (Current)' : 'Current Time'}
            </button>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              style={{
                fontSize: '12px',
                fontWeight: '700',
                color: '#ffffff',
                background: 'var(--color-navy)',
                border: 'none',
                borderRadius: '5px',
                padding: '4px 12px',
                cursor: 'pointer'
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

export default CustomDateTimePicker;
