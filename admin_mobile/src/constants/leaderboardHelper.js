// Canonical calculation of HR leaderboard stats across all roles & screens
// Eliminates data discrepancies between Admin, HR, HR Manager, TL, and Branch Manager

export const CANONICAL_SELECTED_STATUSES = [
  'selected',
  'final selected',
  'loan process finished',
];

export const CANONICAL_CLOSED_STATUSES = [
  'joined in manipal training',
  'joined in cracket training',
  'joined in cracked training',
];

export const DOCUMENT_STAGE_STATUSES = [
  'CRM Applied',
  'CRM Not Applied',
  'L1 Finished',
  'L1 Result Waiting',
  'L1 Reject',
  'L2 Finished',
  'L2 Result Waiting',
  'L2 Reject',
  'Enrollment Waiting',
];

export const CANONICAL_DOCUMENT_STATUSES = [
  'document submission',
  'document submitted',
  'documents submitted',
  'documents submission',
  'document verification',
  'crm applied',
  'crm not applied',
  'l1 finished',
  'l1 fininshed',
  'l1 result waiting',
  'l1 reject',
  'l1 rejected',
  'l2 finished',
  'l2 fininshed',
  'l2 result waiting',
  'l2 reject',
  'l2 rejected',
  'enrollment waiting',
  'enrollement waiting',
];

export function matchesDocumentStage(status, stage) {
  const s = String(status || '').toLowerCase().trim();
  const t = String(stage || '').toLowerCase().trim();
  if (!s || !t) return false;
  if (t === 'l1 finished' || t === 'l1 fininshed') return s === 'l1 finished' || s === 'l1 fininshed';
  if (t === 'l1 reject' || t === 'l1 rejected') return s === 'l1 reject' || s === 'l1 rejected';
  if (t === 'l2 finished' || t === 'l2 fininshed') return s === 'l2 finished' || s === 'l2 fininshed';
  if (t === 'l2 reject' || t === 'l2 rejected') return s === 'l2 reject' || s === 'l2 rejected';
  if (t === 'enrollment waiting' || t === 'enrollement waiting') return s === 'enrollment waiting' || s === 'enrollement waiting';
  return s === t;
}

export function isApplicationDocumentSubmitted(app, interviews = []) {
  if (!app) return false;
  const s = String(app.status || '').toLowerCase().trim();
  if (CANONICAL_DOCUMENT_STATUSES.includes(s) || s.includes('document')) {
    return true;
  }
  const TERMINAL = [
    'rejected', 'not interested', 'cancelled', 'loan process dropped',
    'training dropped', 'selected', 'closed', 'joined', 'joined manipal',
    'converted', 'hired', 'enrollment',
  ];
  if (TERMINAL.includes(s) || s.includes('reject') || s.includes('drop') || s.includes('select') || s.includes('close') || s.includes('join')) {
    return false;
  }
  if (Array.isArray(interviews) && interviews.length > 0) {
    return interviews.some((int) =>
      ((int.applicationId && (String(int.applicationId) === String(app.id) || String(int.applicationId) === String(app._id))) ||
       (int.candidateId && app.candidateId && String(int.candidateId) === String(app.candidateId))) &&
      String(int.status || '').toLowerCase().includes('document')
    );
  }
  return false;
}

/**
 * Filter valid applications by excluding Payment Pending and unpaid
 */
export function getValidApplications(applications = []) {
  return (applications || []).filter((app) => {
    const s = String(app.status || '').toLowerCase().trim();
    return s !== 'payment pending' && s !== 'unpaid' && s !== 'enquiry' && !app.isEnquiry;
  });
}

/**
 * Check if an application status is strictly Selected (not L1/L2 and not yet Closed/Joined)
 */
export function isApplicationSelected(app) {
  if (!app) return false;
  const s = String(app.status || '').toLowerCase().trim();
  if (!s || s.includes('l1') || s.includes('l2') || s.includes('drop') || s.includes('reject') || s.includes('cancel') || s.includes('not interested')) {
    return false;
  }
  return CANONICAL_SELECTED_STATUSES.includes(s) || s.includes('select');
}

/**
 * Check if an application status indicates actual Closure (Joined in Manipal Training or Joined in Cracket Training only)
 */
