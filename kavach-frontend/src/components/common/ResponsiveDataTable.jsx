import React from 'react';

/**
 * ResponsiveDataTable — Dual-Mode Government Data Table & Mobile Cards Component
 * 
 * Desktop (>= 769px): Full-width structured data table with sticky-ready clean headers.
 * Mobile  (<= 768px): Structured vertical record cards showing EVERY column and value,
 *                     strictly eliminating horizontal scrolling.
 */
export const ResponsiveDataTable = ({
  headers = [],
  rows = [],
  emptyText = 'No data available',
  title = null,
  primaryColIndex = 1
}) => {
  if (!rows || rows.length === 0) {
    return (
      <div style={{
        padding: '1.25rem',
        textAlign: 'center',
        background: '#f8fafc',
        borderRadius: '8px',
        border: '1px dashed #cbd5e1'
      }}>
        <p style={{ fontSize: '13px', color: '#64748b', fontStyle: 'italic', margin: 0 }}>
          {emptyText}
        </p>
      </div>
    );
  }

  return (
    <div className="ksp-responsive-table-wrapper">
      {/* ── 1. Desktop Standard Government Table View (>= 769px) ── */}
      <div className="ksp-table-desktop-view" style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
          <thead>
            <tr>
              {headers.map((h, i) => (
                <th
                  key={i}
                  style={{
                    padding: '8px 12px',
                    background: '#f1f5f9',
                    border: '1px solid #d1d5db',
                    fontWeight: '700',
                    fontSize: '10.5px',
                    color: 'var(--color-navy, #0D2137)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    textAlign: 'left',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={ri}>
                {row.map((cell, ci) => (
                  <td
                    key={ci}
                    style={{
                      padding: '8px 12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12.5px',
                      color: '#1e293b',
                      background: ri % 2 === 0 ? '#ffffff' : '#f8fafc',
                      verticalAlign: 'top',
                      lineHeight: '1.45'
                    }}
                  >
                    {cell || '-'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── 2. Mobile Information-Dense Stacked Cards View (<= 768px) ── */}
      <div className="ksp-table-mobile-cards">
        {rows.map((row, ri) => {
          // Identify sequence badge (usually col 0: Sl.No)
          const seqValue = row[0] || String(ri + 1);
          // Identify primary title (usually col 1: Name)
          const primaryTitle = row[primaryColIndex] || (row.length > 1 ? row[1] : null);

          return (
            <div key={ri} className="ksp-data-card">
              {/* Card Header: Seq + Primary Name/Title */}
              <div className="ksp-data-card-header">
                <span className="ksp-data-card-seq">
                  #{seqValue}
                </span>
                {primaryTitle && (
                  <span className="ksp-data-card-title">
                    {primaryTitle}
                  </span>
                )}
              </div>

              {/* Card Body: Every required field label and value */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {headers.map((headerText, ci) => {
                  // If col 0 is just Sl.No and already in seq badge, or primaryColIndex is in header,
                  // we still display if it provides vital details, but skip redundant Sl.No
                  if (ci === 0 && (headerText.toLowerCase().includes('sl') || headerText.toLowerCase().includes('#'))) {
                    return null;
                  }

                  const cellValue = row[ci];
                  return (
                    <div key={ci} className="ksp-data-card-row">
                      <span className="ksp-card-label">
                        {headerText}
                      </span>
                      <span className="ksp-card-val">
                        {cellValue || '—'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ResponsiveDataTable;
