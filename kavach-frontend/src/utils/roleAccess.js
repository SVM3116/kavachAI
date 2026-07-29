// roleAccess.js — Frontend permission defaults (local fallback)
// NOTE: These are LOCAL fallback defaults only.
// Server-side enforcement is done via the `role_permissions` table in PostgreSQL.
// These values are used when the DB cannot be reached or as initial defaults.
// The `canViewAuditLogs`, `canViewRolePermissions`, `canViewDashboardStats` keys
// are new — added to support the Audit Logs page and Role Permissions panel.

export const ROLE_PERMISSIONS = {
  developer: {
    // Developer only sees their panel — no station access
    canAccessDashboard: false,
    canAccessComplaints: false,
    canAccessPanchanama: false,
    canAccessWitness: false,
    canAccessInquest: false,
    canManageAccounts: false,
    canAccessCases: false,
    canAccessDeveloperPanel: true,
    // New permissions
    canViewAuditLogs: true,          // Developer sees ALL stations' logs
    canViewRolePermissions: true,    // Developer can view AND edit role permissions
    canEditRolePermissions: true,    // Developer can modify DB permission rows
    canViewDashboardStats: true,     // Developer sees all-station aggregate stats
    displayName: "Developer",
    displayNameKn: "ಡೆವಲಪರ್"
  },
  system_admin: {
    // SI has full station-level access
    canAccessDashboard: true,
    canAccessComplaints: true,
    canAccessPanchanama: true,
    canAccessWitness: true,
    canAccessInquest: true,
    canManageAccounts: true,
    canAccessCases: true,
    canAccessDeveloperPanel: false,
    // New permissions
    canViewAuditLogs: true,          // SI sees own station logs only
    canViewRolePermissions: true,    // SI can VIEW (not edit) role permissions
    canEditRolePermissions: false,   // SI cannot modify permission rows
    canViewDashboardStats: true,     // SI sees own station stats
    displayName: "System Administrator",
    displayNameKn: "ಸಿಸ್ಟಮ್ ಅಡ್ಮಿನಿಸ್ಟ್ರೇಟರ್"
  },
  officer: {
    // Officer has complaint access only
    canAccessDashboard: true,
    canAccessComplaints: true,
    canAccessPanchanama: true,
    canAccessWitness: true,
    canAccessInquest: true,
    canManageAccounts: false,
    canAccessCases: true,
    canAccessDeveloperPanel: false,
    // New permissions — officers cannot see admin-level data
    canViewAuditLogs: false,         // Officers cannot view audit logs
    canViewRolePermissions: false,   // Officers cannot view permissions panel
    canEditRolePermissions: false,
    canViewDashboardStats: true,     // Officers see own station stats (limited)
    displayName: "Station Officer",
    displayNameKn: "ಠಾಣಾ ಅಧಿಕಾರಿ"
  }
};
