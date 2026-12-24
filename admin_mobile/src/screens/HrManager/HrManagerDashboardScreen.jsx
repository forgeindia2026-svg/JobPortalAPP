import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  Modal,
  Alert,
  Linking,
  Image,
} from 'react-native';
import apiClient from '../../services/api';
import FicClosedSeal, { isCandidateSelected } from '../../components/common/FicClosedSeal';
import offerTargetService from '../../services/offerTargetService';
import AdminWfhScreen from '../Admin/AdminWfhScreen';
import AssetsScreen from '../Common/AssetsScreen';
import HrAttendanceSalaryScreen from '../Common/HrAttendanceSalaryScreen';
import OfficeExpensesScreen from '../Common/OfficeExpensesScreen';
import ItTeamAdminScreen from '../Common/ItTeamAdminScreen';
import HrDailyReportScreen from '../Common/HrDailyReportScreen';
import QuickAttendanceBar from '../../components/common/QuickAttendanceBar';
import {
  computeHrLeaderboardStats,
  LEADERBOARD_DATE_FILTERS,
  filterApplicationsByDate,
  filterSelectedApplicationsByDate,
  filterClosedApplicationsByDate,
  getRecentMonthOptions,
  getActiveDateRangeSubtext,
  computeBranchLeaderboardStats,
  isApplicationSelected,
  isApplicationClosed,
  DOCUMENT_STAGE_STATUSES,
  matchesDocumentStage,
  isApplicationDocumentSubmitted,
} from '../../constants/leaderboardHelper';

const BANK_BRAND_STYLES = {
  'axis': { bg: '#701a75', border: 'rgba(255,255,255,0.22)' },
  'kotak': { bg: '#002d62', border: 'rgba(255,255,255,0.22)' },
  'aditya birla': { bg: '#b91c1c', border: 'rgba(255,255,255,0.22)' },
  'aditya': { bg: '#b91c1c', border: 'rgba(255,255,255,0.22)' },
  'birla': { bg: '#b91c1c', border: 'rgba(255,255,255,0.22)' },
  'bandhan': { bg: '#0284c7', border: 'rgba(255,255,255,0.22)' },
  'idfc': { bg: '#881337', border: 'rgba(255,255,255,0.22)' },
  'mahindra finance': { bg: '#be123c', border: 'rgba(255,255,255,0.22)' },
  'mahindra': { bg: '#be123c', border: 'rgba(255,255,255,0.22)' },
  'yes': { bg: '#0369a1', border: 'rgba(255,255,255,0.22)' },
  'hdfc': { bg: '#1d4ed8', border: 'rgba(255,255,255,0.22)' },
  'tata': { bg: '#1e3a8a', border: 'rgba(255,255,255,0.22)' },
  'suryoday': { bg: '#c2410c', border: 'rgba(255,255,255,0.22)' },
  'hero': { bg: '#b91c1c', border: 'rgba(255,255,255,0.22)' },
  'icici': { bg: '#c2410c', border: 'rgba(255,255,255,0.22)' },
  'fic': { bg: '#1e1b4b', border: 'rgba(255,255,255,0.22)' },
  'it training': { bg: '#1e1b4b', border: 'rgba(255,255,255,0.22)' },
};

const getBankCardBg = (companyName, jobTitle) => {
  const n = `${companyName || ''} ${jobTitle || ''}`.toLowerCase().trim();
  for (const [key, val] of Object.entries(BANK_BRAND_STYLES)) {
    if (n.includes(key)) return val.bg;
  }
  return '#1e293b';
};

const getAppPaymentAmount = (app) => {
  if (!app) return 0;
  const st = String(app.status || '').toLowerCase().trim();
  const pid = String(app.paymentId || '').toUpperCase().trim();
  if (Boolean(app.isEnquiry) || st === 'enquiry' || pid.startsWith('ENQUIRY_') || pid.startsWith('FREE_') || pid.startsWith('FIC_HR_FREE_')) return 0;
  if (app.paymentAmount && Number(app.paymentAmount) > 0) return Number(app.paymentAmount);
  const t = (app.jobTitle || app.title || '').toLowerCase();
  const c = (app.companyName || '').toLowerCase();
  if (app.jobId === 'job_fic_hr_wfo' || app.jobId === 'job_fic_hr_wfh' || /fic\s*hr\s*(hiring|executive)/i.test(`${t} ${c}`)) return 0;
  if (t.includes('casa')) return 149;
  if (t.includes('free') || t.includes('internship') || c.includes('free') || c.includes('internship')) return 0;
  if (app.isFicFlow || c.includes('fic') || c.includes('it training')) return 1499;
  return 49;
};

const BANK_BRAND_COLORS = {
  'axis': '#97144D',
  'kotak': '#ED1C24',
  'aditya birla': '#C8102E',
  'bandhan': '#002E6E',
  'idfc': '#9C1D26',
  'mahindra finance': '#E31837',
  'yes': '#005A9C',
  'hdfc': '#004C8F',
  'tata aig': '#003366',
  'suryoday': '#E84B18',
  'hero': '#b91c1c',
};

const BANK_LOGOS = {
  'kotak': require('../../assets/images/logos/kotak_bank.png'),
  'hdfc': require('../../assets/images/logos/Hdfc.jpg'),
  'axis': require('../../assets/images/logos/axis_bank.png'),
  'bandhan': require('../../assets/images/logos/bandhan_bank.png'),
  'idfc': require('../../assets/images/logos/idfc_first_bank.png'),
  'aditya': require('../../assets/images/logos/aditya_birla.jpg'),
  'mahindra': require('../../assets/images/logos/mahindra_finance.png'),
  'tata': require('../../assets/images/logos/tata_aig.png'),
  'yes': require('../../assets/images/logos/Yes_Bank_Logo.jpg'),
  'suryoday': require('../../assets/images/logos/suryoday.webp'),
  'hero': require('../../assets/images/logos/hero_housing_finance.webp'),
};

const getBankLogo = (name) => {
  const n = String(name || '').toLowerCase();
  for (const [k, logo] of Object.entries(BANK_LOGOS)) {
    if (n.includes(k)) return logo;
  }
  return null;
};

const getBankBrandColor = (companyName, jobTitle) => {
  const text = `${companyName || ''} ${jobTitle || ''}`.toLowerCase();
  for (const [key, color] of Object.entries(BANK_BRAND_COLORS)) {
    if (text.includes(key)) return color;
  }
  return '#7c3aed';
};

const getStatusBadge = (status) => {
  const s = String(status || '').toLowerCase().trim();
  if (['selected', 'hired', 'joined', 'converted'].includes(s)) {
    return { bg: '#dcfce7', text: '#15803d', label: 'Selected / Placed' };
  }
  if (s.includes('interview')) {
    return { bg: '#ede9fe', text: '#6d28d9', label: 'Interview Scheduled' };
  }
  if (s === 'shortlisted') {
    return { bg: '#e0f2fe', text: '#0369a1', label: 'Shortlisted' };
  }
  if (s === 'under review' || s === 'hr screening') {
    return { bg: '#fef3c7', text: '#b45309', label: status };
  }
  if (s === 'rejected' || s === 'not interested' || s === 'cancelled') {
    return { bg: '#fee2e2', text: '#b91c1c', label: 'Rejected' };
  }
  return { bg: '#f1f5f9', text: '#475569', label: status || 'Applied' };
};

