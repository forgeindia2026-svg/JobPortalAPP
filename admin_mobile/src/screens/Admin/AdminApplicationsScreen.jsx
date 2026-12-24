import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Linking,
  Alert,
  TextInput,
  ScrollView,
  Modal,
  Share,
  Image,
  BackHandler,
} from 'react-native';
import StatusBadge from '../../components/common/StatusBadge';
import FicClosedSeal, { isCandidateSelected } from '../../components/common/FicClosedSeal';
import {
  isApplicationSelected,
  isApplicationClosed,
  DOCUMENT_STAGE_STATUSES,
  matchesDocumentStage,
  isApplicationDocumentSubmitted,
} from '../../constants/leaderboardHelper';
import UpdateStatusModal from '../../components/modals/UpdateStatusModal';
import ChangeJobModal from '../../components/modals/ChangeJobModal';
import ScheduleInterviewModal from '../../components/modals/ScheduleInterviewModal';
import ManualApplicationModal from '../../components/modals/ManualApplicationModal';
import applicationService from '../../services/applicationService';
import hrService from '../../services/hrService';
import jobService from '../../services/jobService';
import apiClient from '../../services/api';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const formatYMD = (d) => {
  if (!d || !(d instanceof Date) || isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const isInCustomDateRange = (dateStr, startDateStr, endDateStr) => {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return false;
  if (startDateStr) {
    const start = new Date(startDateStr);
    start.setHours(0, 0, 0, 0);
    if (d < start) return false;
  }
  if (endDateStr) {
    const end = new Date(endDateStr);
    end.setHours(23, 59, 59, 999);
    if (d > end) return false;
  }
  return true;
};

const STATUS_OPTIONS = [
  'All',
  'Applied',
  'Processing',
  'Under Review',
  'Shortlisted',
  'HR Screening',
  'Interview Scheduled',
  'Document Submission',
  'CRM Applied',
  'CRM Not Applied',
  'L1 Finished',
  'L1 Result Waiting',
  'L1 Reject',
  'L2 Finished',
  'L2 Result Waiting',
  'L2 Reject',
  'Enrollment Waiting',
  'Enrollment',
  'Selected',
  'Joined in Manipal Training',
  'Joined in Cracket Training',
  'Loan Process Finished',
  'Loan Process Dropped',
  'Training Dropped',
  'Closed',
  'Joined Manipal',
  'Rejected',
];

const BANK_BRAND_STYLES = {
  'axis': { bg: '#701a75', border: 'rgba(255,255,255,0.22)' },
  'kotak': { bg: '#002d62', border: 'rgba(255,255,255,0.22)' },
  'aditya': { bg: '#b91c1c', border: 'rgba(255,255,255,0.22)' },
  'birla': { bg: '#b91c1c', border: 'rgba(255,255,255,0.22)' },
  'bandhan': { bg: '#0284c7', border: 'rgba(255,255,255,0.22)' },
  'idfc': { bg: '#881337', border: 'rgba(255,255,255,0.22)' },
  'mahindra': { bg: '#be123c', border: 'rgba(255,255,255,0.22)' },
  'yes': { bg: '#0369a1', border: 'rgba(255,255,255,0.22)' },
  'hdfc': { bg: '#1d4ed8', border: 'rgba(255,255,255,0.22)' },
  'tata': { bg: '#1e3a8a', border: 'rgba(255,255,255,0.22)' },
  'suryoday': { bg: '#1e293b', border: 'rgba(255,255,255,0.22)' },
  'hero': { bg: '#b91c1c', border: 'rgba(255,255,255,0.22)' },
  'icici': { bg: '#c2410c', border: 'rgba(255,255,255,0.22)' },
};

const getBankCardBg = (companyName) => {
  const n = String(companyName || '').toLowerCase().trim();
  for (const [key, val] of Object.entries(BANK_BRAND_STYLES)) {
    if (n.includes(key)) return val.bg;
  }
  return '#1e293b';
};

const getNormalizedBankName = (rawName) => {
  const n = String(rawName || '').toLowerCase().trim();
  if (n.includes('kotak')) return 'Kotak Mahindra Bank';
  if (n.includes('mahindra finance') || (n.includes('mahindra') && !n.includes('kotak'))) return 'Mahindra Finance';
  if (n.includes('hdfc life')) return 'HDFC Life';
  if (n.includes('hdfc')) return 'HDFC Bank';
  if (n.includes('idfc')) return 'IDFC First Bank';
  if (n.includes('bandhan')) return 'Bandhan Bank';
  if (n.includes('axis')) return 'Axis Bank';
  if (n.includes('icici')) return 'ICICI Bank';
  if (n.includes('tata aig') || n.includes('tata')) return 'TATA AIG';
  if (n.includes('aditya birla') || n.includes('aditya')) return 'Aditya Birla Capital';
  if (n.includes('yes bank') || n.includes('yes')) return 'YES Bank';
  if (n.includes('suryoday')) return 'Suryoday Small Finance Bank';
  if (n.includes('hero')) return 'Hero Housing Finance';
  return rawName || 'Corporate Partner';
};

const getDateCategory = (dateString) => {
  if (!dateString) return 'older';
  const appDate = new Date(dateString);
  if (isNaN(appDate.getTime())) return 'older';

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const targetDate = new Date(appDate.getFullYear(), appDate.getMonth(), appDate.getDate());

  if (targetDate.getTime() === today.getTime()) return 'today';
  if (targetDate.getTime() === yesterday.getTime()) return 'yesterday';
  if (targetDate >= sevenDaysAgo && targetDate <= today) return 'last7';
  if (appDate.getFullYear() === now.getFullYear() && appDate.getMonth() === now.getMonth()) return 'thisMonth';
  return 'older';
};

const FILTER_BANKS = [
  { key: 'bandhan', label: 'Bandhan Bank', color: '#0284c7', border: '#0369a1', logo: require('../../assets/images/logos/bandhan_bank.png') },
  { key: 'aditya_birla', label: 'Aditya Birla Capital', color: '#b91c1c', border: '#dc2626', logo: require('../../assets/images/logos/aditya_birla.jpg') },
  { key: 'tata_aig', label: 'TATA AIG', color: '#1e3a8a', border: '#1e40af', logo: require('../../assets/images/logos/tata_aig.png') },
  { key: 'suryoday', label: 'Suryoday Small Finance Bank', color: '#c2410c', border: '#ea580c', logo: require('../../assets/images/logos/suryoday.webp') },
  { key: 'axis', label: 'Axis Bank', color: '#701a75', border: '#831843', logo: require('../../assets/images/logos/axis_bank.png') },
  { key: 'hdfc', label: 'HDFC Life', color: '#1d4ed8', border: '#2563eb', logo: require('../../assets/images/logos/Hdfc.jpg') },
  { key: 'mahindra_finance', label: 'Mahindra Finance', color: '#be123c', border: '#e11d48', logo: require('../../assets/images/logos/mahindra_finance.png') },
  { key: 'kotak', label: 'Kotak Mahindra Bank', color: '#002d62', border: '#1e3a8a', logo: require('../../assets/images/logos/kotak_bank.png') },
  { key: 'idfc', label: 'IDFC First Bank', color: '#881337', border: '#9f1239', logo: require('../../assets/images/logos/idfc_first_bank.png') },
  { key: 'hero', label: 'Hero Housing Finance', color: '#b91c1c', border: '#dc2626', logo: require('../../assets/images/logos/hero_housing_finance.webp') },
];

const doesAppMatchBank = (app, bankKey) => {
  if (!bankKey || bankKey === 'all') return true;
  const comp = String(app?.companyName || '').toLowerCase().trim();
  const title = String(app?.jobTitle || app?.title || '').toLowerCase().trim();
  const src = comp && !comp.includes('corporate') ? comp : `${comp} ${title}`;
  switch (bankKey) {
    case 'bandhan': return src.includes('bandhan');
    case 'aditya_birla': return src.includes('aditya') || src.includes('birla');
    case 'tata_aig': return src.includes('tata');
    case 'suryoday': return src.includes('suryoday');
    case 'axis': return src.includes('axis');
    case 'hdfc': return src.includes('hdfc');
    case 'mahindra_finance': return src.includes('mahindra') && !src.includes('kotak') && !src.includes('tech mahindra');
    case 'kotak': return src.includes('kotak');
    case 'idfc': return src.includes('idfc');
    case 'hero': return src.includes('hero');
    default: return true;
  }
};

export default function AdminApplicationsScreen({ currentUser, initialFilter = 'All' }) {
  const [applications, setApplications] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [hrs, setHrs] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const searchInputRef = useRef(null);
  const [statusFilter, setStatusFilter] = useState(
    initialFilter && String(initialFilter).toLowerCase() === 'all' ? 'All' : (initialFilter || 'All')
  );
  const [hrFilter, setHrFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all'); // 'all' | 'krishnagiri' | 'bengaluru' | 'agent'
  const [bankFilter, setBankFilter] = useState('all');
  const [bankPickerVisible, setBankPickerVisible] = useState(false);
  const [branchDrillMode, setBranchDrillMode] = useState(null); // null | 'branches' | 'hrs' | 'apps'
  const [selectedDrillHrLabel, setSelectedDrillHrLabel] = useState('');
  const [customStartDate, setCustomStartDate] = useState(null); // 'YYYY-MM-DD'
  const [customEndDate, setCustomEndDate] = useState(null); // 'YYYY-MM-DD'
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [calendarViewDate, setCalendarViewDate] = useState(() => new Date());
  const [calendarRangeMode, setCalendarRangeMode] = useState(false);

  // Modals
  const [statusPickerVisible, setStatusPickerVisible] = useState(false);
  const [groupedSheetPickerVisible, setGroupedSheetPickerVisible] = useState(false);
  const [hrPickerVisible, setHrPickerVisible] = useState(false);
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [interviewModalVisible, setInterviewModalVisible] = useState(false);
  const [manualModalVisible, setManualModalVisible] = useState(false);
  const [changeJobApp, setChangeJobApp] = useState(null);
  const [selectedApp, setSelectedApp] = useState(null);

  // Reassign HR Modal
  const [reassignModalVisible, setReassignModalVisible] = useState(false);
  const [reassignApp, setReassignApp] = useState(null);
  const [selectedNewHr, setSelectedNewHr] = useState('');
  const [savingReassign, setSavingReassign] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [appsData, jobsRes, hrsRes, agentsRes] = await Promise.all([
        applicationService.getAllApplications(),
        jobService.getJobs().catch(() => ({ jobs: [] })),
        hrService.getHrs().catch(() => ({ hrs: [] })),
        apiClient.get('/api/users/agents/all').then(r => r.data).catch(() => []),
      ]);

      setApplications(appsData || []);
      setJobs(jobsRes.jobs || (Array.isArray(jobsRes) ? jobsRes : []));
      setHrs(hrsRes.hrs || (Array.isArray(hrsRes) ? hrsRes : []));
      setAgents(Array.isArray(agentsRes) ? agentsRes : []);
    } catch (err) {
      console.error('Error fetching admin applications:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (initialFilter) {
      setStatusFilter(String(initialFilter).toLowerCase() === 'all' ? 'All' : initialFilter);
    }
  }, [initialFilter]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (branchDrillMode === 'apps') {
        setHrFilter('All');
        setBranchDrillMode('hrs');
        return true;
      }
      if (branchDrillMode === 'hrs') {
        setBranchFilter('all');
        setHrFilter('All');
        setBranchDrillMode('branches');
        return true;
      }
      if (branchDrillMode === 'branches') {
        setBranchFilter('all');
        setHrFilter('All');
        if (bankFilter !== 'all') {
          setBankFilter('all');
          setBranchDrillMode(null);
          setBankPickerVisible(true);
        } else {
          setBranchDrillMode(null);
        }
        return true;
      }
      if (bankPickerVisible) {
        setBankFilter('all');
        setBankPickerVisible(false);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [branchDrillMode, bankPickerVisible, bankFilter]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  // Valid applications
  const validApplications = useMemo(() => {
    return applications.filter(
      (app) => app.status !== 'Payment Pending' && app.status !== 'unpaid' && String(app.status || '').toLowerCase() !== 'enquiry' && !app.isEnquiry
    );
  }, [applications]);

  const isCandidateInBranch = (app, targetBranch, hrsList = []) => {
    if (!targetBranch || targetBranch.toLowerCase() === 'all') return true;
    const bLower = targetBranch.trim().toLowerCase();
    const isTargetBengaluru = bLower === 'bengaluru' || bLower === 'bangalore';

    const refCode = String(app.referredBy || '').trim().toLowerCase();
    const hr = (hrsList || []).find((h) => String(h.referralCode || '').trim().toLowerCase() === refCode);
    const hrBranch = String(hr?.branch || hr?.teamLeaderBranch || '').trim().toLowerCase();

    // 1. If referred by an HR who has a branch, the HR's branch is the STRICT authority
    if (hrBranch) {
      if (isTargetBengaluru) {
        return hrBranch.includes('bangalore') || hrBranch.includes('bengaluru');
      }
      return hrBranch.includes(bLower);
    }

    // 2. Direct application fallback (no HR): use candidate location / city
    const candLoc = String(
      app.candidateLocation || 
      app.location || 
      app.candidateDetails?.location || 
      app.candidateDetails?.city || 
      ''
    ).trim().toLowerCase();

    if (isTargetBengaluru) {
      return candLoc.includes('bangalore') || candLoc.includes('bengaluru');
    }

    return candLoc.includes(bLower);
  };

  // Helper to check if an application is from an Agent/Partner
  const isAgentApp = (app, agentsList = []) => {
    if (!app) return false;
    const ref = String(app.referredBy || '').trim().toUpperCase();
    if (ref.startsWith('AG-')) return true;
    if (app.referredByAgentCode || app.referringAgentCode) return true;
    if (agentsList && agentsList.some((a) => String(a.referralCode || '').trim().toUpperCase() === ref)) return true;
    return false;
  };

  // Agent applications total count
  const agentAppCount = useMemo(() => {
    return validApplications.filter((app) => isAgentApp(app, agents)).length;
  }, [validApplications, agents]);

  // Dynamic available branches
  const availableBranches = useMemo(() => {
    const branchMap = new Map();
    branchMap.set('krishnagiri', 'Krishnagiri');
    branchMap.set('bengaluru', 'Bengaluru');

    (hrs || []).forEach((h) => {
      const raw = (h.branch || '').trim();
      if (raw && !['head office', 'main', 'all', 'none', 'direct'].includes(raw.toLowerCase())) {
        const norm = raw.toLowerCase() === 'bangalore' ? 'bengaluru' : raw.toLowerCase();
        if (!branchMap.has(norm)) {
          branchMap.set(norm, raw.charAt(0).toUpperCase() + raw.slice(1));
        }
      }
    });

    return Array.from(branchMap.entries()).map(([key, label]) => ({ key, label }));
  }, [hrs]);

  // Branch application counts map
  const branchCountsMap = useMemo(() => {
    const map = { all: validApplications.length };
    availableBranches.forEach((b) => {
      map[b.key] = validApplications.filter((app) => isCandidateInBranch(app, b.key, hrs)).length;
    });
    return map;
  }, [validApplications, availableBranches, hrs]);

  // Applications scoped to branch / agent first (before bank filter)
  const branchOnlyApplications = useMemo(() => {
    if (branchFilter === 'all') return validApplications;
    if (branchFilter === 'agent') {
      return validApplications.filter((app) => isAgentApp(app, agents));
    }
    return validApplications.filter((app) => isCandidateInBranch(app, branchFilter, hrs));
  }, [validApplications, branchFilter, hrs, agents]);

  const doesAppMatchDateFilter = useCallback((app) => {
    const rawDate = app.appliedAt || app.createdAt;
    if (dateFilter === 'today') return getDateCategory(rawDate) === 'today';
    if (dateFilter === 'yesterday') return getDateCategory(rawDate) === 'yesterday';
    if (dateFilter === 'last7') {
      const cat = getDateCategory(rawDate);
      return cat === 'today' || cat === 'yesterday' || cat === 'last7';
    }
    if (dateFilter === 'thisMonth') {
      if (!rawDate) return false;
      const d = new Date(rawDate);
      if (isNaN(d.getTime())) return false;
      const now = new Date();
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }
    if (dateFilter === 'custom' && (customStartDate || customEndDate)) {
      return isInCustomDateRange(rawDate, customStartDate, customEndDate);
    }
    return true;
  }, [dateFilter, customStartDate, customEndDate]);

  // Applications scoped to branch / agent + active Date filter (powers Today/Yesterday counts on Bank cards)
  const branchAndDateOnlyApplications = useMemo(
    () => branchOnlyApplications.filter(doesAppMatchDateFilter),
    [branchOnlyApplications, doesAppMatchDateFilter]
  );

  const BRANCH_CARD_COLORS = [
    { color: '#1d4ed8', border: '#2563eb' },
    { color: '#0f766e', border: '#059669' },
    { color: '#6d28d9', border: '#7c3aed' },
    { color: '#b45309', border: '#d97706' },
    { color: '#be123c', border: '#e11d48' },
    { color: '#0284c7', border: '#0369a1' },
  ];

  const getBranchCardTheme = (branchKey, idx = 0) => {
    const k = String(branchKey || '').toLowerCase();
    if (k.includes('bengaluru') || k.includes('bangalore')) return BRANCH_CARD_COLORS[0];
    if (k.includes('krishnagiri')) return BRANCH_CARD_COLORS[1];
    if (k.includes('tirupattur')) return BRANCH_CARD_COLORS[2];
    return BRANCH_CARD_COLORS[idx % BRANCH_CARD_COLORS.length];
  };

  const getNameInitials = (name, fallback = 'HR') => {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return fallback;
  };

  const doesHrMatchBranch = (hr, targetBranch) => {
    if (!targetBranch || targetBranch === 'all') return true;
    const hb = String(hr?.branch || hr?.teamLeaderBranch || '').trim().toLowerCase();
    if (!hb) return false;
    const tb = String(targetBranch).trim().toLowerCase();
    if (tb === 'bengaluru' || tb === 'bangalore') {
      return hb.includes('bangalore') || hb.includes('bengaluru');
    }
    return hb.includes(tb);
  };

  const getBankLogoAsset = (companyName) => {
    const matched = FILTER_BANKS.find((b) =>
      doesAppMatchBank({ companyName: companyName || '', jobTitle: '' }, b.key)
    );
    return matched ? matched.logo : require('../../assets/images/logo.png');
  };

  const bankCountsMap = useMemo(() => {
    const map = { all: branchAndDateOnlyApplications.length };
    FILTER_BANKS.forEach((b) => {
      map[b.key] = branchAndDateOnlyApplications.filter((app) => doesAppMatchBank(app, b.key)).length;
    });
    return map;
  }, [branchAndDateOnlyApplications]);

  const inlineBankCountsMap = useMemo(() => {
    let basePool = branchAndDateOnlyApplications;
    if (branchDrillMode === 'apps' && hrFilter !== 'All') {
      basePool = branchAndDateOnlyApplications.filter((app) => {
        if (hrFilter === 'Direct') {
          return !app.referredBy || app.referredBy === 'Direct' || app.referredBy.trim() === '';
        }
        return String(app.referredBy || '').trim().toLowerCase() === hrFilter.trim().toLowerCase();
      });
    }
    const map = { all: basePool.length };
    FILTER_BANKS.forEach((b) => {
      map[b.key] = basePool.filter((app) => doesAppMatchBank(app, b.key)).length;
    });
    return map;
  }, [branchAndDateOnlyApplications, branchDrillMode, hrFilter]);

  // Bank + Branch + active Date scoped applications (ensures Branch & HR counts respect selected Bank!)
  const bankScopedDateApplications = useMemo(() => {
    if (bankFilter === 'all') return branchAndDateOnlyApplications;
    return branchAndDateOnlyApplications.filter((app) => doesAppMatchBank(app, bankFilter));
  }, [branchAndDateOnlyApplications, bankFilter]);

  const branchDrillCountsMap = useMemo(() => {
    const map = {};
    availableBranches.forEach((b) => {
      map[b.key] = bankScopedDateApplications.filter((app) => isCandidateInBranch(app, b.key, hrs)).length;
    });
    map.agent = bankScopedDateApplications.filter((app) => isAgentApp(app, agents)).length;
    return map;
  }, [availableBranches, bankScopedDateApplications, hrs, agents]);

  const branchDrillHrsList = useMemo(() => {
    if (!branchFilter || branchFilter === 'all') return [];
    if (branchFilter === 'agent') {
      const list = (agents || []).map((ag) => {
        const code = String(ag.referralCode || '').trim().toLowerCase();
        const count = bankScopedDateApplications.filter(
          (app) => String(app.referredBy || '').trim().toLowerCase() === code
        ).length;
        return {
          id: ag.id || ag._id || ag.referralCode,
          name: ag.name || ag.referralCode || 'Agent',
          referralCode: ag.referralCode || '',
          photo: ag.profilePhoto || ag.photo || '',
          count,
        };
      }).filter((item) => item.count > 0);
      return list.sort((a, b) => (b.count - a.count) || String(a.name).localeCompare(String(b.name)));
    }
    const matchingHrs = (hrs || []).filter((h) => doesHrMatchBranch(h, branchFilter));
    const list = matchingHrs.map((h) => {
      const code = String(h.referralCode || '').trim().toLowerCase();
      const count = bankScopedDateApplications.filter(
        (app) => String(app.referredBy || '').trim().toLowerCase() === code
      ).length;
      return {
        id: h.id || h._id || h.referralCode,
        name: h.name || h.referralCode || 'HR',
        referralCode: h.referralCode || '',
        photo: h.profilePhoto || h.photo || '',
        count,
      };
    });
    const directCount = bankScopedDateApplications.filter((app) => {
      const ref = String(app.referredBy || '').trim().toLowerCase();
      return !ref || ref === 'direct';
    }).length;
    if (directCount > 0) {
      list.push({
        id: 'direct',
        name: 'Direct (No HR)',
        referralCode: 'Direct',
        photo: '',
        count: directCount,
      });
    }
    return list.sort((a, b) => (b.count - a.count) || String(a.name).localeCompare(String(b.name)));
  }, [hrs, agents, branchFilter, bankScopedDateApplications]);

  const selectedBankInfo = useMemo(
    () => FILTER_BANKS.find((b) => b.key === bankFilter) || null,
    [bankFilter]
  );

  // Applications strictly scoped to selected branch / agent + selected bank (+ selected HR in drill mode)
  const branchScopedApplications = useMemo(() => {
    let list = branchOnlyApplications;
    if (bankFilter !== 'all') {
      list = list.filter((app) => doesAppMatchBank(app, bankFilter));
    }
    if (branchDrillMode === 'apps' && hrFilter !== 'All') {
      list = list.filter((app) => {
        if (hrFilter === 'Direct') {
          return !app.referredBy || app.referredBy === 'Direct' || app.referredBy.trim() === '';
        }
        return String(app.referredBy || '').trim().toLowerCase() === hrFilter.trim().toLowerCase();
      });
    }
    return list;
  }, [branchOnlyApplications, bankFilter, branchDrillMode, hrFilter]);

  const isDirectoryGridOpen = bankPickerVisible || branchDrillMode === 'branches' || branchDrillMode === 'hrs';

  // Dynamic application counts mapped by 'YYYY-MM-DD' for calendar badges
  const appCountsByDate = useMemo(() => {
    const map = {};
    branchScopedApplications.forEach((app) => {
      const raw = app.appliedAt || app.createdAt;
      if (!raw) return;
      const d = new Date(raw);
      if (isNaN(d.getTime())) return;
      const ymd = formatYMD(d);
      map[ymd] = (map[ymd] || 0) + 1;
    });
    return map;
  }, [branchScopedApplications]);

  // Count of applications matching current custom date range
  const customCount = useMemo(() => {
    if (!customStartDate && !customEndDate) return 0;
    return branchScopedApplications.filter((app) =>
      isInCustomDateRange(app.appliedAt || app.createdAt, customStartDate, customEndDate)
    ).length;
  }, [branchScopedApplications, customStartDate, customEndDate]);

  // Label to show on custom tab: e.g. "13 Nov" or "10 Nov - 14 Nov"
  const customDateLabel = useMemo(() => {
    if (!customStartDate && !customEndDate) return 'Custom';
    const fmt = (s) => {
      if (!s) return '';
      const parts = s.split('-');
      if (parts.length === 3) {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const mIdx = parseInt(parts[1], 10) - 1;
        return `${parseInt(parts[2], 10)} ${months[mIdx] || ''}`;
      }
      return s;
    };
    if (customStartDate && customEndDate) {
      if (customStartDate === customEndDate) return fmt(customStartDate);
      return `${fmt(customStartDate)} - ${fmt(customEndDate)}`;
    }
    return fmt(customStartDate || customEndDate);
  }, [customStartDate, customEndDate]);

  // Date counts for quick tabs (strictly scoped to the selected branch!)
  const dateCounts = useMemo(() => {
    const now = new Date();
    const counts = { all: branchScopedApplications.length, today: 0, yesterday: 0, last7: 0, thisMonth: 0, custom: customCount };
    branchScopedApplications.forEach((app) => {
      const rawDate = app.appliedAt || app.createdAt;
      const cat = getDateCategory(rawDate);
      if (cat === 'today') counts.today++;
      if (cat === 'yesterday') counts.yesterday++;
      if (cat === 'last7' || cat === 'today' || cat === 'yesterday') counts.last7++;
      if (rawDate) {
        const d = new Date(rawDate);
        if (!isNaN(d.getTime()) && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) {
          counts.thisMonth++;
        }
      }
    });
    return counts;
  }, [branchScopedApplications, customCount]);

  // Filtered applications
  const filteredApplications = useMemo(() => {
    return branchScopedApplications.filter((app) => {
      // 1. Date filter
      if (!doesAppMatchDateFilter(app)) return false;

      // 2. Status filter (matching Web categorization exactly)
      if (statusFilter && statusFilter.toLowerCase() !== 'all') {
        const s = String(app.status || '').toLowerCase().trim();
        const f = statusFilter.toLowerCase().trim();
        if (f === 'processing') {
          const procStatuses = ['applied', 'shortlisted', 'follow up', 'under review', 'hr screening', 'processing', 'pending'];
          if (!procStatuses.includes(s) || s.includes('interview') || isApplicationDocumentSubmitted(app)) return false;
        } else if (f === 'selected') {
          if (!isApplicationSelected(app)) return false;
        } else if (f === 'closed') {
          if (!isApplicationClosed(app)) return false;
        } else if (f === 'document submission' || f === 'document submitted' || f === 'document') {
          if (!isApplicationDocumentSubmitted(app)) return false;
        } else if (DOCUMENT_STAGE_STATUSES.some((st) => st.toLowerCase() === f)) {
          if (!matchesDocumentStage(app.status, f)) return false;
        } else if (f === 'rejected') {
          if (!s.includes('reject') && !s.includes('not interested')) return false;
        } else {
          if (s !== f && !s.includes(f)) return false;
        }
      }

      // 3. HR filter
      if (hrFilter !== 'All') {
        if (hrFilter === 'Direct') {
          if (app.referredBy && app.referredBy !== 'Direct' && app.referredBy.trim() !== '') return false;
        } else {
          if (String(app.referredBy || '').toLowerCase() !== hrFilter.toLowerCase()) return false;
        }
      }

      // 4. Search query
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase().trim();
        const candidateName = String(app.candidateName || app.candidateDetails?.name || '').toLowerCase();
        const mobile = String(app.candidateMobile || app.candidateDetails?.mobile || app.candidateDetails?.phone || '').toLowerCase();
        const email = String(app.candidateEmail || app.candidateDetails?.email || '').toLowerCase();
        const appId = String(app.applicationNumber || app.id || app._id || '').toLowerCase();
        const jobTitle = String(app.jobTitle || '').toLowerCase();
        const company = String(app.companyName || '').toLowerCase();
        const ref = String(app.referredBy || '').toLowerCase();

        return (
          candidateName.includes(q) ||
          mobile.includes(q) ||
          email.includes(q) ||
          appId.includes(q) ||
          jobTitle.includes(q) ||
          company.includes(q) ||
          ref.includes(q)
        );
      }

      return true;
    });
  }, [branchScopedApplications, dateFilter, customStartDate, customEndDate, statusFilter, hrFilter, searchTerm]);

  // Export CSV
  const handleExportCSV = async () => {
    try {
      if (filteredApplications.length === 0) {
        Alert.alert('Export CSV', 'No applications to export.');
        return;
      }

      const headers = 'App ID,Candidate Name,Mobile,Email,Job Title,Company,Status,HR Reference,Fee,Applied Date\n';
      const rows = filteredApplications
        .map((app) => {
          const name = (app.candidateName || app.candidateDetails?.name || '').replace(/,/g, ' ');
          const mobile = app.candidateMobile || app.candidateDetails?.mobile || '';
          const email = app.candidateEmail || app.candidateDetails?.email || '';
          const job = (app.jobTitle || '').replace(/,/g, ' ');
          const comp = (app.companyName || '').replace(/,/g, ' ');
          const status = app.status || 'Applied';
          const hr = app.referredBy || 'Direct';
          const fee = app.paymentAmount || 49;
          const date = app.appliedAt ? new Date(app.appliedAt).toLocaleDateString('en-IN') : '';
          return `${app.applicationNumber || app.id},${name},${mobile},${email},${job},${comp},${status},${hr},${fee},${date}`;
        })
        .join('\n');

      await Share.share({
        title: 'Candidate Applications CSV',
        message: headers + rows,
      });
    } catch (err) {
      Alert.alert('Export Error', err.message || 'Could not export CSV');
    }
  };

  // Extra Grouped Sheet Export (Branch -> Manipal/Cracket -> Bank -> S.NO, Name, Mobile, Job Title, Application No [Blank])
  const runGroupedSheetExport = async (tagFilter = 'all') => {
    try {
      setGroupedSheetPickerVisible(false);
      if (filteredApplications.length === 0) {
        Alert.alert('Grouped Sheet Export', 'No applications to export.');
        return;
      }

      const hrMap = new Map();
      (hrs || []).forEach((h) => {
        const c = String(h.referralCode || '').trim().toLowerCase();
        if (c) hrMap.set(c, h);
      });
      const agentMap = new Map();
      (agents || []).forEach((a) => {
        const c = String(a.referralCode || '').trim().toLowerCase();
        if (c) agentMap.set(c, a);
      });
      const jobMap = new Map();
      (jobs || []).forEach((j) => {
        if (j.id) jobMap.set(String(j.id).toLowerCase(), j);
      });

      const buildSheetText = (targetTag, keepBranch, useHrName) => {
        const sections = new Map();
        filteredApplications.forEach((app) => {
          const refLow = String(app.referredBy || '').trim().toLowerCase();
          const hr = refLow ? hrMap.get(refLow) : null;
          const ag = refLow ? agentMap.get(refLow) : null;
          const isAg = refLow.startsWith('ag-') || Boolean(ag);
          let brLabel = isAg
            ? 'Agent / Partners'
            : String(hr?.branch || hr?.teamLeaderBranch || app.candidateLocation || 'Other Branch').trim();
          const brLow = brLabel.toLowerCase();
          if (brLow === 'bangalore' || brLow === 'bengaluru') brLabel = 'Bengaluru branch';
          else if (!isAg && !brLow.endsWith('branch')) brLabel = `${brLabel} branch`;

          const matchedJob = app.jobId ? jobMap.get(String(app.jobId).toLowerCase()) : null;
          const rawTag = String(matchedJob?.adminProcessTag || app.adminProcessTag || '').trim();
          const tag =
            rawTag.toLowerCase() === 'manipal'
              ? 'Manipal'
              : rawTag.toLowerCase() === 'cracket' || rawTag.toLowerCase() === 'crackit'
              ? 'Cracket'
              : '';
          if (targetTag === 'Manipal' && tag !== 'Manipal') return;
          if (targetTag === 'Cracket' && tag !== 'Cracket') return;
          if (targetTag === 'other' && tag) return;

          const secTitle = (!keepBranch && (targetTag === 'Manipal' || targetTag === 'Cracket'))
            ? targetTag
            : (tag ? `${brLabel} (${tag})` : brLabel);
          const bankTitle = getNormalizedBankName(app.companyName || matchedJob?.companyName || 'Other Bank');
          const hrName = hr?.name
            ? (hr.referralCode ? `${hr.name} (${hr.referralCode})` : hr.name)
            : ag?.name
            ? (ag.referralCode ? `${ag.name} (${ag.referralCode})` : ag.name)
            : (app.referredBy || 'Direct');

          if (!sections.has(secTitle)) sections.set(secTitle, new Map());
          const bankMap = sections.get(secTitle);
          if (!bankMap.has(bankTitle)) bankMap.set(bankTitle, []);
          bankMap.get(bankTitle).push({
            name: app.candidateName || app.candidateDetails?.name || 'N/A',
            mobile: app.candidateMobile || app.candidateDetails?.mobile || 'N/A',
            jobTitle: app.jobTitle || matchedJob?.title || 'N/A',
            hrName,
            status: String(app.status || 'Applied').trim(),
          });
        });

        if (sections.size === 0) return null;

        const lines = [];
        const statusCountsMap = new Map();
        let totalRows = 0;
        const omitAppNo = Boolean(!useHrName && !keepBranch && targetTag === 'Cracket');
        const fifthColHeader = useHrName ? 'HR Name' : 'Application No';
        const padCols = omitAppNo ? ',,' : ',,,';
        const spacerLine = omitAppNo ? ',,,,' : ',,,,,';
        Array.from(sections.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .forEach(([secTitle, bankMap]) => {
            lines.push(`,,${secTitle}${padCols}`);
            Array.from(bankMap.entries())
              .sort((a, b) => a[0].localeCompare(b[0]))
              .forEach(([bankTitle, rows]) => {
                lines.push(`,,${bankTitle}${padCols}`);
                lines.push(omitAppNo ? 'S.NO,Name,Mobile,Job Title,Status' : `S.NO,Name,Mobile,Job Title,${fifthColHeader},Status`);
                rows.forEach((r, idx) => {
                  totalRows += 1;
                  const stLabel = r.status || 'Applied';
                  statusCountsMap.set(stLabel, (statusCountsMap.get(stLabel) || 0) + 1);
                  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
                  if (omitAppNo) {
                    lines.push(`${idx + 1},${esc(r.name)},${esc(r.mobile)},${esc(r.jobTitle)},${esc(stLabel)}`);
                  } else {
                    const fifthVal = useHrName ? esc(r.hrName) : '""';
                    lines.push(`${idx + 1},${esc(r.name)},${esc(r.mobile)},${esc(r.jobTitle)},${fifthVal},${esc(stLabel)}`);
                  }
                });
                lines.push(spacerLine);
              });
          });

        if (statusCountsMap.size > 0) {
          lines.push(`Status Breakdown Summary (Total: ${totalRows})${spacerLine}`);
          lines.push('S.NO,Status,Count');
          Array.from(statusCountsMap.entries())
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
            .forEach(([st, cnt], i) => {
              const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
              lines.push(`${i + 1},${esc(st)},${cnt}`);
            });
          lines.push(spacerLine);
        }

        // Branch-Wise Bank & Job Breakdown Summary
        const sortedSecs = Array.from(sections.entries()).sort((a, b) => a[0].localeCompare(b[0]));
        if (sortedSecs.length > 0) {
          lines.push(`Branch-Wise Bank & Job Breakdown (Total: ${totalRows})${spacerLine}`);
          sortedSecs.forEach(([secTitle, bankMap]) => {
            let brTotal = 0;
            const bankBlocks = [];
            Array.from(bankMap.entries())
              .sort((a, b) => a[0].localeCompare(b[0]))
              .forEach(([bankTitle, rows]) => {
                const jobMap = new Map();
                rows.forEach((r) => {
                  const jt = String(r.jobTitle || 'N/A').trim() || 'N/A';
                  jobMap.set(jt, (jobMap.get(jt) || 0) + 1);
                  brTotal += 1;
                });
                bankBlocks.push({ bankTitle, bankTotal: rows.length, jobs: Array.from(jobMap.entries()).sort((a, b) => b[1] - a[1]) });
              });
            lines.push(`${secTitle} (Total: ${brTotal})`);
            lines.push('S.NO,Bank Name,Job Title,Count');
            let n = 0;
            bankBlocks.forEach((b) => {
              b.jobs.forEach(([jt, cnt]) => {
                n += 1;
                const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
                lines.push(`${n},${esc(`${b.bankTitle} (${b.bankTotal})`)},${esc(jt)},${cnt}`);
              });
            });
            lines.push(`,,Branch Total,${brTotal}`);
            lines.push(spacerLine);
          });
        }

        return lines.join('\n');
      };

      if (tagFilter === 'all') {
        const targets = ['Manipal', 'Cracket', 'other']
          .map((t) => ({ tag: t, label: t === 'other' ? 'Other' : t, message: buildSheetText(t, true, true) }))
          .filter((item) => Boolean(item.message));

        if (!targets.length) {
          Alert.alert('Grouped Sheet Export', 'No candidates in current filter.');
          return;
        }

        for (const item of targets) {
          await Share.share({
            title: `Branch-Wise ${item.label} Sheet (HR Name / Status)`,
            message: item.message,
          });
        }
        return;
      }

      const msg = buildSheetText(tagFilter, false, false);
      if (!msg) {
        Alert.alert('Grouped Sheet Export', `No ${tagFilter} candidates in current filter.`);
        return;
      }

      await Share.share({
        title: tagFilter === 'Cracket'
          ? 'Cracket Sheet (Bank / Status)'
          : `${tagFilter} Sheet (Bank / Application No / Status)`,
        message: msg,
      });
    } catch (err) {
      Alert.alert('Export Error', err.message || 'Could not export grouped sheet');
    }
  };

  // Reassign HR handler
  const handleOpenReassignModal = (app) => {
    setReassignApp(app);
    setSelectedNewHr(app.referredBy || '');
    setReassignModalVisible(true);
  };

  const handleSaveReassign = async () => {
    if (!reassignApp) return;
    setSavingReassign(true);
    try {
      await applicationService.updateReference(reassignApp.id || reassignApp._id, selectedNewHr || null);
      Alert.alert('HR Reference Updated', `Application successfully reassigned to ${selectedNewHr || 'Direct'}.`);
      setReassignModalVisible(false);
      setReassignApp(null);
      loadData();
    } catch (err) {
      Alert.alert('Reassign Error', err.message || 'Failed to update HR reference');
    } finally {
      setSavingReassign(false);
    }
  };

  // Delete Application
  const handleDeleteApp = (app) => {
    const candidateName = app.candidateName || app.candidateDetails?.name || 'this candidate';
    Alert.alert(
      'Delete Application',
      `Are you sure you want to delete the application for ${candidateName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await applicationService.deleteApplication(app.id || app._id);
              Alert.alert('Deleted', 'Application removed successfully.');
              loadData();
            } catch (err) {
              Alert.alert('Delete Error', err.message || 'Failed to delete application.');
            }
          },
        },
      ]
    );
  };

  const handleUpdateStatusSuccess = async (appId, newStatus, adminNotes) => {
    await applicationService.updateApplicationStatus(appId, newStatus, adminNotes);
    loadData();
  };

  const renderDateFilterSection = () => (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dateTabsRow}
      >
        <TouchableOpacity
          style={[styles.dateTab, dateFilter === 'all' && styles.dateTabActive]}
          onPress={() => setDateFilter('all')}
          activeOpacity={0.7}
        >
          <Text style={[styles.dateTabText, dateFilter === 'all' && styles.dateTabTextActive]}>
            All ({dateCounts.all})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.dateTab, dateFilter === 'today' && styles.dateTabActive]}
          onPress={() => setDateFilter('today')}
          activeOpacity={0.7}
        >
          <Text style={[styles.dateTabText, dateFilter === 'today' && styles.dateTabTextActive]}>
            Today ({dateCounts.today})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.dateTab, dateFilter === 'yesterday' && styles.dateTabActiveYesterday]}
          onPress={() => setDateFilter('yesterday')}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.dateTabText,
              dateFilter === 'yesterday' && styles.dateTabTextActiveYesterday,
            ]}
          >
            Yesterday ({dateCounts.yesterday})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.dateTab, dateFilter === 'last7' && styles.dateTabActive]}
          onPress={() => setDateFilter('last7')}
          activeOpacity={0.7}
        >
          <Text style={[styles.dateTabText, dateFilter === 'last7' && styles.dateTabTextActive]}>
            Last 7D ({dateCounts.last7})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.dateTab, dateFilter === 'thisMonth' && styles.dateTabActive]}
          onPress={() => setDateFilter('thisMonth')}
          activeOpacity={0.7}
        >
          <Text style={[styles.dateTabText, dateFilter === 'thisMonth' && styles.dateTabTextActive]}>
            This Month ({dateCounts.thisMonth})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.dateTab, dateFilter === 'custom' && styles.dateTabActiveCustom]}
          onPress={() => {
            setDateFilter('custom');
            setCalendarVisible(true);
          }}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.dateTabText,
              dateFilter === 'custom' && styles.dateTabTextActiveCustom,
            ]}
          >
            📑 Custom Range {customStartDate || customEndDate ? `(${dateCounts.custom})` : ''}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {dateFilter === 'custom' && (
        <View style={styles.customRangeCard}>
          <View style={styles.customRangeRow}>
            <TouchableOpacity
              style={styles.customDateBox}
              onPress={() => setCalendarVisible(true)}
              activeOpacity={0.8}
            >
              <Text style={styles.customDateBoxLabel}>From Date</Text>
              <Text style={styles.customDateBoxVal}>
                {customStartDate || 'YYYY-MM-DD'} 📅
              </Text>
            </TouchableOpacity>

            <Text style={styles.customRangeArrow}>➔</Text>

            <TouchableOpacity
              style={styles.customDateBox}
              onPress={() => setCalendarVisible(true)}
              activeOpacity={0.8}
            >
              <Text style={styles.customDateBoxLabel}>To Date</Text>
              <Text style={styles.customDateBoxVal}>
                {customEndDate || 'YYYY-MM-DD'} 📅
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.customRangeInfoRow}>
            <Text style={styles.customRangeInfoText}>
              Total in Range: <Text style={styles.customRangeInfoBold}>{dateCounts.custom} applications</Text>
            </Text>
            {(customStartDate || customEndDate) && (
              <TouchableOpacity
                onPress={() => {
                  setCustomStartDate(null);
                  setCustomEndDate(null);
                  setDateFilter('all');
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.customRangeClearText}>Clear Filter ✕</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}
    </>
  );

  const renderInlineBankFilterBar = () => {
    const sortedBanks = [...FILTER_BANKS].sort((a, b) => {
      const ca = inlineBankCountsMap[a.key] || 0;
      const cb = inlineBankCountsMap[b.key] || 0;
      const aActive = bankFilter === a.key ? 1 : 0;
      const bActive = bankFilter === b.key ? 1 : 0;
      if (aActive !== bActive) return bActive - aActive;
      const aPos = ca > 0 ? 1 : 0;
      const bPos = cb > 0 ? 1 : 0;
      if (aPos !== bPos) return bPos - aPos;
      return 0;
    });
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 7,
          paddingTop: 2,
          paddingBottom: 6,
        }}
      >
        <TouchableOpacity
          onPress={() => setBankFilter('all')}
          activeOpacity={0.75}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
            paddingHorizontal: 11,
            paddingVertical: 6,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: bankFilter === 'all' ? '#0f766e' : '#cbd5e1',
            backgroundColor: bankFilter === 'all' ? '#0f766e' : '#f8fafc',
          }}
        >
          <Text
            style={{
              fontSize: 11.5,
              fontWeight: '800',
              color: bankFilter === 'all' ? '#ffffff' : '#0f172a',
            }}
          >
            🏦 All Banks ({inlineBankCountsMap.all || 0})
          </Text>
        </TouchableOpacity>
        {sortedBanks.map((bank) => {
          const cnt = inlineBankCountsMap[bank.key] || 0;
          const isSelected = bankFilter === bank.key;
          return (
            <TouchableOpacity
              key={bank.key}
              onPress={() => setBankFilter(isSelected ? 'all' : bank.key)}
              activeOpacity={0.75}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: isSelected ? bank.color : '#e2e8f0',
                backgroundColor: isSelected ? bank.color : '#ffffff',
                opacity: !isSelected && cnt === 0 ? 0.55 : 1,
              }}
            >
              <View
                style={{
                  width: 17,
                  height: 17,
                  borderRadius: 4,
                  backgroundColor: '#ffffff',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                }}
              >
                <Image source={bank.logo} style={{ width: 15, height: 15 }} resizeMode="contain" />
              </View>
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: '700',
                  color: isSelected ? '#ffffff' : '#334155',
                }}
              >
                {bank.label} ({cnt})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    );
  };

  // Render Header (Matching Website Screenshot)
  const renderListHeader = () => (
    <View style={styles.headerWrapper}>
      {/* 1. Header Title & Actions (Applications + Count Badge + CSV + Add) */}
      <View style={styles.topHeader}>
        <View style={styles.titleRow}>
          <Text style={styles.screenTitle}>Applications</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{filteredApplications.length}</Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.csvBtn}
            onPress={handleExportCSV}
            activeOpacity={0.8}
          >
            <Text style={styles.csvBtnIcon}>📥</Text>
            <Text style={styles.csvBtnText}>CSV</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.csvBtn, { backgroundColor: '#ecfdf5', borderColor: '#6ee7b7' }]}
            onPress={() => setGroupedSheetPickerVisible(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.csvBtnIcon}>📊</Text>
            <Text style={[styles.csvBtnText, { color: '#047857' }]}>Sheet</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => setManualModalVisible(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.addBtnIcon}>➕</Text>
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 2. Quick Date Tabs (All, Today, Yesterday, Last 7D, This Month, Custom) */}
      {renderDateFilterSection()}
      {branchDrillMode === 'apps' && renderInlineBankFilterBar()}

      {/* 3. Search Bar — REMOVED from here, rendered as fixed sibling above FlatList */}

      {/* 4. Two Compact Dropdowns: Status & HR */}
      <View style={styles.dropdownsGrid}>
        <TouchableOpacity
          style={styles.dropdownBtn}
          onPress={() => setStatusPickerVisible(true)}
          activeOpacity={0.8}
        >
          <Text style={styles.dropdownBtnText} numberOfLines={1}>
            Status: {statusFilter}
          </Text>
          <Text style={styles.dropdownChevron}>⌄</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dropdownBtn}
          onPress={() => setHrPickerVisible(true)}
          activeOpacity={0.8}
        >
          <Text style={styles.dropdownBtnText} numberOfLines={1}>
            HR: {hrFilter === 'All' ? 'All' : hrFilter}
          </Text>
          <Text style={styles.dropdownChevron}>⌄</Text>
        </TouchableOpacity>
      </View>

      {/* Document Submitted Hierarchy Stages Quick Filter (Shown when Document Submission or sub-stage active) */}
      {(String(statusFilter || '').toLowerCase().includes('document') ||
        DOCUMENT_STAGE_STATUSES.some((st) => st.toLowerCase() === String(statusFilter || '').toLowerCase().trim())) && (
        <View style={styles.docSubFilterBox}>
          <TouchableOpacity
            style={[
              styles.docParentPill,
              String(statusFilter || '').toLowerCase().includes('document') && styles.docParentPillActive,
            ]}
            onPress={() => setStatusFilter('Document Submission')}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.docParentPillText,
                String(statusFilter || '').toLowerCase().includes('document') && { color: '#ffffff' },
              ]}
            >
              📄 Document Submitted ({branchScopedApplications.filter((a) => isApplicationDocumentSubmitted(a)).length})
            </Text>
          </TouchableOpacity>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 6 }}>
            {DOCUMENT_STAGE_STATUSES.map((st) => {
              const active = String(statusFilter || '').toLowerCase().trim() === st.toLowerCase();
              const cnt = branchScopedApplications.filter((a) => matchesDocumentStage(a.status, st)).length;
              return (
                <TouchableOpacity
                  key={st}
                  style={[styles.docChildChip, active && styles.docChildChipActive]}
                  onPress={() => setStatusFilter(st)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.docChildChipText, active && { color: '#ffffff' }]}>
                    {st} ({cnt})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}
    </View>
  );

  const hrsMap = useMemo(() => {
    const map = {};
    (hrs || []).forEach((h) => {
      if (h.referralCode) map[h.referralCode] = h;
    });
    return map;
  }, [hrs]);

  const agentsMap = useMemo(() => {
    const map = {};
    (agents || []).forEach((a) => {
      if (a.referralCode) map[a.referralCode] = a;
    });
    return map;
  }, [agents]);

  // Compact 2-Column Grid Candidate Card (Shown after drilling Branch -> HR)
  const renderGridItem = ({ item: app }) => {
    const cardBg = getBankCardBg(app.companyName);
    const bankName = getNormalizedBankName(app.companyName);
    const candidateName = app.candidateName || app.candidateDetails?.name || 'Candidate';
    const appNumber = app.applicationNumber || `#APP-${String(app.id || app._id).slice(-5)}`;
    const candidateMobile = app.candidateMobile || app.candidateDetails?.mobile || app.candidateDetails?.phone;
    const paymentAmt = Number(app.paymentAmount) || 49;

    return (
      <View
        style={{
          flex: 1,
          maxWidth: '48.5%',
          backgroundColor: cardBg,
          borderRadius: 16,
          padding: 11,
          marginBottom: 10,
          borderWidth: 1.2,
          borderColor: 'rgba(255,255,255,0.22)',
          justifyContent: 'space-between',
          minHeight: 196,
          elevation: 3,
        }}
      >
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 7 }}>
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 7,
                backgroundColor: '#ffffff',
                padding: 3,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Image source={getBankLogoAsset(app.companyName)} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
            </View>
            <View style={{ backgroundColor: 'rgba(255,255,255,0.22)', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10, maxWidth: '68%' }}>
              <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#ffffff' }} numberOfLines={1}>
                {app.status || 'Applied'}
              </Text>
            </View>
          </View>

          <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#ffffff', lineHeight: 17 }} numberOfLines={2}>
            {candidateName}
          </Text>
          <Text style={{ fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.9)', marginTop: 3 }} numberOfLines={1}>
            {bankName}
          </Text>
          <Text style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.8)' }} numberOfLines={1}>
            {app.jobTitle || 'Role'}
          </Text>
        </View>

        <View style={{ gap: 5, marginTop: 8 }}>
          {(() => {
            const rawDt = app.appliedAt || app.createdAt;
            if (!rawDt) return null;
            const dt = new Date(rawDt);
            if (isNaN(dt.getTime())) return null;
            const dtStr = dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
            const tmStr = dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
            return (
              <Text style={{ fontSize: 10, fontWeight: '700', color: 'rgba(255,255,255,0.92)' }} numberOfLines={1}>
                📅 {dtStr} • {tmStr}
              </Text>
            );
          })()}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 10, fontWeight: '700', color: 'rgba(255,255,255,0.85)' }} numberOfLines={1}>
              #{appNumber}
            </Text>
            <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#fef08a' }}>
              ₹{paymentAmt}
            </Text>
          </View>

          {candidateMobile ? (
            <TouchableOpacity
              onPress={() => Linking.openURL(`tel:${candidateMobile}`)}
              activeOpacity={0.75}
              style={{
                backgroundColor: 'rgba(255,255,255,0.2)',
                borderRadius: 7,
                paddingVertical: 4,
                paddingHorizontal: 6,
                alignItems: 'center',
              }}
            >
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#ffffff' }} numberOfLines={1}>
                📱 {candidateMobile}
              </Text>
            </TouchableOpacity>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 5, marginTop: 2 }}>
            <TouchableOpacity
              onPress={() => {
                setSelectedApp(app);
                setStatusModalVisible(true);
              }}
              activeOpacity={0.8}
              style={{
                flex: 1,
                backgroundColor: '#ffffff',
                borderRadius: 7,
                paddingVertical: 6,
                alignItems: 'center',
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#0f172a' }}>Update</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setSelectedApp(app);
                setInterviewModalVisible(true);
              }}
              activeOpacity={0.8}
              style={{
                backgroundColor: 'rgba(255,255,255,0.22)',
                borderRadius: 7,
                paddingVertical: 6,
                paddingHorizontal: 9,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#ffffff' }}>📅</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  // Render Candidate Application Card (Matching Website Screenshot)
  const renderItem = ({ item: app }) => {
    const cardBg = getBankCardBg(app.companyName);
    const bankName = getNormalizedBankName(app.companyName);
    const candidateName = app.candidateName || app.candidateDetails?.name || 'Candidate';
    const appNumber = app.applicationNumber || `#APP-${String(app.id || app._id).slice(-6)}`;
    const candidateMobile = app.candidateMobile || app.candidateDetails?.mobile || app.candidateDetails?.phone;
    const candidateEmail = app.candidateEmail || app.candidateDetails?.email;
    const candidateDob = app.candidateDob || app.dob || app.candidateDetails?.dob || app.candidateQualification;
    const candidateLocation = app.candidateLocation || app.candidateDetails?.location || app.candidateDetails?.city;
    const candidateExp = app.candidateExperience || app.candidateDetails?.experience || 'Fresher';
    const hrObj = hrsMap[app.referredBy];
    const agObj = agentsMap[app.referredBy];
    const isPartner = Boolean(agObj || app.isPartnerReferral || app.partnerName || (app.referredBy && String(app.referredBy).toUpperCase().startsWith('AG-')));
    const parentHrOfAgent = agObj && agObj.parentHrId ? (hrs.find(h => String(h.id || h._id) === String(agObj.parentHrId))) : null;
    const parentHrName = parentHrOfAgent ? parentHrOfAgent.name : (app.referringHrName && app.referringHrName !== app.referredBy && app.referringHrName !== 'Direct' ? app.referringHrName : null);
    const displayLabel = !app.referredBy || app.referredBy === 'Direct' ? '' : (isPartner ? 'Partner: ' : 'HR: ');
    const partnerDisplayName = agObj ? agObj.name : (app.partnerName || 'Unknown Partner');
    const hrName = isPartner
      ? partnerDisplayName
      : (hrObj ? hrObj.name : (app.referringHrName || app.hrName || app.referredBy || 'Direct'));
    const paymentAmt = Number(app.paymentAmount) || 49;
    const incentiveAmt = Number(app.incentiveAmount) || (app.referredBy ? 200 : 0);

    const formattedDate = app.appliedAt
      ? new Date(app.appliedAt).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '30 Oct 2026';

    const formattedTime = app.appliedAt
      ? new Date(app.appliedAt).toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        })
      : '09:50 pm';

    return (
      <View style={[styles.candidateCard, { backgroundColor: cardBg }]}>
        {/* Glow circle overlay */}
        <View style={styles.cardGlowCircle} />

        {/* 1. Top Row: Candidate Name + Bank Badge + Status Badge */}
        <View style={styles.cardHeaderRow}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={styles.cardCandidateName}>{candidateName}</Text>
            <View style={styles.cardRoleRow}>
              <Text style={styles.cardJobTitle} numberOfLines={1}>
                {app.jobTitle || 'Assistance Manager'}
              </Text>
              <View style={styles.cardBankBadge}>
                <Text style={styles.cardBankBadgeText}>🏛️ {bankName}</Text>
              </View>
            </View>
          </View>

          <View style={{ alignItems: 'flex-end' }}>
            {isCandidateSelected(app.status) ? (
              <FicClosedSeal app={app} />
            ) : (
              <View style={styles.cardStatusBadge}>
                <Text style={styles.cardStatusBadgeDot}>●</Text>
                <Text style={styles.cardStatusBadgeText}>{app.status || 'Applied'}</Text>
              </View>
            )}
            {app.hasMultipleHrApplications ? (
              <View style={{ marginTop: 4, backgroundColor: '#fef3c7', borderWidth: 1, borderColor: '#fcd34d', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                <Text style={{ fontSize: 10, fontWeight: '800', color: '#92400e' }}>
                  👑 Owner: {app.ownerHrName || app.ownerHrCode}{Array.isArray(app.multiHrNames) && app.multiHrNames.length > 1 ? ` (${app.multiHrNames.length} HRs)` : ''}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* 2. Meta Line: Job Number on Left, Date & Time on Right */}
        <View style={styles.cardMetaRow}>
          <Text style={styles.cardJobNumber}>#{appNumber}</Text>
          <Text style={styles.cardDateTime}>
            {formattedDate} • 🕒 {formattedTime}
          </Text>
        </View>

        {/* 3. Detail Tag Grid: Mobile, Email, Experience, City, DOB */}
        <View style={styles.cardPillsGrid}>
          {candidateMobile ? (
            <TouchableOpacity
              style={styles.cardPill}
              onPress={() => Linking.openURL(`tel:${candidateMobile}`)}
              activeOpacity={0.7}
            >
              <Text style={styles.cardPillText}>📱 {candidateMobile}</Text>
            </TouchableOpacity>
          ) : null}

          {candidateEmail ? (
            <TouchableOpacity
              style={styles.cardPill}
              onPress={() => Linking.openURL(`mailto:${candidateEmail}`)}
              activeOpacity={0.7}
            >
              <Text style={styles.cardPillText}>
                ✉️ {candidateEmail}
              </Text>
            </TouchableOpacity>
          ) : null}

          <View style={styles.cardPill}>
            <Text style={styles.cardPillText}>🎒 {candidateExp}</Text>
          </View>

          {candidateLocation ? (
            <View style={styles.cardPill}>
              <Text style={styles.cardPillText}>📍 {candidateLocation}</Text>
            </View>
          ) : null}

          {candidateDob ? (
            <View style={styles.cardPill}>
              <Text style={styles.cardPillText}>🎂 {candidateDob}</Text>
            </View>
          ) : null}

          {app.candidateResumeUrl ? (
            <TouchableOpacity
              style={styles.cardPill}
              onPress={() => Linking.openURL(app.candidateResumeUrl)}
              activeOpacity={0.7}
            >
              <Text style={styles.cardPillText}>📄 Resume</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* 4. HR Reference & Fee Bar */}
        <View style={styles.cardHrFeeBar}>
          <TouchableOpacity
            style={[styles.hrRefWrap, isPartner && { flexDirection: 'column', alignItems: 'flex-start' }]}
            onPress={() => handleOpenReassignModal(app)}
            activeOpacity={0.7}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.hrRefLabel}>{displayLabel}</Text>
              <Text style={styles.hrRefName}>{hrName}</Text>
              <Text style={styles.hrRefEditIcon}> ✎</Text>
            </View>
            {isPartner && parentHrName ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                <Text style={{ fontSize: 11, color: '#fde047', fontWeight: '800' }}>
                  HR: {parentHrName}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>

          <View style={styles.feeWrap}>
            <Text style={styles.feeLabel}>Fee: </Text>
            <Text style={styles.feeValue}>₹{paymentAmt}</Text>
            {incentiveAmt > 0 ? (
              <Text style={styles.feeIncentive}> (Inc: ₹{incentiveAmt})</Text>
            ) : null}
          </View>
        </View>

        {/* 5. Action Buttons (Bottom Row) */}
        <View style={styles.cardActionRow}>
          <TouchableOpacity
            style={styles.updateStatusBtn}
            onPress={() => {
              setSelectedApp(app);
              setStatusModalVisible(true);
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.updateStatusBtnText}>Update Status</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.changeJobBtn}
            onPress={() => setChangeJobApp(app)}
            activeOpacity={0.8}
          >
            <Text style={styles.changeJobBtnText}>💼 Job</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.interviewBtn}
            onPress={() => {
              setSelectedApp(app);
              setInterviewModalVisible(true);
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.interviewBtnText}>📅 Interview</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={() => handleDeleteApp(app)}
            activeOpacity={0.8}
          >
            <Text style={styles.deleteBtnText}>🗑️</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const handleDateCellPress = (ymd) => {
    if (!calendarRangeMode) {
      setCustomStartDate(ymd);
      setCustomEndDate(ymd);
      setDateFilter('custom');
    } else {
      if (!customStartDate || (customStartDate && customEndDate)) {
        setCustomStartDate(ymd);
        setCustomEndDate(null);
      } else {
        if (ymd < customStartDate) {
          setCustomEndDate(customStartDate);
          setCustomStartDate(ymd);
        } else {
          setCustomEndDate(ymd);
        }
        setDateFilter('custom');
      }
    }
  };

  const selectQuickPreset = (type) => {
    const now = new Date();
    if (type === 'today') {
      const ymd = formatYMD(now);
      setCustomStartDate(ymd);
      setCustomEndDate(ymd);
      setCalendarViewDate(now);
      setDateFilter('custom');
    } else if (type === 'yesterday') {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      const ymd = formatYMD(y);
      setCustomStartDate(ymd);
      setCustomEndDate(ymd);
      setCalendarViewDate(y);
      setDateFilter('custom');
    } else if (type === 'last7') {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      setCustomStartDate(formatYMD(start));
      setCustomEndDate(formatYMD(now));
      setCalendarViewDate(now);
      setDateFilter('custom');
    } else if (type === 'thisMonth') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      setCustomStartDate(formatYMD(start));
      setCustomEndDate(formatYMD(end));
      setCalendarViewDate(now);
      setDateFilter('custom');
    }
  };

  const renderCalendarDays = () => {
    const year = calendarViewDate.getFullYear();
    const month = calendarViewDate.getMonth();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const firstDayIndex = new Date(year, month, 1).getDay();

    const cells = [];
    for (let i = 0; i < firstDayIndex; i++) {
      cells.push(<View key={`empty-${i}`} style={styles.dayCellEmpty} />);
    }

    const todayYMD = formatYMD(new Date());

    for (let d = 1; d <= totalDays; d++) {
      const ymd = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const count = appCountsByDate[ymd] || 0;
      const isToday = ymd === todayYMD;

      let isSelected = false;
      let isInRange = false;
      if (customStartDate && customEndDate) {
        if (ymd === customStartDate || ymd === customEndDate) {
          isSelected = true;
        } else if (ymd > customStartDate && ymd < customEndDate) {
          isInRange = true;
        }
      } else if (customStartDate && ymd === customStartDate) {
        isSelected = true;
      }

      cells.push(
        <TouchableOpacity
          key={`day-${d}`}
          style={[
            styles.dayCell,
            isToday && styles.dayCellToday,
            isInRange && styles.dayCellInRange,
            isSelected && styles.dayCellSelected,
          ]}
          onPress={() => handleDateCellPress(ymd)}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.dayCellText,
              isToday && styles.dayCellTextToday,
              isSelected && styles.dayCellTextSelected,
              isInRange && styles.dayCellTextInRange,
            ]}
          >
            {d}
          </Text>
          {count > 0 && (
            <View style={[styles.dayCountBadge, isSelected && styles.dayCountBadgeSelected]}>
              <Text style={[styles.dayCountText, isSelected && styles.dayCountTextSelected]}>
                {count > 99 ? '99+' : count}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      );
    }
    return cells;
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Loading Applications...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Location / Branch Filter Pills (Dynamic from DB) */}
      <View style={{ backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.branchTabsRow}
        >
          <TouchableOpacity
            style={[styles.branchTab, branchFilter === 'all' && !isDirectoryGridOpen && branchDrillMode !== 'apps' && bankFilter === 'all' && styles.branchTabActiveAll]}
            onPress={() => {
              setBranchFilter('all');
              setBankFilter('all');
              setHrFilter('All');
              setBankPickerVisible(false);
              setBranchDrillMode(null);
            }}
            activeOpacity={0.7}
          >
            <Text style={[styles.branchTabText, branchFilter === 'all' && !isDirectoryGridOpen && branchDrillMode !== 'apps' && bankFilter === 'all' && styles.branchTabTextActive]}>
              All ({validApplications.length})
            </Text>
          </TouchableOpacity>

          {availableBranches.map((b) => {
            const isActive = branchFilter === b.key && !isDirectoryGridOpen && branchDrillMode !== 'apps' && bankFilter === 'all';
            const count = branchCountsMap[b.key] || 0;
            return (
              <TouchableOpacity
                key={b.key}
                style={[styles.branchTab, isActive && styles.branchTabActiveBranch]}
                onPress={() => {
                  setBranchFilter(b.key);
                  setBankFilter('all');
                  setHrFilter('All');
                  setBankPickerVisible(false);
                  setBranchDrillMode(null);
                }}
                activeOpacity={0.7}
              >
                <Text style={[styles.branchTabText, isActive && styles.branchTabTextActive]}>
                  📍 {b.label} ({count})
                </Text>
              </TouchableOpacity>
            );
          })}

          <TouchableOpacity
            style={[styles.branchTab, branchFilter === 'agent' && !isDirectoryGridOpen && branchDrillMode !== 'apps' && bankFilter === 'all' && styles.branchTabActiveAgent]}
            onPress={() => {
              setBranchFilter('agent');
              setBankFilter('all');
              setHrFilter('All');
              setBankPickerVisible(false);
              setBranchDrillMode(null);
            }}
            activeOpacity={0.7}
          >
            <Text style={[styles.branchTabText, branchFilter === 'agent' && !isDirectoryGridOpen && branchDrillMode !== 'apps' && bankFilter === 'all' && styles.branchTabTextActive]}>
              🤝 Agent ({agentAppCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.branchTab,
              branchDrillMode && bankFilter === 'all' && styles.branchTabActiveBranch,
            ]}
            onPress={() => {
              setBranchFilter('all');
              setBankFilter('all');
              setHrFilter('All');
              setBankPickerVisible(false);
              setBranchDrillMode('branches');
            }}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.branchTabText,
                branchDrillMode && bankFilter === 'all' && styles.branchTabTextActive,
              ]}
            >
              👥 HRs
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.branchTab,
              (bankFilter !== 'all' || bankPickerVisible) && styles.branchTabActiveBank,
            ]}
            onPress={() => {
              setBranchFilter('all');
              setBankFilter('all');
              setHrFilter('All');
              setBranchDrillMode(null);
              setBankPickerVisible(true);
            }}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.branchTabText,
                (bankFilter !== 'all' || bankPickerVisible) && styles.branchTabTextActive,
              ]}
            >
              🏦 All Bank
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {branchDrillMode === 'branches' && bankFilter !== 'all' && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#f0fdfa',
            borderBottomWidth: 1,
            borderBottomColor: '#ccfbf1',
            paddingHorizontal: 14,
            paddingVertical: 8,
          }}
        >
          <TouchableOpacity
            onPress={() => {
              setBranchFilter('all');
              setBankFilter('all');
              setHrFilter('All');
              setBranchDrillMode(null);
              setBankPickerVisible(true);
            }}
            activeOpacity={0.75}
            style={{
              backgroundColor: '#0f766e',
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 8,
            }}
          >
            <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>
              ← All Banks
            </Text>
          </TouchableOpacity>
          <Text style={{ fontWeight: '800', fontSize: 13, color: '#0f172a' }}>
            🏦 {selectedBankInfo?.label || 'Bank'} • Branches
          </Text>
        </View>
      )}

      {branchDrillMode === 'hrs' && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#eff6ff',
            borderBottomWidth: 1,
            borderBottomColor: '#bfdbfe',
            paddingHorizontal: 14,
            paddingVertical: 8,
          }}
        >
          <TouchableOpacity
            onPress={() => {
              setBranchFilter('all');
              setHrFilter('All');
              setBranchDrillMode('branches');
            }}
            activeOpacity={0.75}
            style={{
              backgroundColor: '#1d4ed8',
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 8,
            }}
          >
            <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>
              ← All Branches
            </Text>
          </TouchableOpacity>
          <Text style={{ fontWeight: '800', fontSize: 13, color: '#0f172a' }}>
            {selectedBankInfo ? `🏦 ${selectedBankInfo.label} • ` : ''}
            {branchFilter === 'agent'
              ? `🤝 Agent (${branchDrillHrsList.length})`
              : `📍 ${(availableBranches.find((b) => b.key === branchFilter)?.label || branchFilter)} (${branchDrillHrsList.length} HRs)`}
          </Text>
        </View>
      )}

      {branchDrillMode === 'apps' && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#eff6ff',
            borderBottomWidth: 1,
            borderBottomColor: '#bfdbfe',
            paddingHorizontal: 14,
            paddingVertical: 8,
          }}
        >
          <TouchableOpacity
            onPress={() => {
              setHrFilter('All');
              setBranchDrillMode('hrs');
            }}
            activeOpacity={0.75}
            style={{
              backgroundColor: '#1d4ed8',
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 8,
            }}
          >
            <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>
              ← Back to HRs
            </Text>
          </TouchableOpacity>
          <Text style={{ fontWeight: '800', fontSize: 13, color: '#0f172a' }}>
            {selectedBankInfo ? `${selectedBankInfo.label} • ` : ''}👤 {selectedDrillHrLabel} ({filteredApplications.length})
          </Text>
        </View>
      )}

      {!isDirectoryGridOpen && branchDrillMode !== 'apps' && selectedBankInfo && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#f0fdfa',
            borderBottomWidth: 1,
            borderBottomColor: '#ccfbf1',
            paddingHorizontal: 14,
            paddingVertical: 8,
          }}
        >
          <TouchableOpacity
            onPress={() => setBankPickerVisible(true)}
            activeOpacity={0.75}
            style={{
              backgroundColor: '#0f766e',
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 8,
            }}
          >
            <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>
              ← All Banks
            </Text>
          </TouchableOpacity>
          <Text style={{ fontWeight: '800', fontSize: 13, color: '#0f172a' }}>
            🏦 {selectedBankInfo.label} ({filteredApplications.length})
          </Text>
        </View>
      )}

      {isDirectoryGridOpen ? (
        <ScrollView
          style={{ flex: 1, backgroundColor: '#f8fafc' }}
          contentContainerStyle={{ paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0', paddingHorizontal: 12, paddingTop: 10, paddingBottom: 6 }}>
            {renderDateFilterSection()}
            {branchDrillMode === 'hrs' && renderInlineBankFilterBar()}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12, padding: 14 }}>
            {(bankPickerVisible
              ? FILTER_BANKS.map((bank) => ({
                  key: bank.key,
                  title: bank.label,
                  subtitle: '',
                  countLabel: `${bankCountsMap[bank.key] || 0} Applied`,
                  badgeText: '',
                  logo: bank.logo,
                  photoUri: '',
                  color: bank.color,
                  border: bank.border || bank.color,
                  isActive: bankFilter === bank.key,
                  onPress: () => {
                    setBankFilter(bank.key);
                    setBranchFilter('all');
                    setHrFilter('All');
                    setBankPickerVisible(false);
                    setBranchDrillMode('branches');
                  },
                }))
              : branchDrillMode === 'branches'
              ? [
                  ...availableBranches.map((b, idx) => {
                    const theme = getBranchCardTheme(b.key, idx);
                    return {
                      key: b.key,
                      title: b.label,
                      subtitle: '',
                      countLabel: `${branchDrillCountsMap[b.key] || 0} Applied`,
                      badgeText: '',
                      logo: require('../../assets/images/logos/fic_branch_logo.png'),
                      photoUri: '',
                      color: theme.color,
                      border: theme.border,
                      isActive: branchFilter === b.key,
                      onPress: () => {
                        setBranchFilter(b.key);
                        setHrFilter('All');
                        setBranchDrillMode('hrs');
                      },
                    };
                  }),
                  {
                    key: 'agent',
                    title: 'Agent / Partners',
                    subtitle: '',
                    countLabel: `${branchDrillCountsMap.agent || 0} Applied`,
                    badgeText: '',
                    logo: require('../../assets/images/logos/fic_branch_logo.png'),
                    photoUri: '',
                    color: '#6d28d9',
                    border: '#7c3aed',
                    isActive: branchFilter === 'agent',
                    onPress: () => {
                      setBranchFilter('agent');
                      setHrFilter('All');
                      setBranchDrillMode('hrs');
                    },
                  },
                ]
              : branchDrillHrsList.map((hrItem, idx) => {
                  const theme = BRANCH_CARD_COLORS[idx % BRANCH_CARD_COLORS.length];
                  const rawPhoto = String(hrItem.photo || '').trim();
                  const resolvedPhoto = rawPhoto
                    ? (rawPhoto.startsWith('http') || rawPhoto.startsWith('data:')
                        ? rawPhoto
                        : `${apiClient.defaults?.baseURL || ''}${rawPhoto.startsWith('/') ? rawPhoto : `/${rawPhoto}`}`)
                    : '';
                  return {
                    key: String(hrItem.id),
                    title: hrItem.name,
                    subtitle: hrItem.referralCode && hrItem.referralCode !== 'Direct' ? hrItem.referralCode : '',
                    countLabel: `${hrItem.count} Applied`,
                    badgeText: getNameInitials(hrItem.name, 'HR'),
                    logo: null,
                    photoUri: resolvedPhoto,
                    color: theme.color,
                    border: theme.border,
                    isActive: hrFilter === hrItem.referralCode,
                    onPress: () => {
                      setHrFilter(hrItem.referralCode || 'All');
                      setSelectedDrillHrLabel(hrItem.name);
                      setBranchDrillMode('apps');
                    },
                  };
                })
            ).map((tile) => (
              <TouchableOpacity
                key={tile.key}
                onPress={tile.onPress}
                activeOpacity={0.85}
                style={{
                  width: '48.2%',
                  borderRadius: 18,
                  paddingVertical: 16,
                  paddingHorizontal: 12,
                  borderWidth: tile.isActive ? 2.5 : 1,
                  borderColor: tile.isActive ? '#ffffff' : tile.border,
                  backgroundColor: tile.color,
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  height: 188,
                  elevation: 4,
                  shadowColor: tile.color,
                  shadowOpacity: 0.28,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 3 },
                }}
              >
                <View
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 14,
                    backgroundColor: '#ffffff',
                    padding: tile.photoUri ? 0 : (tile.logo ? 6 : 0),
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    elevation: 2,
                  }}
                >
                  {tile.photoUri ? (
                    <Image source={{ uri: tile.photoUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                  ) : tile.logo ? (
                    <Image source={tile.logo} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
                  ) : (
                    <Text style={{ fontSize: 16, fontWeight: '900', color: '#0f172a' }}>{tile.badgeText}</Text>
                  )}
                </View>
                <View style={{ width: '100%', alignItems: 'center' }}>
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: '800',
                      color: '#ffffff',
                      lineHeight: 19,
                      textAlign: 'center',
                    }}
                    numberOfLines={2}
                  >
                    {tile.title}
                  </Text>
                  {tile.subtitle ? (
                    <Text style={{ fontSize: 10.5, fontWeight: '700', color: 'rgba(255,255,255,0.82)', marginTop: 2 }}>
                      {tile.subtitle}
                    </Text>
                  ) : null}
                </View>
                <View
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.22)',
                    paddingHorizontal: 14,
                    paddingVertical: 5,
                    borderRadius: 20,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '800',
                      color: '#ffffff',
                    }}
                  >
                    {tile.countLabel}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
          {branchDrillMode === 'hrs' && branchDrillHrsList.length === 0 ? (
            <View style={{ alignItems: 'center', padding: 24 }}>
              <Text style={{ color: '#64748b', fontSize: 13.5, fontWeight: '600' }}>
                No HRs found for this branch.
              </Text>
            </View>
          ) : null}
        </ScrollView>
      ) : (
        <>
          {/* Search Bar */}
          <View style={styles.searchBarWrap}>
            <Text style={styles.searchIcon}>🔍</Text>
            <TextInput
              ref={searchInputRef}
              style={styles.searchInput}
              placeholder="Search name, phone, App ID..."
              placeholderTextColor="#94a3b8"
              value={searchTerm}
              onChangeText={setSearchTerm}
              autoCapitalize="none"
              returnKeyType="search"
              blurOnSubmit={false}
            />
            {searchTerm ? (
              <TouchableOpacity onPress={() => { setSearchTerm(''); searchInputRef.current?.focus(); }} style={styles.clearSearchBtn}>
                <Text style={styles.clearSearchText}>✕</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <FlatList
            key={branchDrillMode === 'apps' ? 'apps-grid-2' : 'apps-list-1'}
            numColumns={branchDrillMode === 'apps' ? 2 : 1}
            columnWrapperStyle={branchDrillMode === 'apps' ? { gap: 10, paddingHorizontal: 12 } : undefined}
            data={filteredApplications}
            renderItem={branchDrillMode === 'apps' ? renderGridItem : renderItem}
            keyExtractor={(item) => String(item.id || item._id)}
            ListHeaderComponent={renderListHeader}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyIcon}>📂</Text>
                <Text style={styles.emptyTitle}>No Applications Found</Text>
                <Text style={styles.emptySub}>
                  Try changing the date filter, status, or search query.
                </Text>
              </View>
            }
            contentContainerStyle={branchDrillMode === 'apps' ? { paddingBottom: 32 } : styles.listContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            showsVerticalScrollIndicator={false}
            initialNumToRender={8}
            maxToRenderPerBatch={10}
            windowSize={5}
            removeClippedSubviews={true}
          />
        </>
      )}

      {/* Grouped Sheet Picker Modal (Manipal / Cracket / All) */}
      <Modal visible={groupedSheetPickerVisible} transparent animationType="fade" onRequestClose={() => setGroupedSheetPickerVisible(false)}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setGroupedSheetPickerVisible(false)}
        >
          <View style={styles.pickerModalContent}>
            <Text style={styles.pickerTitle}>Choose Grouped Sheet</Text>
            <Text style={{ fontSize: 11.5, color: '#64748b', marginBottom: 10 }}>
              Manipal: App No • Status | Cracket: Status only | Branch-Wise: HR Name • Status
            </Text>
            {[
              { id: 'Manipal', label: '🏛️ Manipal Only Sheet' },
              { id: 'Cracket', label: '⚡ Cracket Only Sheet' },
              { id: 'all', label: '🏢 Branch-Wise (Manipal & Cracket Separate)' },
            ].map((opt) => (
              <TouchableOpacity
                key={opt.id}
                style={styles.pickerItem}
                onPress={() => runGroupedSheetExport(opt.id)}
              >
                <Text style={styles.pickerItemText}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Status Picker Modal */}
      <Modal visible={statusPickerVisible} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setStatusPickerVisible(false)}
        >
          <View style={styles.pickerModalContent}>
            <Text style={styles.pickerTitle}>Select Status</Text>
            <ScrollView style={{ maxHeight: 350 }}>
              {STATUS_OPTIONS.map((st) => (
                <TouchableOpacity
                  key={st}
                  style={[styles.pickerItem, statusFilter === st && styles.pickerItemActive]}
                  onPress={() => {
                    setStatusFilter(st);
                    setStatusPickerVisible(false);
                  }}
                >
                  <Text style={[styles.pickerItemText, statusFilter === st && styles.pickerItemTextActive]}>
                    {st}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* HR Picker Modal */}
      <Modal visible={hrPickerVisible} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setHrPickerVisible(false)}
        >
          <View style={styles.pickerModalContent}>
            <Text style={styles.pickerTitle}>Select HR Reference</Text>
            <ScrollView style={{ maxHeight: 350 }}>
              <TouchableOpacity
                style={[styles.pickerItem, hrFilter === 'All' && styles.pickerItemActive]}
                onPress={() => {
                  setHrFilter('All');
                  setHrPickerVisible(false);
                }}
              >
                <Text style={[styles.pickerItemText, hrFilter === 'All' && styles.pickerItemTextActive]}>
                  All HR References
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.pickerItem, hrFilter === 'Direct' && styles.pickerItemActive]}
                onPress={() => {
                  setHrFilter('Direct');
                  setHrPickerVisible(false);
                }}
              >
                <Text style={[styles.pickerItemText, hrFilter === 'Direct' && styles.pickerItemTextActive]}>
                  Direct (No HR)
                </Text>
              </TouchableOpacity>

              {hrs.map((h) => (
                <TouchableOpacity
                  key={h.id || h.referralCode}
                  style={[
                    styles.pickerItem,
                    hrFilter === h.referralCode && styles.pickerItemActive,
                  ]}
                  onPress={() => {
                    setHrFilter(h.referralCode);
                    setHrPickerVisible(false);
                  }}
                >
                  <Text
                    style={[
                      styles.pickerItemText,
                      hrFilter === h.referralCode && styles.pickerItemTextActive,
                    ]}
                  >
                    {h.name} ({h.referralCode})
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Reassign HR Reference Modal */}
      <Modal visible={reassignModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.reassignModalBox}>
            <Text style={styles.reassignTitle}>Assign / Change HR Reference</Text>
            <Text style={styles.reassignSub}>
              Candidate: {reassignApp?.candidateName || 'Candidate'}
            </Text>

            <ScrollView style={{ maxHeight: 250, marginVertical: 12 }}>
              <TouchableOpacity
                style={[styles.reassignItem, selectedNewHr === '' && styles.reassignItemActive]}
                onPress={() => setSelectedNewHr('')}
              >
                <Text style={[styles.reassignItemText, selectedNewHr === '' && styles.reassignItemTextActive]}>
                  Direct (No HR)
                </Text>
              </TouchableOpacity>

              {hrs.map((h) => (
                <TouchableOpacity
                  key={h.id || h.referralCode}
                  style={[
                    styles.reassignItem,
                    selectedNewHr === h.referralCode && styles.reassignItemActive,
                  ]}
                  onPress={() => setSelectedNewHr(h.referralCode)}
                >
                  <Text
                    style={[
                      styles.reassignItemText,
                      selectedNewHr === h.referralCode && styles.reassignItemTextActive,
                    ]}
                  >
                    {h.name} ({h.referralCode})
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.reassignBtnRow}>
              <TouchableOpacity
                style={styles.reassignCancelBtn}
                onPress={() => {
                  setReassignModalVisible(false);
                  setReassignApp(null);
                }}
              >
                <Text style={styles.reassignCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.reassignSaveBtn}
                onPress={handleSaveReassign}
                disabled={savingReassign}
              >
                {savingReassign ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.reassignSaveText}>Save Reference</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Manual Application Modal */}
      <ManualApplicationModal
        visible={manualModalVisible}
        onClose={() => setManualModalVisible(false)}
        onSuccess={() => {
          setManualModalVisible(false);
          loadData();
        }}
        jobs={jobs}
        hrs={hrs}
      />

      {/* Update Status Modal */}
      <UpdateStatusModal
        visible={statusModalVisible}
        application={selectedApp}
        onClose={() => {
          setStatusModalVisible(false);
          setSelectedApp(null);
        }}
        onSuccess={() => {
          setStatusModalVisible(false);
          setSelectedApp(null);
          loadData();
        }}
        onUpdateStatus={async (appId, newStatus, adminNotes, extra) => {
          await applicationService.updateApplicationStatus(appId, newStatus, adminNotes, null, extra);
          loadData();
        }}
      />

      {/* Change Applied Job Modal */}
      <ChangeJobModal
        visible={Boolean(changeJobApp)}
        application={changeJobApp}
        onClose={() => setChangeJobApp(null)}
        onSuccess={() => {
          setChangeJobApp(null);
          loadData();
        }}
      />

      {/* Schedule Interview Modal */}
      <ScheduleInterviewModal
        visible={interviewModalVisible}
        application={selectedApp}
        onClose={() => {
          setInterviewModalVisible(false);
          setSelectedApp(null);
        }}
        onSuccess={() => {
          setInterviewModalVisible(false);
          setSelectedApp(null);
          loadData();
        }}
      />

      {/* Interactive Calendar / Custom Date Range Modal */}
      <Modal
        visible={calendarVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCalendarVisible(false)}
      >
        <View style={styles.calendarModalBackdrop}>
          <View style={styles.calendarModalContainer}>
            {/* Modal Header */}
            <View style={styles.calendarHeaderRow}>
              <View>
                <Text style={styles.calendarTitle}>📅 Select Date / Range</Text>
                <Text style={styles.calendarSubtitle}>Filter applications by specific day or range</Text>
              </View>
              <TouchableOpacity
                onPress={() => setCalendarVisible(false)}
                style={styles.calendarCloseBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.calendarCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Mode Switch: Single Date vs Date Range */}
            <View style={styles.calendarModeRow}>
              <TouchableOpacity
                style={[styles.calendarModeBtn, !calendarRangeMode && styles.calendarModeBtnActive]}
                onPress={() => setCalendarRangeMode(false)}
                activeOpacity={0.7}
              >
                <Text style={[styles.calendarModeText, !calendarRangeMode && styles.calendarModeTextActive]}>
                  Single Date
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.calendarModeBtn, calendarRangeMode && styles.calendarModeBtnActive]}
                onPress={() => setCalendarRangeMode(true)}
                activeOpacity={0.7}
              >
                <Text style={[styles.calendarModeText, calendarRangeMode && styles.calendarModeTextActive]}>
                  Date Range
                </Text>
              </TouchableOpacity>
            </View>

            {/* Month Navigation */}
            <View style={styles.monthNavRow}>
              <TouchableOpacity
                onPress={() => {
                  setCalendarViewDate(new Date(calendarViewDate.getFullYear(), calendarViewDate.getMonth() - 1, 1));
                }}
                style={styles.monthNavBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.monthNavArrow}>‹</Text>
              </TouchableOpacity>

              <Text style={styles.monthNavTitle}>
                {MONTH_NAMES[calendarViewDate.getMonth()]} {calendarViewDate.getFullYear()}
              </Text>

              <TouchableOpacity
                onPress={() => {
                  setCalendarViewDate(new Date(calendarViewDate.getFullYear(), calendarViewDate.getMonth() + 1, 1));
                }}
                style={styles.monthNavBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.monthNavArrow}>›</Text>
              </TouchableOpacity>
            </View>

            {/* Weekdays Header */}
            <View style={styles.weekdaysRow}>
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day, idx) => (
                <Text key={idx} style={styles.weekdayText}>{day}</Text>
              ))}
            </View>

            {/* Days Grid */}
            <View style={styles.daysGrid}>
              {renderCalendarDays()}
            </View>

            {/* Quick Presets */}
            <View style={styles.presetsRow}>
              <TouchableOpacity
                style={styles.presetChip}
                onPress={() => selectQuickPreset('today')}
                activeOpacity={0.7}
              >
                <Text style={styles.presetChipText}>Today</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.presetChip}
                onPress={() => selectQuickPreset('yesterday')}
                activeOpacity={0.7}
              >
                <Text style={styles.presetChipText}>Yesterday</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.presetChip}
                onPress={() => selectQuickPreset('last7')}
                activeOpacity={0.7}
              >
                <Text style={styles.presetChipText}>Last 7 Days</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.presetChip}
                onPress={() => selectQuickPreset('thisMonth')}
                activeOpacity={0.7}
              >
                <Text style={styles.presetChipText}>This Month</Text>
              </TouchableOpacity>
              {(customStartDate || customEndDate) && (
                <TouchableOpacity
                  style={[styles.presetChip, { borderColor: '#ef4444' }]}
                  onPress={() => {
                    setCustomStartDate(null);
                    setCustomEndDate(null);
                    setDateFilter('all');
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.presetChipText, { color: '#ef4444' }]}>Clear</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Summary & Apply Bar */}
            <View style={styles.calendarFooter}>
              <View style={styles.calendarSummary}>
                <Text style={styles.calendarSummaryLabel}>
                  {customStartDate || customEndDate ? `Selected: ${customDateLabel}` : 'No date selected'}
                </Text>
                <Text style={styles.calendarSummaryCount}>
                  {customCount} Application{customCount === 1 ? '' : 's'} found
                </Text>
              </View>
              <TouchableOpacity
                style={styles.calendarApplyBtn}
                onPress={() => {
                  if (customStartDate || customEndDate) {
                    setDateFilter('custom');
                  }
                  setCalendarVisible(false);
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.calendarApplyBtnText}>
                  Apply ({customCount})
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  listContent: {
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },

  // Header Wrapper
  headerWrapper: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  countBadge: {
    backgroundColor: '#dbeafe',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  countBadgeText: {
    color: '#2563eb',
    fontSize: 13,
    fontWeight: '800',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  csvBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  csvBtnIcon: {
    fontSize: 12,
    marginRight: 4,
  },
  csvBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addBtnIcon: {
    fontSize: 11,
    color: '#ffffff',
    marginRight: 4,
  },
  addBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },

  // Date Tabs
  dateTabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  dateTab: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  dateTabActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  dateTabActiveYesterday: {
    backgroundColor: '#d97706',
    borderColor: '#d97706',
  },
  dateTabActiveCustom: {
    backgroundColor: '#7c3aed',
    borderColor: '#7c3aed',
  },
  dateTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  dateTabTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  dateTabTextActiveYesterday: {
    color: '#ffffff',
    fontWeight: '700',
  },
  dateTabTextActiveCustom: {
    color: '#ffffff',
    fontWeight: '700',
  },

  // Custom Range Card (Matching Web screenshot)
  customRangeCard: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  customRangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  customDateBox: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#86efac',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  customDateBoxLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#15803d',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  customDateBoxVal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  customRangeArrow: {
    fontSize: 14,
    color: '#15803d',
    fontWeight: '800',
  },
  customRangeInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#dcfce7',
  },
  customRangeInfoText: {
    fontSize: 12,
    color: '#166534',
    fontWeight: '600',
  },
  customRangeInfoBold: {
    fontWeight: '800',
    color: '#15803d',
  },
  customRangeClearText: {
    fontSize: 11,
    color: '#dc2626',
    fontWeight: '700',
  },

  // Search Bar
  searchBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 42,
    marginBottom: 10,
  },
  searchIcon: {
    fontSize: 14,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    paddingVertical: 0,
  },
  clearSearchBtn: {
    padding: 4,
  },
  clearSearchText: {
    fontSize: 13,
    color: '#94a3b8',
    fontWeight: '700',
  },

  // Location / Branch Filter Pills
  branchTabsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  branchTab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  branchTabActiveAll: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  branchTabActiveBranch: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  branchTabActiveKrishnagiri: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  branchTabActiveBengaluru: {
    backgroundColor: '#7c3aed',
    borderColor: '#7c3aed',
  },
  branchTabActiveAgent: {
    backgroundColor: '#7c3aed',
    borderColor: '#7c3aed',
  },
  branchTabActiveBank: {
    backgroundColor: '#0f766e',
    borderColor: '#0f766e',
  },
  branchTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  branchTabTextActive: {
    color: '#ffffff',
  },

  // Calendar Modal Styles
  calendarModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  calendarModalContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    width: '100%',
    maxWidth: 380,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 10,
  },
  calendarHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  calendarTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  calendarSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  calendarCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarCloseText: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '700',
  },
  calendarModeRow: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    padding: 3,
    marginBottom: 14,
  },
  calendarModeBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: 'center',
  },
  calendarModeBtnActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  calendarModeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  calendarModeTextActive: {
    color: '#0f172a',
    fontWeight: '700',
  },
  monthNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  monthNavBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthNavArrow: {
    fontSize: 18,
    color: '#334155',
    fontWeight: '700',
    marginTop: -2,
  },
  monthNavTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 6,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  weekdayText: {
    width: 36,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    marginBottom: 12,
  },
  dayCellEmpty: {
    width: '14.28%',
    height: 42,
  },
  dayCell: {
    width: '14.28%',
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    position: 'relative',
  },
  dayCellToday: {
    borderWidth: 1,
    borderColor: '#2563eb',
  },
  dayCellInRange: {
    backgroundColor: '#ede9fe',
    borderRadius: 0,
  },
  dayCellSelected: {
    backgroundColor: '#7c3aed',
    borderRadius: 8,
  },
  dayCellText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1e293b',
  },
  dayCellTextToday: {
    color: '#2563eb',
    fontWeight: '800',
  },
  dayCellTextInRange: {
    color: '#5b21b6',
    fontWeight: '700',
  },
  dayCellTextSelected: {
    color: '#ffffff',
    fontWeight: '800',
  },
  dayCountBadge: {
    position: 'absolute',
    bottom: 2,
    backgroundColor: '#dbeafe',
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderRadius: 6,
    minWidth: 14,
    alignItems: 'center',
  },
  dayCountBadgeSelected: {
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  dayCountText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#1d4ed8',
  },
  dayCountTextSelected: {
    color: '#ffffff',
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  presetChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  presetChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  calendarFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 8,
  },
  calendarSummary: {
    flex: 1,
  },
  calendarSummaryLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  calendarSummaryCount: {
    fontSize: 11,
    color: '#10b981',
    fontWeight: '700',
    marginTop: 2,
  },
  calendarApplyBtn: {
    backgroundColor: '#7c3aed',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  calendarApplyBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },

  // 2-Column Dropdowns Grid
  dropdownsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  dropdownBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  dropdownBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    flex: 1,
  },
  dropdownChevron: {
    fontSize: 12,
    color: '#64748b',
    marginLeft: 4,
  },

  // Candidate Cards (Bank-Branded Gradient Style)
  candidateCard: {
    marginHorizontal: 16,
    marginBottom: 14,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    overflow: 'hidden',
    position: 'relative',
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
  },
  cardGlowCircle: {
    position: 'absolute',
    top: -25,
    right: -25,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  cardCandidateName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
    lineHeight: 22,
  },
  cardRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  cardJobTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.95)',
  },
  cardBankBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  cardBankBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  cardStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    gap: 4,
  },
  cardStatusBadgeDot: {
    fontSize: 8,
    color: '#2563eb',
  },
  cardStatusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#2563eb',
  },

  // Meta line
  cardMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.18)',
    marginBottom: 10,
  },
  cardJobNumber: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  cardDateTime: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.85)',
  },

  // Detail Tag Grid
  cardPillsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  cardPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  cardPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#ffffff',
  },

  // HR Reference & Fee Bar
  cardHrFeeBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    marginBottom: 12,
  },
  hrRefWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  hrRefLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.75)',
  },
  hrRefName: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  hrRefEditIcon: {
    fontSize: 12,
    color: '#fde047',
    fontWeight: 'bold',
  },
  feeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  feeLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.75)',
  },
  feeValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#fef08a',
  },
  feeIncentive: {
    fontSize: 11,
    fontWeight: '800',
    color: '#bbf7d0',
  },

  // Action Buttons Row
  cardActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  updateStatusBtn: {
    flex: 1,
    backgroundColor: '#ffffff',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 1,
  },
  updateStatusBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
  },
  changeJobBtn: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeJobBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  interviewBtn: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  interviewBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  deleteBtn: {
    width: 36,
    height: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtnText: {
    fontSize: 14,
  },

  // Empty state
  emptyContainer: {
    padding: 30,
    alignItems: 'center',
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
  },
  emptySub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4,
    textAlign: 'center',
  },

  // Modals Overlay
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  pickerModalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    maxHeight: 450,
  },
  pickerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  pickerItem: {
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  pickerItemActive: {
    backgroundColor: '#eff6ff',
    borderRadius: 8,
  },
  pickerItemText: {
    fontSize: 14,
    color: '#334155',
    fontWeight: '600',
  },
  pickerItemTextActive: {
    color: '#2563eb',
    fontWeight: '800',
  },

  // Reassign Modal
  reassignModalBox: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
  },
  reassignTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  reassignSub: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 4,
  },
  reassignItem: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 6,
  },
  reassignItemActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#2563eb',
  },
  reassignItemText: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
  },
  reassignItemTextActive: {
    color: '#2563eb',
    fontWeight: '800',
  },
  reassignBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  reassignCancelBtn: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  reassignCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  reassignSaveBtn: {
    flex: 1,
    backgroundColor: '#2563eb',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  reassignSaveText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
  },
  docSubFilterBox: {
    backgroundColor: '#ecfeff',
    borderWidth: 1,
    borderColor: '#67e8f9',
    borderRadius: 10,
    padding: 8,
    marginTop: 8,
  },
  docParentPill: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#0891b2',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  docParentPillActive: {
    backgroundColor: '#0891b2',
  },
  docParentPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0e7490',
  },
  docChildChip: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#a5f3fc',
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  docChildChipActive: {
    backgroundColor: '#0e7490',
    borderColor: '#0e7490',
  },
  docChildChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0e7490',
  },
});