export function isApplicationClosed(app) {
  if (!app) return false;
  const s = String(app.status || '').toLowerCase().trim();
  if (!s || s.includes('drop') || s.includes('reject') || s.includes('cancel') || s.includes('not interested')) {
    return false;
  }
  return CANONICAL_CLOSED_STATUSES.includes(s);
}

/**
 * Compute HR Leaderboard Stats (Sourced & Closed) consistently
 * Counts HR's direct candidate applications only (partner applications are counted separately on Partner Leaderboard)
 */
export function computeHrLeaderboardStats(hrs = [], applications = [], closedApplications = null, allAgents = []) {
  const validApps = getValidApplications(applications);
  const validClosedApps = closedApplications ? getValidApplications(closedApplications) : validApps;

  // Safety filter: exclude any stale __FOLLOW_UP_HR_MARKER__ records
  const cleanHrs = (hrs || []).filter(
    (hr) => hr && hr.name !== '__FOLLOW_UP_HR_MARKER__' && !String(hr.email || '').startsWith('fu_')
  );

  return cleanHrs.map((hr) => {
    const hrCode = String(hr.referralCode || '').toLowerCase().trim();
    const hrId = String(hr.id || hr._id || '').trim();
    const fromHr = Array.isArray(hr.agentCodes) ? hr.agentCodes.map((c) => String(c).toLowerCase().trim()) : [];
    const fromAll = (allAgents || [])
      .filter((ag) => hrId && String(ag.parentHrId || '').trim() === hrId && ag.referralCode)
      .map((ag) => String(ag.referralCode).toLowerCase().trim());
    const agentCodeSet = new Set([...fromHr, ...fromAll].filter((c) => c && c !== hrCode));

    const hrApps = validApps.filter((a) => {
      const ref = String(a.referredBy || '').toLowerCase().trim();
      return (hrCode && ref === hrCode) || agentCodeSet.has(ref);
    });

    const directSelectedApps = validClosedApps.filter(
      (a) => hrCode && String(a.referredBy || '').toLowerCase().trim() === hrCode && isApplicationSelected(a)
    );
    const agentSelectedApps = validClosedApps.filter(
      (a) => agentCodeSet.has(String(a.referredBy || '').toLowerCase().trim()) && isApplicationSelected(a)
    );
    const selectedApps = [...directSelectedApps, ...agentSelectedApps];

    const directClosedApps = validClosedApps.filter(
      (a) => hrCode && String(a.referredBy || '').toLowerCase().trim() === hrCode && isApplicationClosed(a)
    );
    const agentClosedApps = validClosedApps.filter(
      (a) => agentCodeSet.has(String(a.referredBy || '').toLowerCase().trim()) && isApplicationClosed(a)
    );
    const closedApps = [...directClosedApps, ...agentClosedApps];

    let earliestSourcedTime = Infinity;
    hrApps.forEach((a) => {
      const d = getApplicationDate(a);
      if (d && d.getTime() < earliestSourcedTime) {
        earliestSourcedTime = d.getTime();
      }
    });

    let earliestSelectedTime = Infinity;
    selectedApps.forEach((a) => {
      const d = getApplicationSelectedDate(a);
      if (d && d.getTime() < earliestSelectedTime) {
        earliestSelectedTime = d.getTime();
      }
    });

    let earliestClosedTime = Infinity;
    closedApps.forEach((a) => {
      const d = getApplicationClosedDate(a);
      if (d && d.getTime() < earliestClosedTime) {
        earliestClosedTime = d.getTime();
      }
    });

    return {
      ...hr,
      name: hr.name || hr.hrName || 'Executive HR',
      totalSourced: hrApps.length,
      directSelected: directSelectedApps.length,
      agentSelected: agentSelectedApps.length,
      totalSelected: selectedApps.length,
      directClosed: directClosedApps.length,
      agentClosed: agentClosedApps.length,
      totalClosed: closedApps.length,
      applications: hrApps,
      selectedApplications: selectedApps,
      closedApplications: closedApps,
      earliestSourcedTime,
      earliestSelectedTime,
      earliestClosedTime,
    };
  });
}

/**
 * Compute Partner / Agent Leaderboard Stats (Sourced & Closed)
 * Specifically for Partners/Agents
 */