export default function HrManagerDashboardScreen({ currentUser, onLogout }) {
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'applied' | 'interviews' | 'hrs' | 'teams' | 'offers_targets'
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters for Applied
  const [appSearch, setAppSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'today' | 'yesterday' | 'last7'

  // Filters for HRs
  const [hrSearch, setHrSearch] = useState('');
  const [hrBranchFilter, setHrBranchFilter] = useState('all');

  // Status update modal
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [selectedApp, setSelectedApp] = useState(null);
  const [newStatus, setNewStatus] = useState('Shortlisted');
  const [interviewDate, setInterviewDate] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Offers & Targets State
  const [campaigns, setCampaigns] = useState([]);
  const [campaignsLoading, setCampaignsLoading] = useState(false);

  // Expanded branches in Teams tab
  const [expandedBranch, setExpandedBranch] = useState(null);

  const fetchOverview = useCallback(async () => {
    try {
      const res = await apiClient.get(`/api/users/hr-managers/${currentUser?.id || ''}/overview`);
      if (res.data) {
        setData(res.data);
      }
    } catch (err) {
      console.warn('Error fetching HR manager overview:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentUser?.id]);

  const fetchCampaigns = useCallback(async () => {
    try {
      setCampaignsLoading(true);
      const res = await offerTargetService.getOfferTargets();
      setCampaigns(res || []);
    } catch (err) {
      console.warn('Error fetching offer targets:', err);
    } finally {
      setCampaignsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
    fetchCampaigns();
  }, [fetchOverview, fetchCampaigns]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchOverview();
    fetchCampaigns();
  };

  const [rejectionReason, setRejectionReason] = useState('');

  const handleUpdateStatus = async () => {
    if (!selectedApp) return;
    const isRejected = String(newStatus || '').toLowerCase().trim() === 'rejected';
    const cleanReason = String(rejectionReason || '').trim();
    if (isRejected && cleanReason.length < 2) {
      Alert.alert('Rejection Reason Required', 'Please enter a reason before marking this candidate as Rejected.');
      return;
    }
    try {
      setUpdatingStatus(true);
      const body = {
        status: newStatus,
        updatedBy: currentUser?.id || currentUser?._id || '',
        updatedByRole: currentUser?.role || 'hr_manager',
        updatedByName: currentUser?.name || 'HR Manager',
      };
      if (isRejected) {
        body.rejectionReason = cleanReason;
        body.adminNotes = `Rejected: ${cleanReason}`;
      }
      if (interviewDate.trim()) body.interviewDate = interviewDate.trim();
      await apiClient.put(`/api/applications/${selectedApp.id}/status`, body);
      setStatusModalVisible(false);
      setSelectedApp(null);
      setInterviewDate('');
      setRejectionReason('');
      fetchOverview();
      Alert.alert('Status Updated', `Application status changed to "${newStatus}".`);
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to update application status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const branches = data?.branches || [];
  const teamLeaders = data?.teamLeaders || [];
  const hrs = data?.hrs || [];
  const applications = (data?.applications || []).filter(
    (a) => String(a.status || '').toLowerCase() !== 'payment pending'
  );
  const rawInterviews = data?.interviews || [];
  const kpis = data?.kpis || {
    totalBranches: branches.length,
    totalTls: teamLeaders.length,
    totalHrs: hrs.length,
    totalApplications: applications.length,
    totalCandidates: applications.length,
    processingCandidates: 0,
    interviewCandidates: 0,
    documentSubmissionCount: 0,
    selectedCandidates: 0,
    rejectedCandidates: 0,
    totalJobs: 17,
    activeJobs: 13,
  };

  // Date filtering helpers
  const isToday = (dStr) => {
    if (!dStr) return false;
    const d = new Date(dStr);
    const now = new Date();
    return d.toDateString() === now.toDateString();
  };

  const isYesterday = (dStr) => {
    if (!dStr) return false;
    const d = new Date(dStr);
    const yest = new Date();
    yest.setDate(yest.getDate() - 1);
    return d.toDateString() === yest.toDateString();
  };

  const isLast7Days = (dStr) => {
    if (!dStr) return false;
    const d = new Date(dStr);
    const now = new Date();
    const diff = (now - d) / (1000 * 60 * 60 * 24);
    return diff <= 7;
  };

  const dateCounts = useMemo(() => {
    const counts = { all: applications.length, today: 0, yesterday: 0, last7: 0 };
    applications.forEach((a) => {
      const dt = a.appliedAt || a.createdAt;
      if (isToday(dt)) counts.today++;
      if (isYesterday(dt)) counts.yesterday++;
      if (isLast7Days(dt)) counts.last7++;
    });
    return counts;
  }, [applications]);

  // Filtered Applications
  const filteredApps = useMemo(() => {
    return applications.filter((app) => {
      // Exclude Payment Pending
      if (String(app.status || '').toLowerCase() === 'payment pending') return false;

      // Branch filter
      if (branchFilter !== 'all') {
        const b = String(app.branch || app.branchName || '').toLowerCase();
        if (b !== branchFilter.toLowerCase()) return false;
      }

      // Date filter
      if (dateFilter === 'today' && !isToday(app.appliedAt || app.createdAt)) return false;
      if (dateFilter === 'yesterday' && !isYesterday(app.appliedAt || app.createdAt)) return false;
      if (dateFilter === 'last7' && !isLast7Days(app.appliedAt || app.createdAt)) return false;

      // Status filter
      if (statusFilter !== 'all') {
        const s = String(app.status || '').toLowerCase().trim();
        const f = statusFilter.toLowerCase().trim();
        const isSel = ['selected', 'hired', 'joined', 'converted'].includes(s);
        const isInt = s.includes('interview');
        const isDoc = isApplicationDocumentSubmitted(app) || ['under review', 'offer released', 'onboarding'].includes(s);
        const isRej = ['rejected', 'not interested', 'cancelled'].includes(s);
        if (f === 'selected') {
          if (!isApplicationSelected(app)) return false;
        } else if (f === 'closed') {
          if (!isApplicationClosed(app)) return false;
        } else if (f === 'interview') {
          if (!isInt) return false;
        } else if (f === 'processing' || f === 'in_screening') {
          if (isSel || isRej || isInt || isDoc) return false;
        } else if (f === 'document submission' || f === 'document submitted') {
          if (!isDoc) return false;
        } else if (DOCUMENT_STAGE_STATUSES.some((st) => st.toLowerCase() === f)) {
          if (!matchesDocumentStage(app.status, f)) return false;
        } else if (f === 'rejected') {
          if (!isRej && !s.includes('reject')) return false;
        } else if (s !== f) {
          return false;
        }
      }

      // Search query
      if (appSearch.trim()) {
        const q = appSearch.toLowerCase().trim();
        const nameMatch = (app.candidateName || '').toLowerCase().includes(q);
        const emailMatch = (app.candidateEmail || '').toLowerCase().includes(q);
        const mobileMatch = (app.candidateMobile || '').toLowerCase().includes(q);
        const jobMatch = (app.jobTitle || '').toLowerCase().includes(q);
        const compMatch = (app.companyName || '').toLowerCase().includes(q);
        const hrMatch = (app.hrName || app.referringHrName || '').toLowerCase().includes(q);
        const tlMatch = (app.tlName || app.referringTlName || '').toLowerCase().includes(q);
        const branchMatch = (app.branchName || app.branch || '').toLowerCase().includes(q);
        if (!nameMatch && !emailMatch && !mobileMatch && !jobMatch && !compMatch && !hrMatch && !tlMatch && !branchMatch) {
          return false;
        }
      }

      return true;
    });
  }, [applications, branchFilter, dateFilter, statusFilter, appSearch]);

  // Scheduled Interviews (matching AdminDashboard activeInterviews = 8)
  const interviewsList = useMemo(() => {
    if (rawInterviews.length > 0) {
      return rawInterviews
        .filter((iv) => {
          const s = String(iv.status || '').toLowerCase().trim();
          return (
            !['selected', 'converted', 'rejected', 'not interested', 'cancelled'].includes(s) &&
            !s.includes('document') &&
            !['under review', 'offer released', 'onboarding'].includes(s)
          );
        })
        .map((iv) => ({
          id: iv.id || iv._id,
          candidateName: iv.candidateName || 'Candidate',
          candidateEmail: iv.candidateEmail || '',
          candidateMobile: iv.candidatePhone || '',
          jobTitle: iv.jobTitle || 'Role',
          companyName: iv.companyName || 'Company',
          branchName: iv.branchName || 'General',
          hrName: iv.hrName || 'Direct',
          interviewDate: iv.interviewDate ? `${iv.interviewDate}${iv.interviewTime ? ' at ' + iv.interviewTime : ''}` : 'Scheduled',
          status: iv.status || 'Scheduled',
        }));
    }
    return applications.filter((app) => {
      const s = String(app.status || '').toLowerCase().trim();
      if (['rejected', 'not interested', 'cancelled', 'payment pending', 'unpaid', 'selected', 'joined'].includes(s)) {
        return false;
      }
      return s.includes('interview') || (app.interviewDate && !s.includes('reject'));
    });
  }, [rawInterviews, applications]);

  // Filtered HRs
  const filteredHrs = useMemo(() => {
    return hrs.filter((hr) => {
      if (hrBranchFilter !== 'all') {
        const b = String(hr.branchName || hr.branch || '').toLowerCase();
        if (b !== hrBranchFilter.toLowerCase()) return false;
      }
      if (hrSearch.trim()) {
        const q = hrSearch.toLowerCase().trim();
        const nameMatch = (hr.name || '').toLowerCase().includes(q);
        const emailMatch = (hr.email || '').toLowerCase().includes(q);
        const codeMatch = (hr.referralCode || '').toLowerCase().includes(q);
        const branchMatch = (hr.branchName || hr.branch || '').toLowerCase().includes(q);
        const tlMatch = (hr.tlName || hr.teamLeaderName || '').toLowerCase().includes(q);
        if (!nameMatch && !emailMatch && !codeMatch && !branchMatch && !tlMatch) return false;
      }
      return true;
    });
  }, [hrs, hrBranchFilter, hrSearch]);

  const uniqueBranches = useMemo(() => {
    const list = new Set();
    branches.forEach((b) => {
      const bName = b.branchName || b.branch;
      if (bName) list.add(bName);
    });
    applications.forEach((a) => {
      const bName = a.branchName || a.branch;
      if (bName && bName !== 'Direct / Unassigned') list.add(bName);
    });
    hrs.forEach((h) => {
      const bName = h.branchName || h.branch;
      if (bName) list.add(bName);
    });
    return Array.from(list);
  }, [branches, applications, hrs]);

  // Leaderboard Date Filter State
  const [leaderboardDateFilter, setLeaderboardDateFilter] = useState('today');
  const [leaderboardCustomMonth, setLeaderboardCustomMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  const filteredLeaderboardApps = useMemo(() => {
    return filterApplicationsByDate(applications, leaderboardDateFilter, leaderboardCustomMonth);
  }, [applications, leaderboardDateFilter, leaderboardCustomMonth]);

  const filteredSelectedApps = useMemo(() => {
    return filterSelectedApplicationsByDate(applications, leaderboardDateFilter, leaderboardCustomMonth);
  }, [applications, leaderboardDateFilter, leaderboardCustomMonth]);

  const filteredClosedApps = useMemo(() => {
    return filterClosedApplicationsByDate(applications, leaderboardDateFilter, leaderboardCustomMonth);
  }, [applications, leaderboardDateFilter, leaderboardCustomMonth]);

  // Leaderboard statistics for all Executive HRs across branches
  const hrLeaderboardStats = useMemo(() => {
    const base = computeHrLeaderboardStats(hrs, filteredLeaderboardApps, filteredClosedApps);
    const selStats = computeHrLeaderboardStats(hrs, filteredLeaderboardApps, filteredSelectedApps);
    const selMap = new Map(selStats.map((s) => [s.id || s.referralCode, s.totalSelected || 0]));
    return base.map((b) => ({ ...b, totalSelected: selMap.get(b.id || b.referralCode) ?? 0 }));
  }, [hrs, filteredLeaderboardApps, filteredClosedApps, filteredSelectedApps]);

  const topSourcers = useMemo(() => {
    return [...hrLeaderboardStats].sort((a, b) => b.totalSourced - a.totalSourced);
  }, [hrLeaderboardStats]);

  const topSelected = useMemo(() => {
    return [...hrLeaderboardStats].sort((a, b) => b.totalSelected - a.totalSelected);
  }, [hrLeaderboardStats]);

  const topClosers = useMemo(() => {
    return [...hrLeaderboardStats].sort((a, b) => b.totalClosed - a.totalClosed);
  }, [hrLeaderboardStats]);

  const branchLeaderboardStats = useMemo(() => {
    return computeBranchLeaderboardStats(hrs, filteredLeaderboardApps, branches, filteredClosedApps);
  }, [hrs, filteredLeaderboardApps, branches, filteredClosedApps]);

  const activeRangeSubtext = useMemo(() => {
    return getActiveDateRangeSubtext(leaderboardDateFilter, leaderboardCustomMonth);
  }, [leaderboardDateFilter, leaderboardCustomMonth]);

  const monthOptions = useMemo(() => getRecentMonthOptions(12), []);

  // Bank stats for dashboard
  const bankStats = useMemo(() => {
    const counts = {};
    applications.forEach((app) => {
      const text = `${app.companyName || ''} ${app.jobTitle || ''}`.toLowerCase();
      let foundKey = 'other';
      for (const key of Object.keys(BANK_BRAND_COLORS)) {
        if (text.includes(key)) {
          foundKey = key;
          break;
        }
      }
      counts[foundKey] = (counts[foundKey] || 0) + 1;
    });
    return counts;
  }, [applications]);

  if (loading && !data) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#7c3aed" />
        <Text style={styles.loadingText}>Loading HR Manager Hub...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={styles.headerRoleBadge}>
              <Text style={styles.headerRoleText}>👑 HR MANAGER</Text>
            </View>
            <View style={styles.headerBranchBadge}>
              <Text style={styles.headerBranchText}>ALL BRANCHES</Text>
            </View>
          </View>
          <Text style={styles.headerTitle}>{currentUser?.name || 'HR Manager'}</Text>
          <Text style={styles.headerSubtitle}>Centralized Oversight & Operations</Text>
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={onLogout} activeOpacity={0.7}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs Navigation Row */}
      <View style={styles.tabsRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsScroll}>
          {[
            { key: 'dashboard', label: '📊 Dashboard' },
            { key: 'applied', label: `📄 Applied (${filteredApps.length})` },
            { key: 'hr_daily_reports', label: '📊 HR Reports' },
            { key: 'interviews', label: `📅 Interviews (${interviewsList.length})` },
            { key: 'hrs', label: `👥 Executive HRs (${hrs.length})` },
            { key: 'wfh', label: '🏠 WFH' },
            { key: 'teams', label: `🏢 Branches & Teams (${branches.length})` },
            { key: 'offers_targets', label: '🔥 Offers & Targets' },
            { key: 'assets', label: '📦 Assets' },
            { key: 'hr_attendance', label: '⏰ Attendance' },
            { key: 'hr_salary', label: '💰 Salary' },
            { key: 'office_expenses', label: '🧾 Expenses' },
            { key: 'it_team_reports', label: '💻 IT Reports' },
          ].map((t) => (
            <TouchableOpacity
              key={t.key}
              style={[styles.tabBtn, activeTab === t.key && styles.tabBtnActive]}
              onPress={() => setActiveTab(t.key)}
            >
              <Text style={[styles.tabBtnText, activeTab === t.key && styles.tabBtnTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {activeTab === 'wfh' ? (
        <AdminWfhScreen currentUser={currentUser} />
      ) : activeTab === 'assets' ? (
        <AssetsScreen currentUser={currentUser} userRole="hr_manager" />
      ) : activeTab === 'hr_attendance' || activeTab === 'hr_salary' ? (
        <HrAttendanceSalaryScreen
          currentUser={currentUser}
          userRole="hr_manager"
          defaultSection={activeTab === 'hr_salary' ? 'salary' : 'attendance'}
        />
      ) : activeTab === 'office_expenses' ? (
        <OfficeExpensesScreen currentUser={currentUser} userRole="hr_manager" />
      ) : activeTab === 'it_team_reports' ? (
        <ItTeamAdminScreen currentUser={currentUser} userRole="hr_manager" />
      ) : activeTab === 'hr_daily_reports' ? (
        <HrDailyReportScreen currentUser={currentUser} userRole="hr_manager" />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#7c3aed']} />}
        >
          {/* ===================== TAB 1: DASHBOARD ===================== */}
          {activeTab === 'dashboard' && (
            <View style={styles.tabContent}>
              <QuickAttendanceBar
                currentUser={currentUser}
                onOpenFullAttendance={() => setActiveTab('hr_attendance')}
              />
              {/* Hero Hub Banner */}
              <View style={styles.heroHub}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.heroHubTitle}>All-Branch Recruitment Hub</Text>
                  <Text style={styles.heroHubSub}>
                    Real-time pipeline tracking across Bangalore, Hosur, Coimbatore and all branches.
                  </Text>
                </View>
                <View style={styles.livePulseBadge}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>LIVE</Text>
                </View>
              </View>

              {/* 10 Clickable KPI Cards Grid (8 Admin Overview + 2 Branch/HR Cards) */}
              <View style={styles.kpiGrid}>
                <TouchableOpacity
                  style={[styles.kpiCard, { backgroundColor: '#fffbeb', borderColor: '#fde68a', borderTopColor: '#d97706', borderTopWidth: 4 }]}
                  onPress={() => {
                    setBranchFilter('all');
                    setStatusFilter('all');
                    setDateFilter('all');
                    setAppSearch('');
                    setActiveTab('applied');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.kpiLabel, { color: '#92400e' }]}>Applications Received</Text>
                  <Text style={[styles.kpiValue, { color: '#78350f' }]}>{kpis.totalApplications || applications.length}</Text>
                  <Text style={styles.kpiSub}>Active applications</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.kpiCard, { backgroundColor: '#f0fdf9', borderColor: '#a7f3d0', borderTopColor: '#059669', borderTopWidth: 4 }]}
                  onPress={() => {
                    setBranchFilter('all');
                    setStatusFilter('all');
                    setDateFilter('all');
                    setAppSearch('');
                    setActiveTab('applied');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.kpiLabel, { color: '#065f46' }]}>Total Candidates</Text>
                  <Text style={[styles.kpiValue, { color: '#064e3b' }]}>{kpis.totalCandidates || 147}</Text>
                  <Text style={styles.kpiSub}>Registered pool</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.kpiCard, { backgroundColor: '#eef2ff', borderColor: '#c7d2fe', borderTopColor: '#4338ca', borderTopWidth: 4 }]}
                  onPress={() => {
                    setBranchFilter('all');
                    setStatusFilter('processing');
                    setDateFilter('all');
                    setAppSearch('');
                    setActiveTab('applied');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.kpiLabel, { color: '#3730a3' }]}>Processing</Text>
                  <Text style={[styles.kpiValue, { color: '#312e81' }]}>{kpis.processingCandidates ?? 87}</Text>
                  <Text style={styles.kpiSub}>Active pipeline</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.kpiCard, { backgroundColor: '#fdf4ff', borderColor: '#f5d0fe', borderTopColor: '#9333ea', borderTopWidth: 4 }]}
                  onPress={() => setActiveTab('interviews')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.kpiLabel, { color: '#86198f' }]}>Interviews Scheduled</Text>
                  <Text style={[styles.kpiValue, { color: '#581c87' }]}>{interviewsList.length || kpis.interviewCandidates || 8}</Text>
                  <Text style={styles.kpiSub}>Live assessment rounds</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.kpiCard, { backgroundColor: '#ecfeff', borderColor: '#a5f3fc', borderTopColor: '#0891b2', borderTopWidth: 4 }]}
                  onPress={() => {
                    setBranchFilter('all');
                    setStatusFilter('document submission');
                    setDateFilter('all');
                    setAppSearch('');
                    setActiveTab('applied');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.kpiLabel, { color: '#155e75' }]}>Document Submission</Text>
                  <Text style={[styles.kpiValue, { color: '#164e63' }]}>{kpis.documentSubmissionCount ?? 16}</Text>
                  <Text style={styles.kpiSub}>Verification stage</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.kpiCard, { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0', borderTopColor: '#16a34a', borderTopWidth: 4 }]}
                  onPress={() => {
                    setBranchFilter('all');
                    setStatusFilter('selected');
                    setDateFilter('all');
                    setAppSearch('');
                    setActiveTab('applied');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.kpiLabel, { color: '#166534' }]}>Selected</Text>
                  <Text style={[styles.kpiValue, { color: '#14532d' }]}>{applications.filter(isApplicationSelected).length}</Text>
                  <Text style={styles.kpiSub}>Selected candidates</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.kpiCard, { backgroundColor: '#eef2ff', borderColor: '#c7d2fe', borderTopColor: '#4f46e5', borderTopWidth: 4 }]}
                  onPress={() => {
                    setBranchFilter('all');
                    setStatusFilter('closed');
                    setDateFilter('all');
                    setAppSearch('');
                    setActiveTab('applied');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.kpiLabel, { color: '#312e81' }]}>Closed</Text>
                  <Text style={[styles.kpiValue, { color: '#312e81' }]}>{applications.filter(isApplicationClosed).length}</Text>
                  <Text style={styles.kpiSub}>Joined Manipal / Cracket</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.kpiCard, { backgroundColor: '#fef2f2', borderColor: '#fecaca', borderTopColor: '#dc2626', borderTopWidth: 4 }]}
                  onPress={() => {
                    setBranchFilter('all');
                    setStatusFilter('rejected');
                    setDateFilter('all');
                    setAppSearch('');
                    setActiveTab('applied');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.kpiLabel, { color: '#991b1b' }]}>Rejected</Text>
                  <Text style={[styles.kpiValue, { color: '#7f1d1d' }]}>{kpis.rejectedCandidates ?? 48}</Text>
                  <Text style={styles.kpiSub}>Closed / Not interested</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.kpiCard, { backgroundColor: '#eff6ff', borderColor: '#bfdbfe', borderTopColor: '#2563eb', borderTopWidth: 4 }]}
                  onPress={() => {
                    setBranchFilter('all');
                    setStatusFilter('all');
                    setDateFilter('all');
                    setAppSearch('');
                    setActiveTab('applied');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.kpiLabel, { color: '#1e40af' }]}>Total Jobs ({kpis.activeJobs || 13} Active)</Text>
                  <Text style={[styles.kpiValue, { color: '#1e3a8a' }]}>{kpis.totalJobs || 17}</Text>
                  <Text style={styles.kpiSub}>Openings across banks</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.kpiCard, { borderTopColor: '#2563eb', borderTopWidth: 4 }]}
                  onPress={() => setActiveTab('teams')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.kpiLabel, { color: '#1d4ed8' }]}>Total Branches</Text>
                  <Text style={[styles.kpiValue, { color: '#1e3a8a' }]}>{kpis.totalBranches || branches.length}</Text>
                  <Text style={styles.kpiSub}>Active operations</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.kpiCard, { borderTopColor: '#7c3aed', borderTopWidth: 4 }]}
                  onPress={() => {
                    setHrBranchFilter('all');
                    setHrSearch('');
                    setActiveTab('hrs');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.kpiLabel, { color: '#6d28d9' }]}>Executive HRs</Text>
                  <Text style={[styles.kpiValue, { color: '#5b21b6' }]}>{kpis.totalHrs || hrs.length}</Text>
                  <Text style={styles.kpiSub}>Across all teams</Text>
                </TouchableOpacity>
              </View>

              {/* Branch Performance Cards */}
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>🏢 Branch Performance Overview</Text>
                <Text style={styles.sectionSub}>Performance summary by branch</Text>
              </View>

              {branches.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>No branches registered yet.</Text>
                </View>
              ) : (
                branches.map((b, idx) => {
                  const bName = b.branchName || b.branch || 'Branch';
                  return (
                    <View key={b.branchId || bName || idx} style={styles.branchCard}>
                      <View style={styles.branchHeaderRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.branchCardTitle}>📍 {bName.toUpperCase()}</Text>
                          <Text style={styles.branchCardManager}>
                            Manager: <Text style={{ fontWeight: '700', color: '#0f172a' }}>{b.managerName || 'Assigned Manager'}</Text>
                          </Text>
                        </View>
                        <TouchableOpacity
                          style={styles.branchViewBtn}
                          onPress={() => {
                            setBranchFilter(bName);
                            setStatusFilter('all');
                            setActiveTab('applied');
                          }}
                        >
                          <Text style={styles.branchViewBtnText}>View Candidates ➔</Text>
                        </TouchableOpacity>
                      </View>

                      <View style={styles.branchStatsRow}>
                        <View style={styles.branchStatItem}>
                          <Text style={styles.branchStatVal}>{b.totalTls ?? b.teamLeadersCount ?? 0}</Text>
                          <Text style={styles.branchStatLbl}>TLs</Text>
                        </View>
                        <View style={styles.branchStatItem}>
                          <Text style={styles.branchStatVal}>{b.totalHrs ?? b.hrsCount ?? 0}</Text>
                          <Text style={styles.branchStatLbl}>HRs</Text>
                        </View>
                        <View style={styles.branchStatItem}>
                          <Text style={[styles.branchStatVal, { color: '#2563eb' }]}>{b.totalApplications ?? b.applicationsCount ?? 0}</Text>
                          <Text style={styles.branchStatLbl}>Applied</Text>
                        </View>
                        <View style={styles.branchStatItem}>
                          <Text style={[styles.branchStatVal, { color: '#16a34a' }]}>{b.selectedCandidates ?? b.selectedCount ?? 0}</Text>
                          <Text style={styles.branchStatLbl}>Selected</Text>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}

              {/* 3 Leadership Boards: Top Applications Received, Top Closers, and Branch Top Applications Received */}
              {/* 📅 Period Filter Chips Bar for Leaderboards */}
              <View style={styles.leaderboardFilterWrap}>
                <View style={styles.leaderboardFilterHeader}>
                  <Text style={styles.leaderboardFilterTitle}>📅 Filter Leaderboards</Text>
                  <Text style={styles.leaderboardFilterSubtext}>({activeRangeSubtext})</Text>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.leaderboardChipsContainer}
                >
                  {LEADERBOARD_DATE_FILTERS.map((f) => {
                    const isSelected = leaderboardDateFilter === f.id;
                    return (
                      <TouchableOpacity
                        key={f.id}
                        style={[styles.leaderboardChip, isSelected && styles.leaderboardChipActive]}
                        onPress={() => setLeaderboardDateFilter(f.id)}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.leaderboardChipText, isSelected && styles.leaderboardChipTextActive]}>
                          {f.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {leaderboardDateFilter === 'month_wise' && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.monthChipsContainer}
                  >
                    {monthOptions.map((m) => {
                      const isMonthActive = leaderboardCustomMonth === m.value;
                      return (
                        <TouchableOpacity
                          key={m.value}
                          style={[styles.monthChip, isMonthActive && styles.monthChipActive]}
                          onPress={() => setLeaderboardCustomMonth(m.value)}
                          activeOpacity={0.7}
                        >
                          <Text style={[styles.monthChipText, isMonthActive && styles.monthChipTextActive]}>
                            {m.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                )}
              </View>

              {/* 1. 🏢 Branch Top Applications Received */}
              <View style={styles.webBoardCard}>
                <View style={styles.webBoardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.webBoardTitle}>
                      🏢 Branch Top Applications{' '}
                      <Text style={styles.webBoardCountPill}>({branchLeaderboardStats.length} Branches)</Text>
                    </Text>
                    <Text style={styles.webBoardSub}>
                      {activeRangeSubtext} • Ranked by applications received across branches
                    </Text>
                  </View>
                </View>

                {branchLeaderboardStats.length === 0 ? (
                  <Text style={styles.emptyText}>No branches found yet.</Text>
                ) : (
                  branchLeaderboardStats.map((branch, idx) => {
                    const isScored = Number(branch.totalSourced || 0) > 0;
                    const borderCol = idx === 0 ? '#d946ef' : idx === 1 ? '#6366f1' : '#8b5cf6';
                    const avatarBg = idx === 0 ? '#f5d0fe' : idx === 1 ? '#e0e7ff' : '#ede9fe';

                    return (
                      <TouchableOpacity
                        key={branch.branch || idx}
                        style={[
                          styles.webBoardRow,
                          {
                            backgroundColor: idx === 0 ? '#16a34a' : idx === 1 ? '#dc2626' : '#ea580c',
                            borderColor: 'rgba(255, 255, 255, 0.25)',
                            borderWidth: 1,
                            borderRadius: 16,
                            shadowColor: idx === 0 ? '#16a34a' : '#dc2626',
                            shadowOffset: { width: 0, height: 4 },
                            shadowOpacity: 0.25,
                            shadowRadius: 8,
                            elevation: 4,
                          }
                        ]}
                        onPress={() => {
                          setBranchFilter(branch.branch.toLowerCase());
                          setActiveTab('applied');
                        }}
                        activeOpacity={0.7}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                          <View style={{ position: 'relative', marginRight: 12 }}>
                            <View style={[styles.webAvatarCircle, { backgroundColor: isScored ? avatarBg : '#f1f5f9', borderColor: isScored ? borderCol : '#e2e8f0' }]}>
                              <Image source={require('../../assets/images/logos/fic_branch_logo.png')} style={{ width: 28, height: 28, resizeMode: 'contain' }} />
                            </View>
                            {idx < 3 && isScored && (
                              <View style={[styles.webRankBadge, { backgroundColor: borderCol }]}>
                                <Text style={styles.webRankBadgeText}>{idx + 1}</Text>
                              </View>
                            )}
                          </View>

                          <View style={{ flex: 1 }}>
                            <Text style={[styles.webHrName, { color: "#ffffff", fontWeight: "800" }]}>{String(branch.branch || '').replace(/\s*branch\s*$/i, '')}</Text>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                              <Text style={{ fontSize: 10, color: "rgba(255, 255, 255, 0.9)", fontWeight: "600" }}>👥 {branch.hrCount} HRs</Text>
                              <Text style={{ fontSize: 10, color: "#ffffff", fontWeight: "800" }}>• 🏆 {branch.totalClosed} Closed</Text>
                            </View>
                          </View>
                        </View>

                        <View style={[styles.webScoreBox, { backgroundColor: "rgba(255, 255, 255, 0.22)", borderColor: "rgba(255, 255, 255, 0.35)", borderWidth: 1 }]}>
                          <Text style={[styles.webScoreVal, { color: "#ffffff", fontWeight: "900" }]}>{branch.totalSourced}</Text>
                          <Text style={[styles.webScoreLbl, { color: "rgba(255, 255, 255, 0.9)" }]}>Applied</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>


              {/* 2. 🚀 Top Applications Received */}
              <View style={styles.webBoardCard}>
                <View style={styles.webBoardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.webBoardTitle}>
                      🚀 Top Applications Received{' '}
                      <Text style={styles.webBoardCountPill}>({topSourcers.length} Executive HRs)</Text>
                    </Text>
                    <Text style={styles.webBoardSub}>
                      {activeRangeSubtext} • Ranked by total applications sourced across all branches
                    </Text>
                  </View>
                </View>

                {topSourcers.length === 0 ? (
                  <Text style={styles.emptyText}>No HRs found yet.</Text>
                ) : (
                  topSourcers.map((hr, idx) => {
                    const isScored = Number(hr.totalSourced || 0) > 0;
                    const initial = (hr.name || 'H').substring(0, 2).toUpperCase();
                    const avatarBg = idx === 0 ? '#fef08a' : idx === 1 ? '#e2e8f0' : idx === 2 ? '#fed7aa' : '#f1f5f9';
                    const avatarColor = idx === 0 ? '#a16207' : idx === 1 ? '#475569' : idx === 2 ? '#9a3412' : '#64748b';
                    const borderCol = idx === 0 ? '#eab308' : idx === 1 ? '#94a3b8' : idx === 2 ? '#f97316' : '#e2e8f0';

                    return (
                      <TouchableOpacity
                        key={hr.id || idx}
                        style={styles.webBoardRow}
                        onPress={() => {
                          setBranchFilter('all');
                          setHrFilter(hr.referralCode || 'all');
                          setStatusFilter('all');
                          setActiveTab('applied');
                        }}
                        activeOpacity={0.7}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                          <View style={{ position: 'relative', marginRight: 12 }}>
                            <View style={[styles.webAvatarCircle, { backgroundColor: avatarBg, borderColor: borderCol }]}>
                              <Text style={[styles.webAvatarText, { color: avatarColor }]}>{initial}</Text>
                            </View>
                            {idx < 3 && (
                              <View style={[styles.webRankBadge, { backgroundColor: borderCol }]}>
                                <Text style={styles.webRankBadgeText}>{idx + 1}</Text>
                              </View>
                            )}
                          </View>

                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                              <Text style={styles.webHrName}>{hr.name}</Text>
                              {idx === 0 && <Text style={{ fontSize: 13 }}>👑</Text>}
                            </View>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                              <View style={styles.webCodeBox}>
                                <Text style={styles.webCodeText}>{hr.referralCode || 'N/A'}</Text>
                              </View>
                              {hr.branchName ? (
                                <Text style={{ fontSize: 10, color: '#2563eb', fontWeight: '700' }}>📍 {hr.branchName}</Text>
                              ) : null}
                            </View>
                          </View>
                        </View>

                        <View style={styles.webScoreBox}>
                          <Text style={styles.webScoreVal}>{hr.totalSourced}</Text>
                          <Text style={styles.webScoreLbl}>Applied</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>

              {/* 2. 🏆 Top Selected (Selected Only) */}
              <View style={styles.webBoardCard}>
                <View style={styles.webBoardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.webBoardTitle}>
                      🏆 Top Selected{' '}
                      <Text style={styles.webBoardCountPill}>({topSelected.length} Executive HRs - Selected Only)</Text>
                    </Text>
                    <Text style={styles.webBoardSub}>
                      {activeRangeSubtext} • Ranked by Selected candidates only across all branches
                    </Text>
                  </View>
                </View>

                {topSelected.length === 0 ? (
                  <Text style={styles.emptyText}>No HRs found yet.</Text>
                ) : (
                  topSelected.map((hr, idx) => {
                    const isScored = Number(hr.totalSelected || 0) > 0;
                    const initial = (hr.name || 'H').substring(0, 2).toUpperCase();
                    return (
                      <TouchableOpacity
                        key={`sel-${hr.id || idx}`}
                        style={styles.webBoardRow}
                        onPress={() => {
                          setBranchFilter('all');
                          setHrFilter(hr.referralCode || 'all');
                          setStatusFilter('selected');
                          setActiveTab('applied');
                        }}
                        activeOpacity={0.7}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                          <View style={[styles.webAvatarCircle, { backgroundColor: isScored ? '#dbeafe' : '#f1f5f9', borderColor: isScored ? '#93c5fd' : '#e2e8f0', marginRight: 12 }]}>
                            <Text style={[styles.webAvatarText, { color: isScored ? '#1d4ed8' : '#64748b' }]}>{initial}</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.webHrName}>{hr.name}</Text>
                            <View style={styles.webCodeBox}>
                              <Text style={styles.webCodeText}>{hr.referralCode || 'N/A'}</Text>
                            </View>
                          </View>
                        </View>
                        <View style={[styles.webScoreBox, { backgroundColor: isScored ? '#dbeafe' : '#f1f5f9' }]}>
                          <Text style={[styles.webScoreVal, { color: isScored ? '#1d4ed8' : '#94a3b8' }]}>{hr.totalSelected || 0}</Text>
                          <Text style={styles.webScoreLbl}>Selected</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>

              {/* 3. 🤝 Top Closers (Joined & Closed Only) */}
              <View style={styles.webBoardCard}>
                <View style={styles.webBoardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.webBoardTitle}>
                      🤝 Top Closers{' '}
                      <Text style={styles.webBoardCountPill}>({topClosers.length} Executive HRs - Joined & Closed)</Text>
                    </Text>
                    <Text style={styles.webBoardSub}>
                      {activeRangeSubtext} • Ranked by Joined / Closed candidates across all branches
                    </Text>
                  </View>
                </View>

                {topClosers.length === 0 ? (
                  <Text style={styles.emptyText}>No HRs found yet.</Text>
                ) : (
                  topClosers.map((hr, idx) => {
                    const isScored = Number(hr.totalClosed || 0) > 0;
                    const initial = (hr.name || 'H').substring(0, 2).toUpperCase();
                    const avatarBg = idx === 0 ? '#fef08a' : idx === 1 ? '#e2e8f0' : idx === 2 ? '#fed7aa' : '#f1f5f9';
                    const avatarColor = idx === 0 ? '#a16207' : idx === 1 ? '#475569' : idx === 2 ? '#9a3412' : '#64748b';
                    const borderCol = idx === 0 ? '#eab308' : idx === 1 ? '#94a3b8' : idx === 2 ? '#f97316' : '#e2e8f0';

                    return (
                      <TouchableOpacity
                        key={hr.id || idx}
                        style={styles.webBoardRow}
                        onPress={() => {
                          setBranchFilter('all');
                          setHrFilter(hr.referralCode || 'all');
                          setStatusFilter('selected');
                          setActiveTab('applied');
                        }}
                        activeOpacity={0.7}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                          <View style={{ position: 'relative', marginRight: 12 }}>
                            <View style={[styles.webAvatarCircle, { backgroundColor: avatarBg, borderColor: borderCol }]}>
                              <Text style={[styles.webAvatarText, { color: avatarColor }]}>{initial}</Text>
                            </View>
                            {idx < 3 && (
                              <View style={[styles.webRankBadge, { backgroundColor: borderCol }]}>
                                <Text style={styles.webRankBadgeText}>{idx + 1}</Text>
                              </View>
                            )}
                          </View>

                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                              <Text style={styles.webHrName}>{hr.name}</Text>
                              {idx === 0 && <Text style={{ fontSize: 13 }}>🏆</Text>}
                            </View>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                              <View style={styles.webCodeBox}>
                                <Text style={styles.webCodeText}>{hr.referralCode || 'N/A'}</Text>
                              </View>
                              {hr.branchName ? (
                                <Text style={{ fontSize: 10, color: '#2563eb', fontWeight: '700' }}>📍 {hr.branchName}</Text>
                              ) : null}
                            </View>
                            {Number(hr.agentClosed || 0) > 0 && (
                              <Text style={{ fontSize: 10, fontWeight: '700', color: '#7c3aed', marginTop: 2 }}>
                                🤝 Direct: {hr.directClosed || 0} • Agent: {hr.agentClosed} • Total: {hr.totalClosed}
                              </Text>
                            )}
                          </View>
                        </View>

                        <View style={[styles.webScoreBox, { backgroundColor: isScored ? '#dcfce7' : '#f1f5f9' }]}>
                          <Text style={[styles.webScoreVal, { color: isScored ? '#16a34a' : '#94a3b8' }]}>{hr.totalClosed}</Text>
                          <Text style={styles.webScoreLbl}>Closed</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>

              {/* Top Banking Partners */}
              <View style={[styles.sectionHeader, { marginTop: 18 }]}>
                <Text style={styles.sectionTitle}>🏦 Banking Partners Pipeline</Text>
                <Text style={styles.sectionSub}>Candidates distribution across financial partners</Text>
              </View>

              <View style={styles.bankGrid}>
                {[
                  { name: 'Axis Bank', key: 'axis', color: '#97144D' },
                  { name: 'Kotak Bank', key: 'kotak', color: '#ED1C24' },
                  { name: 'Bandhan Bank', key: 'bandhan', color: '#002E6E' },
                  { name: 'IDFC First', key: 'idfc', color: '#9C1D26' },
                  { name: 'Suryoday SF', key: 'suryoday', color: '#E84B18' },
                  { name: 'HDFC Bank', key: 'hdfc', color: '#004C8F' },
                ].map((bank) => (
                  <View key={bank.key} style={[styles.bankCard, { borderLeftColor: bank.color, borderLeftWidth: 4 }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {getBankLogo(bank.key) && (
                        <Image source={getBankLogo(bank.key)} style={{ width: 18, height: 18, resizeMode: 'contain' }} />
                      )}
                      <Text style={styles.bankCardName}>{bank.name}</Text>
                    </View>
                    <Text style={[styles.bankCardVal, { color: bank.color }]}>{bankStats[bank.key] || 0}</Text>
                    <Text style={styles.bankCardSub}>candidates</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* ===================== TAB 2: APPLIED ===================== */}
          {activeTab === 'applied' && (
            <View style={styles.tabContent}>
              {/* Search Input */}
              <View style={styles.searchBox}>
                <Text style={{ fontSize: 14 }}>🔍</Text>
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search candidates, job, branch, HR..."
                  value={appSearch}
                  onChangeText={setAppSearch}
                  placeholderTextColor="#94a3b8"
                />
                {appSearch ? (
                  <TouchableOpacity onPress={() => setAppSearch('')}>
                    <Text style={{ color: '#94a3b8', fontSize: 13, fontWeight: '700' }}>✕</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {/* Quick Date Filters with live count badges */}
              <View style={styles.pillsScrollWrapper}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsRow}>
                  {[
                    { key: 'all', label: `All (${dateCounts.all})` },
                    { key: 'today', label: `Today (${dateCounts.today})` },
                    { key: 'yesterday', label: `Yesterday (${dateCounts.yesterday})` },
                    { key: 'last7', label: `Last 7D (${dateCounts.last7})` },
                  ].map((d) => (
                    <TouchableOpacity
                      key={d.key}
                      style={[styles.pillBtn, dateFilter === d.key && styles.pillBtnActive]}
                      onPress={() => setDateFilter(d.key)}
                    >
                      <Text style={[styles.pillText, dateFilter === d.key && styles.pillTextActive]}>
                        {d.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Branch Filter Pills */}
              <View style={styles.pillsScrollWrapper}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsRow}>
                  <TouchableOpacity
                    style={[styles.branchPill, branchFilter === 'all' && styles.branchPillActive]}
                    onPress={() => setBranchFilter('all')}
                  >
                    <Text style={[styles.branchPillText, branchFilter === 'all' && styles.branchPillTextActive]}>
                      🌐 All Branches ({applications.length})
                    </Text>
                  </TouchableOpacity>
                  {uniqueBranches.map((br) => {
                    const count = applications.filter((a) => (a.branch || a.branchName || '').toLowerCase() === br.toLowerCase()).length;
                    return (
                      <TouchableOpacity
                        key={br}
                        style={[styles.branchPill, branchFilter.toLowerCase() === br.toLowerCase() && styles.branchPillActive]}
                        onPress={() => setBranchFilter(br)}
                      >
                        <Text style={[styles.branchPillText, branchFilter.toLowerCase() === br.toLowerCase() && styles.branchPillTextActive]}>
                          📍 {br} ({count})
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Status Filter Pills */}
              <View style={styles.pillsScrollWrapper}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsRow}>
                  {[
                    { key: 'all', label: 'All Status' },
                    { key: 'in_screening', label: 'In Screening' },
                    { key: 'applied', label: 'Applied' },
                    { key: 'shortlisted', label: 'Shortlisted' },
                    { key: 'interview', label: 'Interview Scheduled' },
                    { key: 'selected', label: 'Selected' },
                    { key: 'closed', label: 'Closed' },
                    { key: 'rejected', label: 'Rejected' },
                  ].map((s) => (
                    <TouchableOpacity
                      key={s.key}
                      style={[styles.statusPill, statusFilter === s.key && styles.statusPillActive]}
                      onPress={() => setStatusFilter(s.key)}
                    >
                      <Text style={[styles.statusPillText, statusFilter === s.key && styles.statusPillTextActive]}>
                        {s.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Candidates List */}
              {filteredApps.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>No applications found matching filters.</Text>
                </View>
              ) : (
                filteredApps.map((app) => {
                  const cardBg = getBankCardBg(app.companyName, app.jobTitle);
                  const badge = getStatusBadge(app.status);
                  const bankLogo = getBankLogo(app.companyName || app.jobTitle);
                  const paymentAmt = getAppPaymentAmount(app);
                  const candidateName = app.candidateName || 'Candidate';
                  const appNumber = app.applicationNumber || `#APP-${String(app.id || '').slice(-6)}`;
                  const candidateMobile = app.candidateMobile;
                  const candidateEmail = app.candidateEmail;
                  const candidateExp = app.candidateExperience || 'Fresher';
                  const candidateLocation = app.candidateLocation;
                  const candidateDob = app.candidateDOB || app.candidateDob || app.dob || app.candidateQualification;
                  const hrName = app.hrName || app.referringHrName || 'Direct';

                  const formattedDate = app.appliedAt
                    ? new Date(app.appliedAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                    : '-';

                  const formattedTime = app.appliedAt
                    ? new Date(app.appliedAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true,
                    })
                    : '';

                  return (
                    <View key={app.id} style={[styles.gradientCard, { backgroundColor: cardBg }]}>
                      {/* Decorative glow overlay */}
                      <View style={styles.cardGlowOverlay} />

                      {/* Top Row: Candidate Name + Bank Badge + Status Badge */}
                      <View style={styles.cardHeaderRow}>
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={styles.cardCandidateName}>{candidateName}</Text>
                          <View style={styles.cardRoleRow}>
                            <Text style={styles.cardJobTitle} numberOfLines={1}>
                              {app.jobTitle || 'Executive'}
                            </Text>
                            <View style={styles.cardBankBadge}>
                              {bankLogo && (
                                <Image source={bankLogo} style={{ width: 14, height: 14, resizeMode: 'contain', marginRight: 4 }} />
                              )}
                              <Text style={styles.cardBankBadgeText}>
                                {app.companyName || 'Banking Partner'}
                              </Text>
                            </View>
                          </View>
                        </View>

                        {isCandidateSelected(app.status) ? (
                          <FicClosedSeal app={app} />
                        ) : (
                          <View style={[styles.cardStatusBadge, { backgroundColor: badge.bg }]}>
                            <Text style={[styles.cardStatusBadgeText, { color: badge.text }]}>
                              ● {badge.label}
                            </Text>
                          </View>
                        )}
                      </View>

                      {/* Meta line: App ID on left, Applied Date on right */}
                      <View style={styles.cardMetaRow}>
                        <Text style={styles.cardJobNumber}>#{appNumber}</Text>
                        <Text style={styles.cardDateTime}>
                          {formattedDate} {formattedTime ? `• 🕒 ${formattedTime}` : ''}
                        </Text>
                      </View>

                      {/* Hierarchy Tags: Branch + Partner + Referring HR + TL */}
                      <View style={styles.metaTagsRow}>
                        <View style={styles.branchTag}>
                          <Text style={styles.branchTagText}>🏢 {app.branchName || app.branch || 'Main Branch'}</Text>
                        </View>
                        {app.partnerName ? (
                          <View style={styles.partnerTag}>
                            <Text style={styles.partnerTagText}>🤝 Partner: {app.partnerName} ({app.referredBy})</Text>
                          </View>
                        ) : null}
                        <View style={styles.hrTag}>
                          <Text style={styles.hrTagText}>👤 HR: {hrName}</Text>
                        </View>
                        {(app.tlName || app.referringTlName) && (app.tlName || app.referringTlName) !== 'Unassigned' && (
                          <View style={styles.tlTag}>
                            <Text style={styles.tlTagText}>👥 TL: {app.tlName || app.referringTlName}</Text>
                          </View>
                        )}
                      </View>

                      {/* Details Pill Grid: Mobile, Email, Experience, Location, DOB, Resume */}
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
                            <Text style={styles.cardPillText}>✉️ {candidateEmail}</Text>
                          </TouchableOpacity>
                        ) : null}

                        <View style={styles.cardPill}>
                          <Text style={styles.cardPillText}>💼 {candidateExp}</Text>
                        </View>

                        {candidateLocation ? (
                          <View style={styles.cardPill}>
                            <Text style={styles.cardPillText}>🏙️ {candidateLocation}</Text>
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

                      {/* Fee & Reference Bar */}
                      <View style={styles.cardHrFeeBar}>
                        <View style={styles.hrRefWrap}>
                          {app.partnerName ? (
                            <Text style={styles.hrRefName}>🤝 {app.partnerName} • <Text style={{ color: '#64748b', fontWeight: '600' }}>HR: {hrName}</Text></Text>
                          ) : (
                            <>
                              <Text style={styles.hrRefLabel}>HR: </Text>
                              <Text style={styles.hrRefName}>{hrName}</Text>
                            </>
                          )}
                        </View>

                        <View style={styles.feeWrap}>
                          <Text style={styles.feeLabel}>Fee: </Text>
                          <Text style={styles.feeValue}>₹{paymentAmt}</Text>
                          {Number(app.incentiveAmount) > 0 ? (
                            <Text style={styles.feeIncentive}> (Inc: ₹{app.incentiveAmount})</Text>
                          ) : null}
                        </View>
                      </View>

                      {/* Action Buttons */}
                      <View style={styles.cardActionRow}>
                        {candidateMobile ? (
                          <TouchableOpacity
                            style={styles.callActionBtn}
                            onPress={() => Linking.openURL(`tel:${candidateMobile}`)}
                            activeOpacity={0.8}
                          >
                            <Text style={styles.callActionText}>📞 Call</Text>
                          </TouchableOpacity>
                        ) : null}

                        {candidateMobile ? (
                          <TouchableOpacity
                            style={styles.waActionBtn}
                            onPress={() => {
                              const num = String(candidateMobile).replace(/[^0-9]/g, '');
                              Linking.openURL(`https://wa.me/91${num}`);
                            }}
                            activeOpacity={0.8}
                          >
                            <Text style={styles.waActionText}>💬 WhatsApp</Text>
                          </TouchableOpacity>
                        ) : null}

                        <TouchableOpacity
                          style={styles.updateStatusBtn}
                          onPress={() => {
                            setSelectedApp(app);
                            setNewStatus(app.status || 'Shortlisted');
                            setInterviewDate(app.interviewDate || '');
                            setStatusModalVisible(true);
                          }}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.updateStatusBtnText}>✏️ Status</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          )}

          {/* ===================== TAB 3: INTERVIEWS ===================== */}
          {activeTab === 'interviews' && (
            <View style={styles.tabContent}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>📅 Scheduled Interviews ({interviewsList.length})</Text>
                <Text style={styles.sectionSub}>All-branch candidate interviews queue</Text>
              </View>

              {interviewsList.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>No interviews scheduled currently.</Text>
                </View>
              ) : (
                interviewsList.map((app) => (
                  <View key={app.id} style={styles.interviewCard}>
                    <View style={styles.interviewHeaderRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.interviewCandidateName}>{app.candidateName}</Text>
                        <Text style={styles.interviewJobTitle}>
                          {app.jobTitle} • <Text style={{ color: '#7c3aed', fontWeight: '700' }}>{app.companyName}</Text>
                        </Text>
                      </View>
                      <View style={styles.branchTag}>
                        <Text style={styles.branchTagText}>📍 {app.branchName || app.branch || 'Branch'}</Text>
                      </View>
                    </View>

                    <View style={styles.interviewDateBox}>
                      <Text style={styles.interviewDateText}>
                        🕒 {app.interviewDate || 'Schedule Confirmed / Pending Time'}
                      </Text>
                      <Text style={styles.interviewHrRef}>HR Referrer: {app.hrName || app.referringHrName || 'Direct'}</Text>
                    </View>

                    <View style={styles.cardActionsRow}>
                      {app.candidateMobile && (
                        <TouchableOpacity
                          style={styles.callActionBtn}
                          onPress={() => Linking.openURL(`tel:${app.candidateMobile}`)}
                        >
                          <Text style={styles.callActionText}>📞 Call</Text>
                        </TouchableOpacity>
                      )}
                      {app.candidateMobile && (
                        <TouchableOpacity
                          style={styles.waActionBtn}
                          onPress={() => {
                            const num = String(app.candidateMobile).replace(/[^0-9]/g, '');
                            Linking.openURL(`https://wa.me/91${num}`);
                          }}
                        >
                          <Text style={styles.waActionText}>💬 WhatsApp</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={styles.statusActionBtn}
                        onPress={() => {
                          setSelectedApp(app);
                          setNewStatus(app.status || 'Interview Scheduled');
                          setInterviewDate(app.interviewDate || '');
                          setStatusModalVisible(true);
                        }}
                      >
                        <Text style={styles.statusActionText}>✏️ Update</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </View>
          )}

          {/* ===================== TAB 4: EXECUTIVE HRS ===================== */}
          {activeTab === 'hrs' && (
            <View style={styles.tabContent}>
              {/* Search HRs */}
              <View style={styles.searchBox}>
                <Text style={{ fontSize: 14 }}>🔍</Text>
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search HR by name, code, branch..."
                  value={hrSearch}
                  onChangeText={setHrSearch}
                  placeholderTextColor="#94a3b8"
                />
              </View>

              {/* HR Branch Filter */}
              <View style={styles.pillsScrollWrapper}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsRow}>
                  <TouchableOpacity
                    style={[styles.branchPill, hrBranchFilter === 'all' && styles.branchPillActive]}
                    onPress={() => setHrBranchFilter('all')}
                  >
                    <Text style={[styles.branchPillText, hrBranchFilter === 'all' && styles.branchPillTextActive]}>
                      All Branches ({hrs.length})
                    </Text>
                  </TouchableOpacity>
                  {uniqueBranches.map((br) => {
                    const count = hrs.filter((h) => (h.branchName || h.branch || '').toLowerCase() === br.toLowerCase()).length;
                    return (
                      <TouchableOpacity
                        key={br}
                        style={[styles.branchPill, hrBranchFilter.toLowerCase() === br.toLowerCase() && styles.branchPillActive]}
                        onPress={() => setHrBranchFilter(br)}
                      >
                        <Text style={[styles.branchPillText, hrBranchFilter.toLowerCase() === br.toLowerCase() && styles.branchPillTextActive]}>
                          📍 {br} ({count})
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {filteredHrs.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>No HR executives found.</Text>
                </View>
              ) : (
                filteredHrs.map((hr) => {
                  const hrCandidates = applications.filter(
                    (a) => String(a.referredBy || '').toUpperCase() === String(hr.referralCode || '').toUpperCase()
                  );
                  return (
                    <View key={hr.id} style={styles.hrCard}>
                      <View style={styles.hrHeaderRow}>
                        <View style={styles.hrAvatarCircle}>
                          <Text style={styles.hrAvatarText}>{(hr.name || 'H')[0].toUpperCase()}</Text>
                        </View>
                        <View style={{ flex: 1, marginLeft: 10 }}>
                          <Text style={styles.hrNameText}>{hr.name}</Text>
                          <Text style={styles.hrEmailText}>{hr.email}</Text>
                          <View style={{ flexDirection: 'row', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                            <View style={styles.branchTag}>
                              <Text style={styles.branchTagText}>📍 {hr.branchName || hr.branch || 'Branch'}</Text>
                            </View>
                            <View style={styles.codeTag}>
                              <Text style={styles.codeTagText}>Code: {hr.referralCode || 'N/A'}</Text>
                            </View>
                          </View>
                        </View>
                        <View style={styles.hrCountBadge}>
                          <Text style={styles.hrCountVal}>{hr.applicationsCount ?? hrCandidates.length}</Text>
                          <Text style={styles.hrCountLbl}>sourced</Text>
                        </View>
                      </View>

                      {(hr.tlName || hr.teamLeaderName) && (
                        <View style={styles.tlReportingBox}>
                          <Text style={styles.tlReportingText}>
                            Supervising TL: <Text style={{ fontWeight: '700', color: '#0f172a' }}>{hr.tlName || hr.teamLeaderName}</Text>
                          </Text>
                        </View>
                      )}

                      <View style={styles.cardActionsRow}>
                        {hr.mobile && (
                          <TouchableOpacity
                            style={styles.callActionBtn}
                            onPress={() => Linking.openURL(`tel:${hr.mobile}`)}
                          >
                            <Text style={styles.callActionText}>📞 Call HR</Text>
                          </TouchableOpacity>
                        )}
                        <TouchableOpacity
                          style={styles.viewCandidatesActionBtn}
                          onPress={() => {
                            setBranchFilter('all');
                            setStatusFilter('all');
                            setDateFilter('all');
                            setAppSearch(hr.referralCode || hr.name);
                            setActiveTab('applied');
                          }}
                        >
                          <Text style={styles.viewCandidatesActionText}>View Candidates ({hr.applicationsCount ?? hrCandidates.length}) ➔</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          )}

          {/* ===================== TAB 5: BRANCHES & TEAMS ===================== */}
          {activeTab === 'teams' && (
            <View style={styles.tabContent}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>🏢 Branch Command Hierarchy</Text>
                <Text style={styles.sectionSub}>Full company structure (Branch ➔ Manager ➔ TLs ➔ HRs)</Text>
              </View>

              {branches.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>No branches available.</Text>
                </View>
              ) : (
                branches.map((b, idx) => {
                  const bName = b.branchName || b.branch || 'Branch';
                  const bTls = teamLeaders.filter(
                    (t) => t.branchManagerId === b.branchId || (t.branchName || t.branch || '').toLowerCase() === bName.toLowerCase()
                  );
                  const bHrs = hrs.filter(
                    (h) => h.branchManagerId === b.branchId || (h.branchName || h.branch || '').toLowerCase() === bName.toLowerCase()
                  );
                  const isExpanded = expandedBranch === bName;

                  return (
                    <View key={b.branchId || bName || idx} style={styles.teamBranchCard}>
                      <TouchableOpacity
                        style={styles.teamBranchHeader}
                        onPress={() => setExpandedBranch(isExpanded ? null : bName)}
                        activeOpacity={0.8}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.teamBranchTitle}>📍 {bName.toUpperCase()} BRANCH</Text>
                          <Text style={styles.teamBranchSub}>
                            Manager: {b.managerName || 'Assigned Manager'} • {bTls.length} TLs • {bHrs.length} HRs
                          </Text>
                        </View>
                        <Text style={styles.expandChevron}>{isExpanded ? '▲' : '▼'}</Text>
                      </TouchableOpacity>

                      {isExpanded && (
                        <View style={styles.teamBranchBody}>
                          {/* Team Leaders */}
                          <Text style={styles.teamSectionLabel}>TEAM LEADERS ({bTls.length})</Text>
                          {bTls.length === 0 ? (
                            <Text style={styles.emptySubText}>No TLs in this branch.</Text>
                          ) : (
                            bTls.map((tl) => {
                              const tlHrs = bHrs.filter((h) => h.teamLeaderId === tl.id);
                              return (
                                <View key={tl.id} style={styles.teamTlRow}>
                                  <View style={{ flex: 1 }}>
                                    <Text style={styles.teamTlName}>🛡️ {tl.name}</Text>
                                    <Text style={styles.teamTlMeta}>{tl.email} • {tlHrs.length} HRs assigned</Text>
                                  </View>
                                </View>
                              );
                            })
                          )}

                          {/* Executive HRs */}
                          <Text style={[styles.teamSectionLabel, { marginTop: 12 }]}>EXECUTIVE HRS ({bHrs.length})</Text>
                          {bHrs.length === 0 ? (
                            <Text style={styles.emptySubText}>No HRs in this branch.</Text>
                          ) : (
                            bHrs.map((h) => (
                              <View key={h.id} style={styles.teamHrRow}>
                                <Text style={styles.teamHrName}>👤 {h.name}</Text>
                                <Text style={styles.teamHrCode}>Code: {h.referralCode || 'N/A'}</Text>
                              </View>
                            ))
                          )}
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </View>
          )}

          {/* ===================== TAB 6: OFFERS & TARGETS 🔥 ===================== */}
          {activeTab === 'offers_targets' && (
            <View style={styles.tabContent}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>🔥 Active Offers & Campaign Targets</Text>
                <Text style={styles.sectionSub}>Company incentives & requirement campaigns</Text>
              </View>

              {campaignsLoading ? (
                <ActivityIndicator size="small" color="#7c3aed" style={{ marginVertical: 20 }} />
              ) : campaigns.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>No active campaigns published currently.</Text>
                </View>
              ) : (
                campaigns.map((camp) => (
                  <View key={camp.id} style={styles.campaignCard}>
                    <View style={styles.campaignHeaderRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.campaignTitle}>{camp.title || 'Campaign Event'}</Text>
                        <Text style={styles.campaignTarget}>Target: {camp.targetCount || 10} Candidate Closures</Text>
                      </View>
                      <View style={styles.campaignRewardBadge}>
                        <Text style={styles.campaignRewardText}>₹{(camp.rewardAmount || 5000).toLocaleString()}</Text>
                        <Text style={styles.campaignRewardSub}>BONUS</Text>
                      </View>
                    </View>

                    {camp.description ? (
                      <Text style={styles.campaignDesc}>{camp.description}</Text>
                    ) : null}

                    {camp.bankName ? (
                      <View style={styles.campaignBankPill}>
                        <Text style={styles.campaignBankText}>🏦 Partner: {camp.bankName}</Text>
                      </View>
                    ) : null}

                    <View style={styles.campaignMetaRow}>
                      <Text style={styles.campaignMetaText}>
                        ⏱️ {camp.startDate ? `From: ${camp.startDate}` : 'Active'}
                        {camp.endDate ? ` • To: ${camp.endDate}` : ''}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          )}
        </ScrollView>
      )}

      {/* QUICK STATUS UPDATE MODAL */}
      <Modal visible={statusModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Update Application Status</Text>
            {selectedApp && (
              <Text style={styles.modalCandidate}>
                Candidate: <Text style={{ fontWeight: '700', color: '#0f172a' }}>{selectedApp.candidateName}</Text>
                {'\n'}Job: {selectedApp.jobTitle} ({selectedApp.companyName})
              </Text>
            )}

            <Text style={styles.modalFieldLabel}>Select Status:</Text>
            <View style={styles.statusOptionsGrid}>
              {[
                'Applied',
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
                'Loan Process Dropped',
                'Training Dropped',
                'Rejected',
              ].map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[styles.statusSelectBtn, newStatus === s && styles.statusSelectBtnActive]}
                  onPress={() => setNewStatus(s)}
                >
                  <Text style={[styles.statusSelectText, newStatus === s && styles.statusSelectTextActive]}>
                    {s}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {newStatus === 'Rejected' && (
              <View style={{ marginTop: 10, backgroundColor: '#fef2f2', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#fca5a5' }}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#b91c1c', marginBottom: 6 }}>
                  ❌ Rejection Reason * (Required)
                </Text>
                <TextInput
                  style={[styles.modalInput, { minHeight: 68, textAlignVertical: 'top', borderColor: '#fca5a5', backgroundColor: '#fff' }]}
                  multiline
                  placeholder="Enter exact rejection reason..."
                  value={rejectionReason}
                  onChangeText={setRejectionReason}
                  placeholderTextColor="#94a3b8"
                />
              </View>
            )}

            {newStatus.includes('Interview') && (
              <View style={{ marginTop: 8 }}>
                <Text style={styles.modalFieldLabel}>Interview Date & Time:</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="e.g. 05 Nov 2026, 11:30 AM"
                  value={interviewDate}
                  onChangeText={setInterviewDate}
                  placeholderTextColor="#94a3b8"
                />
              </View>
            )}

            <View style={styles.modalActionsRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setStatusModalVisible(false)}
                disabled={updatingStatus}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={handleUpdateStatus}
                disabled={updatingStatus}
              >
                {updatingStatus ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalSaveText}>Save Status</Text>
                )}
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
    backgroundColor: '#f8fafc',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
  },
  header: {
    backgroundColor: '#6d28d9',
    paddingTop: 45,
    paddingBottom: 16,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#fff',
    marginTop: 2,
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#ddd6fe',
    marginTop: 1,
  },
  headerRoleBadge: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  headerRoleText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
  },
  headerBranchBadge: {
    backgroundColor: 'rgba(0,0,0,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  headerBranchText: {
    color: '#fed7aa',
    fontSize: 10,
    fontWeight: '800',
  },
  logoutBtn: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  logoutText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  tabsRow: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  tabsScroll: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  tabBtn: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  tabBtnActive: {
    backgroundColor: '#7c3aed',
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  tabBtnTextActive: {
    color: '#fff',
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 110,
  },
  tabContent: {
    flex: 1,
  },
  heroHub: {
    backgroundColor: '#4c1d95',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  heroHubTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#fff',
  },
  heroHubSub: {
    fontSize: 11,
    color: '#c4b5fd',
    marginTop: 3,
    lineHeight: 16,
  },
  livePulseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4ade80',
  },
  liveText: {
    color: '#4ade80',
    fontSize: 10,
    fontWeight: '800',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  kpiCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 1,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '800',
    marginVertical: 4,
  },
  kpiSub: {
    fontSize: 10,
    color: '#94a3b8',
  },
  sectionHeader: {
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  sectionSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  branchCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
    elevation: 1,
  },
  branchHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  branchCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  branchCardManager: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  branchViewBtn: {
    backgroundColor: '#f5f3ff',
    borderWidth: 1,
    borderColor: '#ddd6fe',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  branchViewBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#7c3aed',
  },
  branchStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    paddingVertical: 8,
  },
  branchStatItem: {
    alignItems: 'center',
  },
  branchStatVal: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  branchStatLbl: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 1,
  },
  bankGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  bankCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  bankCardName: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0f172a',
  },
  bankCardVal: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 4,
  },
  bankCardSub: {
    fontSize: 9,
    color: '#94a3b8',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    marginBottom: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    padding: 0,
  },
  pillsScrollWrapper: {
    marginBottom: 8,
  },
  pillsRow: {
    gap: 6,
  },
  pillBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  pillBtnActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  pillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  pillTextActive: {
    color: '#fff',
    fontWeight: '700',
  },
  branchPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  branchPillActive: {
    backgroundColor: '#7c3aed',
    borderColor: '#7c3aed',
  },
  branchPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  branchPillTextActive: {
    color: '#fff',
    fontWeight: '700',
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
  },
  statusPillActive: {
    backgroundColor: '#0f172a',
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  statusPillTextActive: {
    color: '#fff',
    fontWeight: '700',
  },
  candidateCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 1,
  },
  candidateHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  candidateJob: {
    fontSize: 12,
    fontWeight: '800',
  },
  candidateCompany: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  candidateName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  metaTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginVertical: 6,
  },
  branchTag: {
    backgroundColor: '#f5f3ff',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  branchTagText: {
    fontSize: 10,
    color: '#7c3aed',
    fontWeight: '700',
  },
  partnerTag: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  partnerTagText: {
    fontSize: 10,
    color: '#065f46',
    fontWeight: '800',
  },
  hrTag: {
    backgroundColor: '#f0f9ff',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  hrTagText: {
    fontSize: 10,
    color: '#0369a1',
    fontWeight: '700',
  },
  tlTag: {
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tlTagText: {
    fontSize: 10,
    color: '#15803d',
    fontWeight: '700',
  },
  contactDetailsBox: {
    backgroundColor: '#f8fafc',
    padding: 8,
    borderRadius: 8,
    marginVertical: 6,
    gap: 2,
  },
  contactText: {
    fontSize: 11,
    color: '#334155',
    fontWeight: '500',
  },
  dateText: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 2,
  },
  cardActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8,
  },
  callActionBtn: {
    flex: 1,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  callActionText: {
    color: '#1d4ed8',
    fontWeight: '700',
    fontSize: 11,
  },
  waActionBtn: {
    flex: 1,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  waActionText: {
    color: '#047857',
    fontWeight: '700',
    fontSize: 11,
  },
  statusActionBtn: {
    flex: 1,
    backgroundColor: '#f5f3ff',
    borderWidth: 1,
    borderColor: '#ddd6fe',
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  statusActionText: {
    color: '#6d28d9',
    fontWeight: '700',
    fontSize: 11,
  },
  interviewCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  interviewHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  interviewCandidateName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  interviewJobTitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  interviewDateBox: {
    backgroundColor: '#f5f3ff',
    padding: 10,
    borderRadius: 8,
    marginVertical: 6,
  },
  interviewDateText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#6d28d9',
  },
  interviewHrRef: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2,
  },
  hrCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  hrHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  hrAvatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#ede9fe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hrAvatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#7c3aed',
  },
  hrNameText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  hrEmailText: {
    fontSize: 11,
    color: '#64748b',
  },
  codeTag: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  codeTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  hrCountBadge: {
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  hrCountVal: {
    fontSize: 16,
    fontWeight: '800',
    color: '#7c3aed',
  },
  hrCountLbl: {
    fontSize: 9,
    color: '#94a3b8',
  },
  tlReportingBox: {
    backgroundColor: '#f8fafc',
    padding: 6,
    borderRadius: 6,
    marginTop: 8,
  },
  tlReportingText: {
    fontSize: 11,
    color: '#64748b',
  },
  viewCandidatesActionBtn: {
    flex: 2,
    backgroundColor: '#7c3aed',
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  viewCandidatesActionText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 11,
  },
  teamBranchCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
  },
  teamBranchHeader: {
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#faf5ff',
  },
  teamBranchTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#5b21b6',
  },
  teamBranchSub: {
    fontSize: 11,
    color: '#6b21a8',
    marginTop: 2,
  },
  expandChevron: {
    fontSize: 12,
    color: '#7c3aed',
    fontWeight: '800',
  },
  teamBranchBody: {
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  teamSectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  teamTlRow: {
    backgroundColor: '#f8fafc',
    padding: 8,
    borderRadius: 6,
    marginBottom: 4,
  },
  teamTlName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  teamTlMeta: {
    fontSize: 10,
    color: '#64748b',
  },
  teamHrRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  teamHrName: {
    fontSize: 12,
    color: '#334155',
  },
  teamHrCode: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
  },
  campaignCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#fed7aa',
  },
  campaignHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  campaignTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  campaignTarget: {
    fontSize: 11,
    color: '#ea580c',
    fontWeight: '700',
    marginTop: 2,
  },
  campaignRewardBadge: {
    backgroundColor: '#fff7ed',
    borderWidth: 1,
    borderColor: '#fdba74',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignItems: 'center',
  },
  campaignRewardText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#c2410c',
  },
  campaignRewardSub: {
    fontSize: 8,
    fontWeight: '800',
    color: '#9a3412',
  },
  campaignDesc: {
    fontSize: 11,
    color: '#64748b',
    marginVertical: 6,
    lineHeight: 16,
  },
  campaignBankPill: {
    backgroundColor: '#f1f5f9',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
  },
  campaignBankText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  campaignMetaRow: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f8fafc',
    paddingTop: 6,
  },
  campaignMetaText: {
    fontSize: 10,
    color: '#94a3b8',
  },
  emptyCard: {
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
  },
  emptyText: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '600',
  },
  emptySubText: {
    fontSize: 11,
    color: '#94a3b8',
    fontStyle: 'italic',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 16,
  },
  modalBox: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  modalCandidate: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 12,
    lineHeight: 18,
  },
  modalFieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  statusOptionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  statusSelectBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  statusSelectBtnActive: {
    backgroundColor: '#7c3aed',
    borderColor: '#7c3aed',
  },
  statusSelectText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  statusSelectTextActive: {
    color: '#fff',
    fontWeight: '700',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    color: '#0f172a',
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  modalSaveBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#7c3aed',
    alignItems: 'center',
  },
  modalSaveText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
  },
  gradientCard: {
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    elevation: 3,
    overflow: 'hidden',
    position: 'relative',
  },
  cardGlowOverlay: {
    position: 'absolute',
    top: -30,
    right: -30,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  cardCandidateName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
  },
  cardRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    marginTop: 2,
  },
  cardJobTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
  },
  cardBankBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  cardBankBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#ffffff',
  },
  cardStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  cardStatusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  cardMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.15)',
    paddingBottom: 6,
    marginVertical: 4,
  },
  cardJobNumber: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
  },
  cardDateTime: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '600',
  },
  cardPillsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginVertical: 6,
  },
  cardPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  cardPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  cardHrFeeBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    marginVertical: 4,
  },
  hrRefWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  hrRefLabel: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  hrRefName: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
  },
  feeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  feeLabel: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  feeValue: {
    fontSize: 11,
    fontWeight: '800',
    color: '#fef08a',
  },
  feeIncentive: {
    fontSize: 11,
    fontWeight: '800',
    color: '#bbf7d0',
  },
  cardActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  updateStatusBtn: {
    flex: 1,
    backgroundColor: '#ffffff',
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  updateStatusBtnText: {
    color: '#0f172a',
    fontWeight: '800',
    fontSize: 11,
  },
  // Leadership board styling
  webBoardCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 14,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  webBoardHeader: {
    marginBottom: 12,
  },
  webBoardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  webBoardCountPill: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  webBoardSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  webBoardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    marginBottom: 8,
  },
  webAvatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webAvatarText: {
    fontWeight: '800',
    fontSize: 13,
  },
  webRankBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 17,
    height: 17,
    borderRadius: 8.5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  webRankBadgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
  },
  webHrName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  webCodeBox: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  webCodeText: {
    fontSize: 10,
    fontFamily: 'monospace',
    fontWeight: '600',
    color: '#475569',
  },
  webScoreBox: {
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    alignItems: 'center',
    minWidth: 54,
  },
  webScoreVal: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0284c7',
  },
  webScoreLbl: {
    fontSize: 9,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 1,
  },

  // Leaderboard Filter Chips Styles
  leaderboardFilterWrap: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  leaderboardFilterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  leaderboardFilterTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    textTransform: 'uppercase',
  },
  leaderboardFilterSubtext: {
    fontSize: 12,
    color: '#2563eb',
    fontWeight: '700',
  },
  leaderboardChipsContainer: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  leaderboardChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  leaderboardChipActive: {
    backgroundColor: '#2563eb',
    borderColor: '#1d4ed8',
  },
  leaderboardChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  leaderboardChipTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  monthChipsContainer: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  monthChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  monthChipActive: {
    backgroundColor: '#1d4ed8',
    borderColor: '#1e40af',
  },
  monthChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  monthChipTextActive: {
    color: '#ffffff',
  },
});
