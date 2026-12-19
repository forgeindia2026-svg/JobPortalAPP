import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../../services/api';
import UnlockApprovalsPanel from './UnlockApprovalsPanel';

export default function UnlockPendingBanner({
  userRole = 'admin',
  branch = '',
  currentUser,
}) {
  const [requests, setRequests] = useState([]);

  const loadRequests = useCallback(async () => {
    try {
      const branchQ = userRole === 'branch_manager' && branch
        ? `&branch=${encodeURIComponent(branch)}`
        : '';
      const res = await apiClient.get(`/api/hr-ops/attendance/unlock-requests?status=all${branchQ}`);
      setRequests(Array.isArray(res?.data?.requests) ? res.data.requests : []);
    } catch {}
  }, [userRole, branch]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const actionable = requests.filter((r) =>
    userRole === 'branch_manager'
      ? r.status === 'pending_bm'
      : ['pending_admin', 'pending_bm'].includes(r.status)
  );

  if (actionable.length === 0) return null;

  return (
    <UnlockApprovalsPanel
      requests={actionable}
      userRole={userRole}
      currentUser={currentUser}
      onRefresh={loadRequests}
    />
  );
}