export function computePartnerLeaderboardStats(partners = [], applications = [], closedApplications = null) {
  const validApps = getValidApplications(applications);
  const validClosedApps = closedApplications ? getValidApplications(closedApplications) : validApps;
  const cleanPartners = (partners || []).filter(
    (p) => p && p.name !== '__FOLLOW_UP_HR_MARKER__' && !String(p.email || '').startsWith('fu_')
  );

  return cleanPartners.map((partner) => {
    const pCode = String(partner.referralCode || '').toLowerCase().trim();

    const partnerApps = validApps.filter((a) => {
      const ref = String(a.referredBy || '').toLowerCase().trim();
      const agentCode = String(a.referringAgentCode || '').toLowerCase().trim();
      return (pCode && ref === pCode) || (pCode && agentCode === pCode);
    });

    const partnerClosed = validClosedApps.filter((a) => {
      const ref = String(a.referredBy || '').toLowerCase().trim();
      const agentCode = String(a.referringAgentCode || '').toLowerCase().trim();
      return (pCode && ref === pCode) || (pCode && agentCode === pCode);
    });

    const selectedApps = partnerClosed.filter(isApplicationSelected);
    const closedApps = partnerClosed.filter(isApplicationClosed);

    return {
      ...partner,
      name: partner.name || 'Partner',
      totalSourced: partnerApps.length,
      totalSelected: selectedApps.length,
      totalClosed: closedApps.length,
      applications: partnerApps,
      selectedApplications: selectedApps,
      closedApplications: closedApps,
    };
  });
}

export const LEADERBOARD_DATE_FILTERS = [
  { id: 'today', label: 'Today', icon: '📅' },
  { id: 'yesterday', label: 'Yesterday', icon: '📅' },
  { id: 'last_7_days', label: 'Last 7 Days', icon: '⚡' },
  { id: 'this_month', label: 'This Month', icon: '🗓️' },
  { id: 'last_month', label: 'Last Month', icon: '📆' },
  { id: 'month_wise', label: 'Month-wise', icon: '📊' },
  { id: 'overall', label: 'Overall', icon: '🌐' },
];

export function getApplicationDate(app) {
  if (!app) return null;
  const raw = app.appliedAt || app.createdAt || app.date || app.updatedAt;
  if (!raw) return null;
  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
}

export function getApplicationSelectedDate(app) {
  if (!app) return null;
  const raw = app.selectedAt || app.statusUpdatedAt || app.updatedAt || app.appliedAt || app.createdAt;
  if (!raw) return null;
  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
}

export function getApplicationClosedDate(app) {
  if (!app) return null;
  const raw = app.closedAt || app.selectedAt || app.joinedAt || app.statusUpdatedAt || app.updatedAt || app.appliedAt || app.createdAt;
  if (!raw) return null;
  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
}

export function filterApplicationsByDate(applications = [], filterId = 'overall', selectedMonthYear = '') {
  if (!Array.isArray(applications) || applications.length === 0) return [];
  if (!filterId || filterId === 'overall') return applications;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  const startOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0);
  const endOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999);

  const startOf7Days = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);

  const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  const endOfThisMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
  const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

  return applications.filter((app) => {
    const appDate = getApplicationDate(app);
    if (!appDate) return filterId === 'overall';

    switch (filterId) {
      case 'today':
        return appDate >= startOfToday && appDate <= endOfToday;
      case 'yesterday':
        return appDate >= startOfYesterday && appDate <= endOfYesterday;
      case 'last_7_days':
        return appDate >= startOf7Days && appDate <= endOfToday;
      case 'this_month':
        return appDate >= startOfThisMonth && appDate <= endOfThisMonth;
      case 'last_month':
        return appDate >= startOfLastMonth && appDate <= endOfLastMonth;
      case 'month_wise': {
        if (!selectedMonthYear) return true;
        const [targetYear, targetMonth] = selectedMonthYear.split('-').map(Number);
        if (!targetYear || !targetMonth) return true;
        return appDate.getFullYear() === targetYear && appDate.getMonth() + 1 === targetMonth;
      }
      default:
        return true;
    }
  });
}

