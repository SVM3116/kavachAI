import React from 'react';
import { ROLE_PERMISSIONS } from '../../utils/roleAccess';
import { useLanguage } from '../../context/LanguageContext';

export const RoleBadge = ({ role }) => {
  const { language } = useLanguage();
  const meta = ROLE_PERMISSIONS[role];

  if (!meta) return null;

  const label = language === 'kn' ? meta.displayNameKn : meta.displayName;

  return (
    <span className={`role-badge ${role.replace('_', '-')}`}>
      {label}
    </span>
  );
};
export default RoleBadge;
