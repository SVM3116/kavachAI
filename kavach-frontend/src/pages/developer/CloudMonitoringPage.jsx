import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  Activity,
  Server,
  Database,
  Cpu,
  HardDrive,
  Radio,
  FileCheck2,
  Mail,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Play,
  Pause,
  Terminal,
  Search,
  Copy,
  Trash2,
  Send,
  Zap,
  Clock,
  Layers,
  Users,
  FileText,
  ClipboardList,
  Volume2
} from 'lucide-react';

export const CloudMonitoringPage = () => {
  const { user } = useAuth();
  const { language } = useLanguage();

  // Role validation
  const isDeveloper = (user?.role || '').toLowerCase() === 'developer';

  // Core telemetry state
  const [healthData, setHealthData] = useState(null);
  const [metricsData, setMetricsData] = useState(null);
  const [workloadData, setWorkloadData] = useState(null);
  const [logsData, setLogsData] = useState([]);
  const [logStats, setLogStats] = useState({ total_buffered: 0, error_count: 0, warning_count: 0 });
  
  // Loading & Action states
  const [initialLoading, setInitialLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);

  // Log terminal state
  const [logLevel, setLogLevel] = useState('ALL');
  const [logSearch, setLogSearch] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const [copiedLogs, setCopiedLogs] = useState(false);
  const logTerminalRef = useRef(null);

  // Diagnostics modal state
  const [isDiagRunning, setIsDiagRunning] = useState(false);
  const [diagResults, setDiagResults] = useState(null);
  const [showDiagModal, setShowDiagModal] = useState(false);

  // Test email state
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  // Helper: Axios authenticated headers
  const getAuthHeaders = () => {
    const token = localStorage.getItem('kavach_token');
    return {
      headers: {
        Authorization: `Bearer ${token}`
      }
    };
  };

  // Primary Fetcher: Queries all telemetry on-demand
  const fetchAllTelemetry = async (silent = false) => {
    if (!isDeveloper) return;
    try {
      if (!silent) setIsRefreshing(true);
      const headers = getAuthHeaders();

      const [healthRes, metricsRes, workloadRes, logsRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/v1/monitoring/health`, headers).catch(err => ({ error: err })),
        axios.get(`${API_BASE_URL}/api/v1/monitoring/metrics`, headers).catch(err => ({ error: err })),
        axios.get(`${API_BASE_URL}/api/v1/monitoring/workload`, headers).catch(err => ({ error: err })),
        axios.get(`${API_BASE_URL}/api/v1/monitoring/logs?level=${logLevel}&search=${encodeURIComponent(logSearch)}&limit=120&order=asc`, headers).catch(err => ({ error: err }))
      ]);

      if (healthRes.data) setHealthData(healthRes.data);
      if (metricsRes.data) setMetricsData(metricsRes.data);
      if (workloadRes.data?.workload) setWorkloadData(workloadRes.data.workload);
      if (logsRes.data?.logs) {
        setLogsData(logsRes.data.logs);
        if (logsRes.data.stats) setLogStats(logsRes.data.stats);
      }

      setLastUpdated(new Date());
    } catch (err) {
      console.error("Telemetry fetch error:", err);
    } finally {
      setInitialLoading(false);
      if (!silent) setIsRefreshing(false);
    }
  };

  // On-Demand Lifecycle (Cost-saving: Only polls when developer is actively on this tab)
  useEffect(() => {
    if (!isDeveloper) return;
    fetchAllTelemetry(false);

    let intervalId = null;
    if (autoRefresh) {
      intervalId = setInterval(() => {
        // Strict GCP Cost Protection: Do NOT poll if tab is hidden/minimized/backgrounded
        if (!document.hidden) {
          fetchAllTelemetry(true);
        }
      }, 10000); // 10 seconds interval
    }

    // Auto-resume and refresh the moment developer switches back to this tab
    const handleVisibilityChange = () => {
      if (!document.hidden && autoRefresh) {
        fetchAllTelemetry(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (intervalId) clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isDeveloper, autoRefresh, logLevel, logSearch]);

  // Auto-scroll log terminal when new logs arrive
  useEffect(() => {
    if (autoScroll && logTerminalRef.current) {
      logTerminalRef.current.scrollTop = logTerminalRef.current.scrollHeight;
    }
  }, [logsData, autoScroll]);

  // Action: Run System Diagnostics
  const handleRunDiagnostics = async () => {
    try {
      setIsDiagRunning(true);
      setShowDiagModal(true);
      const res = await axios.post(`${API_BASE_URL}/api/v1/monitoring/diagnostics`, {}, getAuthHeaders());
      setDiagResults(res.data);
    } catch (err) {
      setDiagResults({
        status: 'FAILED',
        error: err.response?.data?.detail || err.message,
        diagnostics: []
      });
    } finally {
      setIsDiagRunning(false);
    }
  };

  // Action: Send Test Alert Email
  const handleSendTestEmail = async () => {
    try {
      setIsSendingEmail(true);
      const res = await axios.post(`${API_BASE_URL}/api/v1/monitoring/test-email`, {}, getAuthHeaders());
      setStatusMessage({
        type: 'success',
        text: res.data.message || 'Test alert email transmitted successfully to svmmdrpu@gmail.com!'
      });
      setTimeout(() => setStatusMessage(null), 6000);
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err.response?.data?.detail || 'Failed to send test alert email.'
      });
      setTimeout(() => setStatusMessage(null), 6000);
    } finally {
      setIsSendingEmail(false);
    }
  };

  // Action: Clear Logs
  const handleClearLogs = async () => {
    try {
      await axios.delete(`${API_BASE_URL}/api/v1/monitoring/logs`, getAuthHeaders());
      setLogsData([]);
      setLogStats(prev => ({ ...prev, total_buffered: 0 }));
    } catch (err) {
      console.error("Failed to clear logs:", err);
    }
  };

  // Action: Copy Logs
  const handleCopyLogs = () => {
    if (!logsData || logsData.length === 0) return;
    const text = logsData
      .map(l => `[${l.timestamp}] [${l.level}] [${l.logger}]: ${l.message}`)
      .join('\n');
    navigator.clipboard.writeText(text);
    setCopiedLogs(true);
    setTimeout(() => setCopiedLogs(false), 2000);
  };

  // Format Helper: Memory / Latency
  const mem = metricsData?.resources?.memory || { used_mb: 0, total_mb: 0, percent: 0 };
  const cpu = metricsData?.resources?.cpu_percent || 0;
  const traffic = metricsData?.http_traffic || { total_requests: 0, status_2xx: 0, status_4xx: 0, status_5xx: 0, avg_latency_ms: 0, error_rate_percent: 0 };
  const instance = metricsData?.instance || { instance_id: 'container-01', container_count: 1, environment: 'development' };

  if (!isDeveloper) {
    return (
      <div style={{ padding: '3rem 1.5rem', textAlign: 'center', color: '#94a3b8' }}>
        <div style={{ maxWidth: '440px', margin: '0 auto', background: '#0f172a', border: '1px solid #dc2626', borderRadius: '12px', padding: '2rem' }}>
          <ShieldAlert size={48} color="#ef4444" style={{ margin: '0 auto 1rem' }} />
          <h2 style={{ color: '#ffffff', fontSize: '1.25rem', marginBottom: '0.5rem' }}>Developer Authorization Required</h2>
          <p style={{ fontSize: '0.875rem', lineHeight: '1.5' }}>
            Access to Cloud Health & System Monitoring is strictly restricted to authorized Lead AI Developers. Regular station officers are prohibited from viewing cloud infrastructure telemetry.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '1.5rem', maxWidth: '1440px', margin: '0 auto', color: '#f1f5f9' }}>
      
      {/* ── Status Toast / Alert Banner ── */}
      {statusMessage && (
        <div style={{
          position: 'fixed',
          top: '80px',
          right: '24px',
          zIndex: 9999,
          backgroundColor: statusMessage.type === 'success' ? '#064e3b' : '#7f1d1d',
          border: `1px solid ${statusMessage.type === 'success' ? '#10b981' : '#ef4444'}`,
          borderRadius: '8px',
          padding: '12px 20px',
          boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          color: '#ffffff',
          fontSize: '0.875rem'
        }}>
          {statusMessage.type === 'success' ? <CheckCircle2 size={18} color="#10b981" /> : <AlertTriangle size={18} color="#ef4444" />}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* ── Control Header ── */}
      <div style={{
        background: 'linear-gradient(135deg, #0b192c 0%, #112240 100%)',
        border: '1px solid #1e3a5f',
        borderRadius: '12px',
        padding: '1.25rem 1.5rem',
        marginBottom: '1.5rem',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '1rem'
      }}>
        <div style={{ flex: '1 1 300px', minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
            <Activity size={24} color="#38bdf8" style={{ flexShrink: 0, marginTop: '3px' }} />
            <h1 style={{ fontSize: '1.35rem', fontWeight: 700, margin: 0, color: '#ffffff', flex: '1 1 200px', minWidth: 0, wordBreak: 'break-word' }}>
              Cloud Health & Infrastructure Monitoring
            </h1>
            <span style={{
              background: 'rgba(56, 189, 248, 0.15)',
              color: '#38bdf8',
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '3px 8px',
              borderRadius: '999px',
              border: '1px solid rgba(56, 189, 248, 0.3)',
              flexShrink: 0,
              whiteSpace: 'nowrap'
            }}>
              DEVELOPER ONLY
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.8rem', color: '#94a3b8', flexWrap: 'wrap' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0, whiteSpace: 'nowrap' }}>
              <span style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: healthData?.status === 'HEALTHY' ? '#10b981' : (healthData?.status === 'DEGRADED' ? '#f59e0b' : '#ef4444'),
                display: 'inline-block',
                flexShrink: 0
              }} />
              Status: <strong style={{ color: '#ffffff' }}>{healthData?.status || 'PROBING...'}</strong>
            </span>
            <span style={{ color: '#475569' }}>•</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0, whiteSpace: 'nowrap' }}>
              <Zap size={13} color="#f59e0b" style={{ flexShrink: 0 }} />
              On-Demand Telemetry: <strong style={{ color: '#cbd5e1' }}>Zero Idle Cloud Cost</strong>
            </span>
            {lastUpdated && (
              <>
                <span style={{ color: '#475569' }}>•</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0, whiteSpace: 'nowrap' }}>
                  <Clock size={13} style={{ flexShrink: 0 }} />
                  Updated: {lastUpdated.toLocaleTimeString()}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          {/* Auto Refresh Toggle */}
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            style={{
              background: autoRefresh ? '#1e293b' : '#334155',
              border: '1px solid #475569',
              color: autoRefresh ? '#38bdf8' : '#cbd5e1',
              padding: '6px 12px',
              borderRadius: '6px',
              fontSize: '0.78rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
            title="Auto-refresh every 10s (stops automatically when leaving page)"
          >
            {autoRefresh ? <Pause size={14} /> : <Play size={14} />}
            {autoRefresh ? 'Live Polling (10s)' : 'Polling Paused'}
          </button>

          {/* Manual Refresh */}
          <button
            onClick={() => fetchAllTelemetry(false)}
            disabled={isRefreshing}
            style={{
              background: '#1e293b',
              border: '1px solid #475569',
              color: '#f1f5f9',
              padding: '6px 12px',
              borderRadius: '6px',
              fontSize: '0.78rem',
              fontWeight: 600,
              cursor: isRefreshing ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <RefreshCw size={14} className={isRefreshing ? 'spin-animation' : ''} />
            Refresh
          </button>

          {/* Diagnostics Button */}
          <button
            onClick={handleRunDiagnostics}
            disabled={isDiagRunning}
            style={{
              background: '#2563eb',
              border: 'none',
              color: '#ffffff',
              padding: '6px 14px',
              borderRadius: '6px',
              fontSize: '0.78rem',
              fontWeight: 600,
              cursor: isDiagRunning ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 2px 4px rgba(37,99,235,0.3)'
            }}
          >
            <CheckCircle2 size={14} />
            Run Diagnostics
          </button>

          {/* Test Alert Button */}
          <button
            onClick={handleSendTestEmail}
            disabled={isSendingEmail}
            style={{
              background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
              border: 'none',
              color: '#ffffff',
              padding: '6px 14px',
              borderRadius: '6px',
              fontSize: '0.78rem',
              fontWeight: 600,
              cursor: isSendingEmail ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 2px 4px rgba(124,58,237,0.3)'
            }}
            title="Sends test alert to svmmdrpu@gmail.com"
          >
            <Mail size={14} />
            {isSendingEmail ? 'Sending...' : 'Send Test Alert'}
          </button>
        </div>
      </div>

      {/* ── Section 1: Subsystem Health Matrix ── */}
      <div style={{ marginBottom: '1.75rem' }}>
        <h2 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Layers size={16} color="#38bdf8" /> Subsystem Health Matrix
        </h2>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '1rem'
        }}>
          
          {/* Card 1: FastAPI */}
          <SubsystemCard
            icon={<Server size={20} color="#38bdf8" />}
            title="FastAPI Backend API"
            status={healthData?.subsystems?.api_backend?.status || 'OPERATIONAL'}
            latency={healthData?.subsystems?.api_backend?.latency_ms}
            details={[
              { label: 'Version', value: `v${healthData?.subsystems?.api_backend?.version || '2.2.0'}` },
              { label: 'Environment', value: healthData?.subsystems?.api_backend?.environment?.toUpperCase() || 'DEVELOPMENT' },
              { label: 'Process PID', value: healthData?.subsystems?.api_backend?.pid || '-' }
            ]}
          />

          {/* Card 2: Cloud SQL PostgreSQL */}
          <SubsystemCard
            icon={<Database size={20} color="#60a5fa" />}
            title="Cloud SQL PostgreSQL"
            status={healthData?.subsystems?.database?.status || 'OPERATIONAL'}
            latency={healthData?.subsystems?.database?.latency_ms}
            details={[
              { label: 'Engine', value: 'PostgreSQL 15 (AsyncPG)' },
              { label: 'Connection', value: healthData?.subsystems?.database?.connection || 'CONNECTED' },
              { label: 'Health Ping', value: healthData?.subsystems?.database?.latency_ms ? `${healthData.subsystems.database.latency_ms} ms` : 'Active' }
            ]}
          />

          {/* Card 3: Vertex AI Gemini */}
          <SubsystemCard
            icon={<Cpu size={20} color="#a78bfa" />}
            title="Vertex AI Gemini 3.5 Flash"
            status={healthData?.subsystems?.ai_engine?.status || 'OPERATIONAL'}
            latency={healthData?.subsystems?.ai_engine?.latency_ms}
            details={[
              { label: 'Model', value: healthData?.subsystems?.ai_engine?.model || 'gemini-3.5-flash' },
              { label: 'Auth Mode', value: healthData?.subsystems?.ai_engine?.auth_mode || 'ADC / Key' },
              { label: 'Target', value: healthData?.subsystems?.ai_engine?.project_id || 'Active' }
            ]}
          />

          {/* Card 4: Audio & FFmpeg */}
          <SubsystemCard
            icon={<Volume2 size={20} color="#34d399" />}
            title="Audio & FFmpeg Engine"
            status={healthData?.subsystems?.audio_engine?.status || 'OPERATIONAL'}
            details={[
              { label: 'Binary', value: healthData?.subsystems?.audio_engine?.ffmpeg_detected ? 'FFmpeg Ready' : 'Missing PATH' },
              { label: 'Denoiser', value: 'DeepFilterNet Wavelet' },
              { label: 'Version', value: healthData?.subsystems?.audio_engine?.version_info || 'Available' }
            ]}
          />

          {/* Card 5: Storage & Volumes */}
          <SubsystemCard
            icon={<HardDrive size={20} color="#fbbf24" />}
            title="Media & Document Storage"
            status={healthData?.subsystems?.storage_system?.status || 'OPERATIONAL'}
            details={[
              { label: 'Storage Mode', value: healthData?.subsystems?.storage_system?.mode || 'Local Volumes' },
              { label: 'Free Disk Space', value: healthData?.subsystems?.storage_system?.disk_free_gb ? `${healthData.subsystems.storage_system.disk_free_gb} GB` : 'Available' },
              { label: 'Disk Used', value: healthData?.subsystems?.storage_system?.disk_used_percent ? `${healthData.subsystems.storage_system.disk_used_percent}%` : '< 20%' }
            ]}
          />

          {/* Card 6: PDF Service & Alerts */}
          <SubsystemCard
            icon={<FileCheck2 size={20} color="#f472b6" />}
            title="PDF Microservice & Alerts"
            status={healthData?.subsystems?.pdf_microservice?.status || 'OPERATIONAL'}
            details={[
              { label: 'PDF Port', value: `Port ${healthData?.subsystems?.pdf_microservice?.port || 3001}` },
              { label: 'Alert Relay', value: healthData?.subsystems?.alert_engine?.smtp_server ? `${healthData.subsystems.alert_engine.smtp_server} (SSL)` : 'smtp.gmail.com:465 (SSL)' },
              { label: 'Alert Target', value: 'svmmdrpu@gmail.com' }
            ]}
          />

        </div>
      </div>

      {/* ── Section 2: Live Resource & Instance Vitals ── */}
      <div style={{ marginBottom: '1.75rem' }}>
        <h2 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Activity size={16} color="#38bdf8" /> Live Resource & Instance Vitals
        </h2>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '1rem'
        }}>
          {/* Cloud Run / Container Instance */}
          <div style={{
            background: '#0f172a',
            border: '1px solid #1e293b',
            borderRadius: '10px',
            padding: '1.25rem',
            position: 'relative',
            overflow: 'hidden'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
              <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>INSTANCE IDENTIFIER</span>
              <Radio size={16} color="#10b981" />
            </div>
            <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#ffffff', marginBottom: '0.25rem' }}>
              {instance.container_count} Active Node
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'monospace', wordBreak: 'break-all' }}>
              Host: {instance.instance_id}
            </div>
          </div>

          {/* CPU Utilization */}
          <div style={{
            background: '#0f172a',
            border: '1px solid #1e293b',
            borderRadius: '10px',
            padding: '1.25rem'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>CPU UTILIZATION</span>
              <Cpu size={16} color={cpu > 75 ? '#ef4444' : '#38bdf8'} />
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 700, color: cpu > 75 ? '#ef4444' : '#ffffff', marginBottom: '0.5rem' }}>
              {cpu}%
            </div>
            <div style={{ width: '100%', height: '6px', background: '#1e293b', borderRadius: '3px', overflow: 'hidden' }}>
              <div style={{
                width: `${Math.min(cpu, 100)}%`,
                height: '100%',
                background: cpu > 80 ? '#ef4444' : (cpu > 60 ? '#f59e0b' : '#38bdf8'),
                transition: 'width 0.4s ease'
              }} />
            </div>
          </div>

          {/* RAM Utilization */}
          <div style={{
            background: '#0f172a',
            border: '1px solid #1e293b',
            borderRadius: '10px',
            padding: '1.25rem'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>RAM USAGE</span>
              <HardDrive size={16} color={mem.percent > 80 ? '#ef4444' : '#38bdf8'} />
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 700, color: mem.percent > 80 ? '#ef4444' : '#ffffff', marginBottom: '0.25rem' }}>
              {mem.percent}%
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '0.5rem' }}>
              {mem.used_mb} MB used / {mem.total_mb} MB total
            </div>
            <div style={{ width: '100%', height: '6px', background: '#1e293b', borderRadius: '3px', overflow: 'hidden' }}>
              <div style={{
                width: `${Math.min(mem.percent, 100)}%`,
                height: '100%',
                background: mem.percent > 85 ? '#ef4444' : (mem.percent > 70 ? '#f59e0b' : '#10b981'),
                transition: 'width 0.4s ease'
              }} />
            </div>
          </div>

          {/* API Latency & Error Rate */}
          <div style={{
            background: '#0f172a',
            border: '1px solid #1e293b',
            borderRadius: '10px',
            padding: '1.25rem'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>API LATENCY & 500s</span>
              <Activity size={16} color="#38bdf8" />
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '0.25rem' }}>
              <span style={{ fontSize: '1.75rem', fontWeight: 700, color: '#ffffff' }}>
                {traffic.avg_latency_ms} <span style={{ fontSize: '0.85rem', fontWeight: 500, color: '#94a3b8' }}>ms</span>
              </span>
            </div>
            <div style={{ fontSize: '0.75rem', color: traffic.status_5xx > 0 ? '#ef4444' : '#10b981' }}>
              {traffic.status_2xx} OK • {traffic.status_4xx} 4xx • {traffic.status_5xx} 500 Errors ({traffic.error_rate_percent}%)
            </div>
          </div>
        </div>
      </div>

      {/* ── Section 3: Police Workstation Workload Metrics ── */}
      <div style={{ marginBottom: '1.75rem' }}>
        <h2 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Users size={16} color="#38bdf8" /> Police Workstation Operations
        </h2>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '1rem'
        }}>
          <WorkloadStatCard
            label="Police Stations"
            value={workloadData?.stations_count ?? '-'}
            sub="Active Station Units"
            icon={<Server size={18} color="#38bdf8" />}
          />
          <WorkloadStatCard
            label="Verified Officers"
            value={workloadData?.officers_count ?? '-'}
            sub="Active System Logins"
            icon={<Users size={18} color="#60a5fa" />}
          />
          <WorkloadStatCard
            label="FIR Complaints"
            value={workloadData?.complaints_today ?? 0}
            sub={`${workloadData?.complaints_total ?? 0} all-time records`}
            icon={<FileText size={18} color="#34d399" />}
            highlight="Today"
          />
          <WorkloadStatCard
            label="Panchanama Dossiers"
            value={workloadData?.panchanamas_today ?? 0}
            sub={`${workloadData?.panchanamas_total ?? 0} all-time dossiers`}
            icon={<ClipboardList size={18} color="#f59e0b" />}
            highlight="Today"
          />
          <WorkloadStatCard
            label="Audio Task Queue"
            value={workloadData?.audio_queue?.processing ?? 0}
            sub={`${workloadData?.audio_queue?.completed ?? 0} processed • ${workloadData?.audio_queue?.failed ?? 0} failed`}
            icon={<Volume2 size={18} color="#a78bfa" />}
            highlight="Active"
          />
        </div>
      </div>

      {/* ── Section 4: In-App Live Log Streamer (Terminal) ── */}
      <div style={{ marginBottom: '2rem' }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '0.75rem'
        }}>
          <h2 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', margin: 0, display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
            <Terminal size={16} color="#38bdf8" style={{ flexShrink: 0, marginTop: '2px' }} />
            <span style={{ wordBreak: 'break-word' }}>In-App Live Log Streamer (Ring Buffer)</span>
          </h2>

          {/* Terminal Filters & Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            {/* Level Filter Tabs */}
            <div style={{ display: 'flex', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '6px', padding: '2px', flexShrink: 0 }}>
              {['ALL', 'ERROR', 'WARN', 'INFO'].map(lvl => (
                <button
                  key={lvl}
                  onClick={() => setLogLevel(lvl)}
                  style={{
                    background: logLevel === lvl ? '#2563eb' : 'transparent',
                    border: 'none',
                    color: logLevel === lvl ? '#ffffff' : '#94a3b8',
                    padding: '4px 10px',
                    borderRadius: '4px',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {lvl}
                  {lvl === 'ERROR' && logStats.error_count > 0 && ` (${logStats.error_count})`}
                </button>
              ))}
            </div>

            {/* Keyword Search Filter */}
            <div style={{ position: 'relative', flex: '1 1 140px', minWidth: '140px' }}>
              <input
                type="text"
                placeholder="Search log records..."
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                style={{
                  background: '#0f172a',
                  border: '1px solid #1e293b',
                  borderRadius: '6px',
                  color: '#ffffff',
                  fontSize: '0.75rem',
                  padding: '5px 10px 5px 28px',
                  width: '100%',
                  boxSizing: 'border-box',
                  outline: 'none'
                }}
              />
              <Search size={13} color="#64748b" style={{ position: 'absolute', left: '9px', top: '8px' }} />
            </div>

            {/* Auto-Scroll Toggle */}
            <button
              onClick={() => setAutoScroll(!autoScroll)}
              style={{
                background: autoScroll ? 'rgba(37, 99, 235, 0.2)' : '#0f172a',
                border: `1px solid ${autoScroll ? '#2563eb' : '#1e293b'}`,
                color: autoScroll ? '#38bdf8' : '#94a3b8',
                padding: '5px 10px',
                borderRadius: '6px',
                fontSize: '0.75rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
              title={autoScroll ? "Auto-scroll enabled (click to pause)" : "Auto-scroll paused (click to resume)"}
            >
              {autoScroll ? <Play size={13} /> : <Pause size={13} />}
              {autoScroll ? 'Auto-Scroll: ON' : 'Auto-Scroll: OFF'}
            </button>

            {/* Copy Logs */}
            <button
              onClick={handleCopyLogs}
              style={{
                background: '#0f172a',
                border: '1px solid #1e293b',
                color: copiedLogs ? '#10b981' : '#cbd5e1',
                padding: '5px 10px',
                borderRadius: '6px',
                fontSize: '0.75rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
              title="Copy visible logs to clipboard"
            >
              <Copy size={13} />
              {copiedLogs ? 'Copied!' : 'Copy'}
            </button>

            {/* Clear Logs */}
            <button
              onClick={handleClearLogs}
              style={{
                background: '#0f172a',
                border: '1px solid #1e293b',
                color: '#ef4444',
                padding: '5px 10px',
                borderRadius: '6px',
                fontSize: '0.75rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
              title="Clear in-memory buffer"
            >
              <Trash2 size={13} />
              Clear
            </button>
          </div>
        </div>

        {/* Terminal Window */}
        <div
          ref={logTerminalRef}
          className="ksp-terminal-window"
        >
          {logsData.length === 0 ? (
            <div style={{ color: '#475569', textAlign: 'center', padding: '4rem 0' }}>
              <Terminal size={32} style={{ margin: '0 auto 0.5rem', opacity: 0.5 }} />
              <p style={{ margin: 0 }}>No log entries matching criteria.</p>
              <p style={{ margin: '4px 0 0 0', fontSize: '0.75rem' }}>Buffered in-memory ring records will appear here as backend events execute.</p>
            </div>
          ) : (
            logsData.map(log => {
              const isError = log.level === 'ERROR' || log.level === 'CRITICAL';
              const isWarn = log.level === 'WARNING' || log.level === 'WARN';
              const color = isError ? '#f87171' : (isWarn ? '#fbbf24' : '#cbd5e1');
              const badgeBg = isError ? 'rgba(239, 68, 68, 0.2)' : (isWarn ? 'rgba(245, 158, 11, 0.2)' : 'rgba(56, 189, 248, 0.15)');
              const badgeColor = isError ? '#ef4444' : (isWarn ? '#f59e0b' : '#38bdf8');

              return (
                <div
                  key={log.id}
                  className="ksp-terminal-line"
                >
                  <div className="ksp-terminal-meta">
                    <span className="ksp-terminal-timestamp">
                      {log.timestamp}
                    </span>
                    <span
                      className="ksp-terminal-badge"
                      style={{
                        background: badgeBg,
                        color: badgeColor
                      }}
                    >
                      {log.level}
                    </span>
                    <span className="ksp-terminal-logger">
                      [{log.logger}]
                    </span>
                  </div>
                  <div
                    className="ksp-terminal-msg"
                    style={{ color: color }}
                  >
                    {log.message}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ── System Diagnostics Modal ── */}
      {showDiagModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.75)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 10000,
          padding: '1.5rem'
        }}>
          <div style={{
            background: '#0f172a',
            border: '1px solid #334155',
            borderRadius: '12px',
            maxWidth: '620px',
            width: '100%',
            overflow: 'hidden',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.7)'
          }}>
            {/* Modal Header */}
            <div style={{
              background: '#1e293b',
              padding: '1rem 1.5rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '1px solid #334155'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircle2 size={20} color="#38bdf8" />
                <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#ffffff' }}>System Diagnostic Results</h3>
              </div>
              <button
                onClick={() => setShowDiagModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '1.25rem',
                  cursor: 'pointer'
                }}
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1.5rem' }}>
              {isDiagRunning ? (
                <div style={{ textAlign: 'center', padding: '2.5rem 0' }}>
                  <RefreshCw size={36} color="#38bdf8" className="spin-animation" style={{ margin: '0 auto 1rem' }} />
                  <p style={{ margin: 0, color: '#ffffff', fontWeight: 600 }}>Executing Sequential Subsystem Tests...</p>
                  <p style={{ margin: '6px 0 0 0', color: '#94a3b8', fontSize: '0.8rem' }}>Testing PostgreSQL, Storage I/O, Gemini 3.5 Flash, FFmpeg, PDF port, and SMTP relay.</p>
                </div>
              ) : diagResults ? (
                <div>
                  <div style={{
                    background: diagResults.status === 'PASS' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                    border: `1px solid ${diagResults.status === 'PASS' ? '#10b981' : '#ef4444'}`,
                    borderRadius: '8px',
                    padding: '10px 14px',
                    marginBottom: '1.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}>
                    <span style={{ fontWeight: 600, color: diagResults.status === 'PASS' ? '#10b981' : '#ef4444', fontSize: '0.9rem' }}>
                      Overall Diagnostic Result: {diagResults.status}
                    </span>
                    <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                      {diagResults.executed_at ? new Date(diagResults.executed_at).toLocaleTimeString() : ''}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {diagResults.diagnostics?.map((diag, idx) => (
                      <div
                        key={idx}
                        style={{
                          background: '#1e293b',
                          border: '1px solid #334155',
                          borderRadius: '6px',
                          padding: '10px 12px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          {diag.passed ? <CheckCircle2 size={16} color="#10b981" /> : <XCircle size={16} color="#ef4444" />}
                          <div>
                            <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#ffffff' }}>
                              {diag.component}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                              {diag.action} • {diag.detail}
                            </div>
                          </div>
                        </div>
                        <span style={{ fontSize: '0.75rem', color: '#38bdf8', fontFamily: 'monospace', fontWeight: 600 }}>
                          {diag.latency_ms} ms
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Modal Footer */}
            <div style={{
              background: '#1e293b',
              padding: '0.85rem 1.5rem',
              display: 'flex',
              justifyContent: 'flex-end',
              borderTop: '1px solid #334155'
            }}>
              <button
                onClick={() => setShowDiagModal(false)}
                style={{
                  background: '#334155',
                  border: 'none',
                  color: '#ffffff',
                  padding: '6px 16px',
                  borderRadius: '6px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

// ── Subsystem Matrix Card Component ──
const SubsystemCard = ({ icon, title, status, latency, details }) => {
  const isOk = status === 'OPERATIONAL' || status === 'HEALTHY';
  const isWarn = status === 'WARNING' || status === 'DEGRADED';
  const statusColor = isOk ? '#10b981' : (isWarn ? '#f59e0b' : '#ef4444');
  const badgeBg = isOk ? 'rgba(16, 185, 129, 0.15)' : (isWarn ? 'rgba(245, 158, 11, 0.15)' : 'rgba(239, 68, 68, 0.15)');

  return (
    <div style={{
      background: '#0f172a',
      border: '1px solid #1e293b',
      borderRadius: '10px',
      padding: '1.25rem',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      transition: 'border-color 0.2s ease',
      boxShadow: '0 4px 6px -1px rgba(0,0,0,0.2)'
    }}>
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ padding: '6px', background: '#1e293b', borderRadius: '6px' }}>
              {icon}
            </div>
            <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#ffffff' }}>
              {title}
            </span>
          </div>

          <span style={{
            background: badgeBg,
            color: statusColor,
            fontSize: '0.68rem',
            fontWeight: 700,
            padding: '3px 8px',
            borderRadius: '999px',
            letterSpacing: '0.3px'
          }}>
            {status}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', margin: '0.75rem 0' }}>
          {details?.map((d, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
              <span style={{ color: '#64748b' }}>{d.label}</span>
              <span style={{ color: '#cbd5e1', fontWeight: 500, fontFamily: d.label === 'Process PID' ? 'monospace' : 'inherit' }}>{d.value}</span>
            </div>
          ))}
        </div>
      </div>

      {latency !== undefined && (
        <div style={{
          borderTop: '1px solid #1e293b',
          paddingTop: '0.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '0.72rem',
          color: '#64748b'
        }}>
          <span>Ping Latency</span>
          <span style={{ color: '#38bdf8', fontWeight: 600, fontFamily: 'monospace' }}>
            {latency} ms
          </span>
        </div>
      )}
    </div>
  );
};

// ── Workload Stat Card Component ──
const WorkloadStatCard = ({ label, value, sub, icon, highlight }) => {
  return (
    <div style={{
      background: '#0f172a',
      border: '1px solid #1e293b',
      borderRadius: '10px',
      padding: '1rem',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
        <span style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 600 }}>{label}</span>
        {icon}
      </div>
      <div>
        <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#ffffff', marginBottom: '0.2rem' }}>
          {value}
        </div>
        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
          {sub}
        </div>
      </div>
    </div>
  );
};