export function filterClosedApplicationsByDate(applications = [], filterId = 'overall', selectedMonthYear = '') {
  if (!Array.isArray(applications) || applications.length === 0) return [];
  if (!filterId || filterId === 'overall') return applications;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  const startOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0);
  const endOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999);

  const startOf7Days = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);

  const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  const endOfThisMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
  const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

  return applications.filter((app) => {
    const appDate = getApplicationClosedDate(app);
    if (!appDate) return filterId === 'overall';

    switch (filterId) {
      case 'today':
        return appDate >= startOfToday && appDate <= endOfToday;
      case 'yesterday':
        return appDate >= startOfYesterday && appDate <= endOfYesterday;
      case 'last_7_days':
        return appDate >= startOf7Days && appDate <= endOfToday;
      case 'this_month':
        return appDate >= startOfThisMonth && appDate <= endOfThisMonth;
      case 'last_month':
        return appDate >= startOfLastMonth && appDate <= endOfLastMonth;
      case 'month_wise': {
        if (!selectedMonthYear) return true;
        const [targetYear, targetMonth] = selectedMonthYear.split('-').map(Number);
        if (!targetYear || !targetMonth) return true;
        return appDate.getFullYear() === targetYear && (appDate.getMonth() + 1) === targetMonth;
      }
      default:
        return true;
    }
  });
}

export function filterSelectedApplicationsByDate(applications = [], filterId = 'overall', selectedMonthYear = '') {
  if (!Array.isArray(applications) || applications.length === 0) return [];
  if (!filterId || filterId === 'overall') return applications;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const startOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0);
  const endOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999);
  const startOf7Days = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
  const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  const endOfThisMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
  const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

  return applications.filter((app) => {
    const appDate = getApplicationSelectedDate(app);
    if (!appDate) return filterId === 'overall';

    switch (filterId) {
      case 'today':
        return appDate >= startOfToday && appDate <= endOfToday;
      case 'yesterday':
        return appDate >= startOfYesterday && appDate <= endOfYesterday;
      case 'last_7_days':
        return appDate >= startOf7Days && appDate <= endOfToday;
      case 'this_month':
        return appDate >= startOfThisMonth && appDate <= endOfThisMonth;
      case 'last_month':
        return appDate >= startOfLastMonth && appDate <= endOfLastMonth;
      case 'month_wise': {
        if (!selectedMonthYear) return true;
        const [targetYear, targetMonth] = selectedMonthYear.split('-').map(Number);
        if (!targetYear || !targetMonth) return true;
        return appDate.getFullYear() === targetYear && (appDate.getMonth() + 1) === targetMonth;
      }
      default:
        return true;
    }
  });
}

export function getRecentMonthOptions(count = 12) {
  const options = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const label = d.toLocaleString('en-US', { month: 'long', year: 'numeric' });
    options.push({ value: `${year}-${month}`, label });
  }
  return options;
}

export function getActiveDateRangeSubtext(filterId = 'overall', selectedMonthYear = '') {
  switch (filterId) {
    case 'today':
      return 'Showing Today';
    case 'yesterday':
      return 'Showing Yesterday';
    case 'last_7_days':
      return 'Showing Past 7 Days';
    case 'this_month':
      return 'Showing This Month';
    case 'last_month':
      return 'Showing Last Month';
    case 'month_wise': {
      if (!selectedMonthYear) return 'Showing Selected Month';
      const [y, m] = selectedMonthYear.split('-').map(Number);
      const d = new Date(y, m - 1, 1);
      return `Showing ${d.toLocaleString('en-US', { month: 'long', year: 'numeric' })}`;
    }
    default:
      return 'Overall (All-Time)';
  }
}

/**
 * Compute Branch Leaderboard Stats (Sourced & Closed) grouped by Branch
 */
export function computeBranchLeaderboardStats(hrs = [], applications = [], branchManagers = [], closedApplications = null) {
  const validApps = getValidApplications(applications);
  const validClosedApps = closedApplications ? getValidApplications(closedApplications) : validApps;

  // Dynamically normalize any branch variation while supporting all newly added branches
  const normalizeToRealBranch = (str) => {
    const raw = String(str || '').trim();
    const s = raw.toLowerCase();
    if (!s || ['head office', 'main', 'all', 'other', 'krishnagiri'].includes(s) || s.includes('krishnagiri')) {
      return 'Krishnagiri';
    }
    if (s.includes('bengaluru') || s.includes('bangalore') || s.includes('bangaluru')) {
      return 'Bengaluru';
    }
    return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
  };

  const makeBranchEntry = (name) => ({
    branch: name,
    totalSourced: 0,
    totalClosed: 0,
    hrCount: 0,
    applications: [],
    earliestAppTime: Infinity,
    earliestClosedTime: Infinity,
  });

  const branchMap = {
    Krishnagiri: makeBranchEntry('Krishnagiri'),
    Bengaluru: makeBranchEntry('Bengaluru'),
  };

  const ensureBranch = (name) => {
    const norm = normalizeToRealBranch(name);
    if (!branchMap[norm]) {
      branchMap[norm] = makeBranchEntry(norm);
    }
    return norm;
  };

  // Register every dynamic branch from branchManagers
  (branchManagers || []).forEach((bm) => {
    const raw = String(bm?.branch || bm?.location || '').trim();
    if (raw) ensureBranch(raw);
  });

  const hrBranchMap = {};
  (hrs || []).forEach((h) => {
    const code = String(h.referralCode || '').toLowerCase().trim();
    const rawBranch = String(h.branch || h.teamLeaderBranch || '').trim();
    const normBranch = ensureBranch(rawBranch);
    if (code) {
      hrBranchMap[code] = normBranch;
    }
  });

  // Count HRs per branch
  (hrs || []).forEach((h) => {
    if (h && h.name !== '__FOLLOW_UP_HR_MARKER__' && !String(h.email || '').startsWith('fu_')) {
      const b = ensureBranch(h.branch || h.teamLeaderBranch);
      if (branchMap[b]) {
        branchMap[b].hrCount += 1;
      }
    }
  });

  // Tally sourced applications
  validApps.forEach((app) => {
    const ref = String(app.referredBy || '').toLowerCase().trim();
    const candidateLoc = String(app.candidateLocation || app.candidateDetails?.location || '').trim();
    let b = hrBranchMap[ref];

    if (!b && candidateLoc) {
      const loc = candidateLoc.toLowerCase();
      if (loc.includes('bengaluru') || loc.includes('bangalore')) {
        b = 'Bengaluru';
      }
    }

    const branchName = ensureBranch(b);
    branchMap[branchName].totalSourced += 1;
    branchMap[branchName].applications.push(app);

    const appDate = getApplicationDate(app);
    if (appDate) {
      const t = appDate.getTime();
      if (t < branchMap[branchName].earliestAppTime) {
        branchMap[branchName].earliestAppTime = t;
      }
    }
  });

  // Tally closed applications based on closed date
  validClosedApps.forEach((app) => {
    if (isApplicationClosed(app)) {
      const ref = String(app.referredBy || '').toLowerCase().trim();
      const candidateLoc = String(app.candidateLocation || app.candidateDetails?.location || '').trim();
      let b = hrBranchMap[ref];

      if (!b && candidateLoc) {
        const loc = candidateLoc.toLowerCase();
        if (loc.includes('bengaluru') || loc.includes('bangalore')) {
          b = 'Bengaluru';
        }
      }

      const branchName = ensureBranch(b);
      branchMap[branchName].totalClosed += 1;

      const closedDate = getApplicationClosedDate(app);
      if (closedDate) {
        const t = closedDate.getTime();
        if (t < branchMap[branchName].earliestClosedTime) {
          branchMap[branchName].earliestClosedTime = t;
        }
      }
    }
  });

  return Object.values(branchMap).sort((a, b) => {
    if (b.totalSourced !== a.totalSourced) {
      return b.totalSourced - a.totalSourced;
    }
    return (a.earliestAppTime || Infinity) - (b.earliestAppTime || Infinity);
  });
}

export function isTrainingProcessApp(app) {
  if (!app) return false;
  if (Number(app.paymentAmount || 0) >= 1499) return true;
  if (app.isFicFlow === true) return true;
  const comp = String(app.companyName || '').toLowerCase();
  const title = String(app.jobTitle || '').toLowerCase();
  if (comp.includes('fic it') || comp.includes('fic training') || title.includes('fic training')) return true;
  return false;
}

export function filterApplicationsByProcess(applications = [], processFilter = 'all') {
  if (!Array.isArray(applications)) return [];
  if (!processFilter || processFilter === 'all') return applications;
  if (processFilter === 'training') return applications.filter(isTrainingProcessApp);
  if (processFilter === 'regular') return applications.filter((a) => !isTrainingProcessApp(a));
  return applications;
}

