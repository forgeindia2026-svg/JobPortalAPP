import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  TextInput,
  Modal,
  Linking,
  Image,
} from 'react-native';
import apiClient from '../../services/api';
import AdminHeader from '../../components/common/AdminHeader';
import FicClosedSeal, { isCandidateSelected } from '../../components/common/FicClosedSeal';
import OffersTargetsScreen from '../OffersTargets/OffersTargetsScreen';
import BranchItProjectsScreen from './BranchItProjectsScreen';
import BranchManagerAdsScreen from './BranchManagerAdsScreen';
import AdminBankProofsScreen from '../Admin/AdminBankProofsScreen';
import AssetsScreen from '../Common/AssetsScreen';
import HrAttendanceSalaryScreen from '../Common/HrAttendanceSalaryScreen';
import OfficeExpensesScreen from '../Common/OfficeExpensesScreen';
import ItTeamAdminScreen from '../Common/ItTeamAdminScreen';
import ProjectsManagerScreen from '../Common/ProjectsManagerScreen';
import HrDailyReportScreen from '../Common/HrDailyReportScreen';
import QuickAttendanceBar from '../../components/common/QuickAttendanceBar';
import UnlockPendingBanner from '../../components/common/UnlockPendingBanner';
import {
  computeHrLeaderboardStats,
  LEADERBOARD_DATE_FILTERS,
  filterApplicationsByDate,
  filterSelectedApplicationsByDate,
  filterClosedApplicationsByDate,
  getRecentMonthOptions,
  getActiveDateRangeSubtext,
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
  const n = (String(companyName || '') + ' ' + String(jobTitle || '')).toLowerCase().trim();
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
  if (t.includes('free') || t.includes('internship') || c.includes('free') || c.includes('internship')) return 0;
  if (t.includes('casa')) return 149;
  if (c.includes('hdfc')) return 199;
  if (c.includes('axis')) return 149;
  if (c.includes('kotak')) return 149;
  if (c.includes('idfc')) return 149;
  if (c.includes('bandhan')) return 149;
  if (c.includes('birla') || c.includes('aditya')) return 149;
  if (c.includes('mahindra')) return 149;
  if (c.includes('yes')) return 149;
  if (c.includes('tata')) return 149;
  if (t.includes('it') || c.includes('fic') || t.includes('software')) return 49;
  return 149;
};

const BANK_PARTNERS = [
  { name: 'Axis Bank', key: 'axis', color: '#97144D', icon: '🏦' },
  { name: 'Kotak Mahindra Bank', key: 'kotak', color: '#ED1C24', icon: '🏛️' },
  { name: 'Aditya Birla Capital', key: 'aditya birla', color: '#C8102E', icon: '💼' },
  { name: 'Bandhan Bank', key: 'bandhan', color: '#002E6E', icon: '💳' },
  { name: 'IDFC First Bank', key: 'idfc', color: '#9C1D26', icon: '💰' },
  { name: 'Mahindra Finance', key: 'mahindra finance', color: '#E31837', icon: '🚗' },
  { name: 'YES Bank', key: 'yes', color: '#005A9C', icon: '🏢' },
  { name: 'HDFC Bank', key: 'hdfc', color: '#004C8F', icon: '🏦' },
  { name: 'TATA AIG', key: 'tata aig', color: '#003366', icon: '🛡️' },
  { name: 'Suryoday SF Bank', key: 'suryoday', color: '#E84B18', icon: '☀️' },
];

const getBankBrandColor = (companyName, jobTitle) => {
  const text = `${companyName || ''} ${jobTitle || ''}`.toLowerCase();
  for (const b of BANK_PARTNERS) {
    if (text.includes(b.key)) return b.color;
  }
  return '#1e293b';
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
  if (s === 'rejected' || s === 'not interested' || s === 'cancelled') {
    return { bg: '#fee2e2', text: '#b91c1c', label: 'Rejected' };
  }
  return { bg: '#fef3c7', text: '#b45309', label: status || 'Applied' };
};

export default function BranchManagerDashboardScreen({ currentUser, onLogout }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [menuOpen, setMenuOpen] = useState(false); // 'overview' | 'tls' | 'hrs' | 'apps' | 'interviews' | 'incentives'
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // TL Drilldown states (matching web Image 2 & 3 hierarchy)
  const [selectedTlId, setSelectedTlId] = useState(null);
  const [tlOverviewData, setTlOverviewData] = useState(null);
  const [tlOverviewLoading, setTlOverviewLoading] = useState(false);
  const [selectedHrForCandidates, setSelectedHrForCandidates] = useState(null);

  // Add TL Modal
  const [tlModalVisible, setTlModalVisible] = useState(false);
  const [tlForm, setTlForm] = useState({ name: '', email: '', password: '', mobile: '' });
  const [tlSaving, setTlSaving] = useState(false);

  // Add HR Modal
  const [hrModalVisible, setHrModalVisible] = useState(false);
  const [hrForm, setHrForm] = useState({ name: '', email: '', password: '', mobile: '', teamLeaderId: '', role: 'hr' });
  const [hrSaving, setHrSaving] = useState(false);

  // Status update modal
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [selectedApp, setSelectedApp] = useState(null);
  const [newStatus, setNewStatus] = useState('Shortlisted');
  const [statusNotes, setStatusNotes] = useState('');
  const [interviewDate, setInterviewDate] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Filter & Search states
  const [appSearch, setAppSearch] = useState('');
  const [appStatus, setAppStatus] = useState('all');
  const [appTlFilter, setAppTlFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'today' | 'yesterday' | 'last7'
  const [hrSearch, setHrSearch] = useState('');
  const [hrTlFilter, setHrTlFilter] = useState('all');
  const [adSuggestions, setAdSuggestions] = useState([]);

  const cleanManagerBranch = currentUser?.branch
    ? (/(bengaluru|bangalore)/i.test(currentUser.branch) ? 'Bengaluru' : 'Krishnagiri')
    : 'Krishnagiri';

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [res, sugRes] = await Promise.all([
        apiClient.get(`/api/users/branch-managers/${currentUser?.id}/overview`),
        apiClient.get('/api/ads/suggestions', { params: { branch: cleanManagerBranch } }).catch(() => ({ data: [] }))
      ]);
      if (res.data) {
        setData(res.data);
      }
      if (sugRes && Array.isArray(sugRes.data)) {
        setAdSuggestions(sugRes.data);
      }
    } catch (err) {
      console.error('Error fetching branch overview:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentUser?.id, cleanManagerBranch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
    if (selectedTlId) {
      handleOpenTl(selectedTlId);
    }
  };

  const handleOpenTl = async (tlId) => {
    setSelectedTlId(tlId);
    setSelectedHrForCandidates(null);
    try {
      setTlOverviewLoading(true);
      const res = await apiClient.get(`/api/users/team-leaders/${tlId}/overview`);
      if (res.data) {
        setTlOverviewData(res.data);
      }
    } catch (err) {
      console.error('Error fetching TL overview:', err);
      Alert.alert('Error', 'Failed to load Team Leader details');
    } finally {
      setTlOverviewLoading(false);
    }
  };

  const handleCreateTl = async () => {
    if (!tlForm.name.trim() || !tlForm.email.trim() || !tlForm.password) {
      Alert.alert('Required Fields', 'Please enter Name, Email, and Password.');
      return;
    }
    setTlSaving(true);
    try {
      await apiClient.post('/api/users/team-leaders', {
        ...tlForm,
        branchManagerId: currentUser?.id,
        branch: currentUser?.branch || 'Main Branch',
      });
      Alert.alert('Submitted!', 'Team Leader added successfully! Awaiting Super Admin approval.');
      setTlForm({ name: '', email: '', password: '', mobile: '' });
      setTlModalVisible(false);
      loadData();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to create Team Leader');
    } finally {
      setTlSaving(false);
    }
  };

  const handleCreateHr = async () => {
    if (!hrForm.name.trim() || !hrForm.email.trim() || !hrForm.password) {
      Alert.alert('Required Fields', 'Please enter Name, Email, and Password.');
      return;
    }
    setHrSaving(true);
    try {
      const res = await apiClient.post('/api/users/hr', {
        name: hrForm.name.trim(),
        email: hrForm.email.trim(),
        password: hrForm.password,
        mobile: hrForm.mobile.trim(),
        teamLeaderId: hrForm.teamLeaderId || undefined,
        branchManagerId: currentUser?.id,
        branch: currentUser?.branch || 'Main Branch',
        role: hrForm.role || 'hr',
      });
      Alert.alert(
        'Success',
        `HR "${res.data?.name || hrForm.name}" created successfully!\nReferral Code: ${res.data?.referralCode || ''}`
      );
      setHrForm({ name: '', email: '', password: '', mobile: '', teamLeaderId: '', role: 'hr' });
      setHrModalVisible(false);
      loadData();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to create HR');
    } finally {
      setHrSaving(false);
    }
  };

  const handleOpenStatusModal = (app) => {
    setSelectedApp(app);
    setNewStatus(app.status || 'Shortlisted');
    setStatusNotes(app.notes || '');
    setInterviewDate(app.interviewDate ? new Date(app.interviewDate).toISOString().slice(0, 16) : '');
    setStatusModalVisible(true);
  };

  const handleSaveStatus = async () => {
    if (!selectedApp) return;
    try {
      setUpdatingStatus(true);
      await apiClient.put(`/api/applications/${selectedApp.id}/status`, {
        status: newStatus,
        notes: statusNotes,
        updatedBy: currentUser?.id || currentUser?._id || '',
        updatedByRole: currentUser?.role || 'branch_manager',
        updatedByName: currentUser?.name || 'Branch Manager',
        interviewDate: newStatus.toLowerCase().includes('interview') ? interviewDate : undefined,
      });
      Alert.alert('Success', `Status updated to "${newStatus}"!`);
      setStatusModalVisible(false);
      loadData();
      if (selectedTlId) handleOpenTl(selectedTlId);
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to update status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const tls = data?.teamLeaders || [];
  const hrs = data?.hrs || [];
  const applications = data?.applications || [];

  const kpis = data?.kpis || {
    totalTls: tls.length,
    approvedTls: tls.filter((t) => t.approvalStatus === 'approved').length,
    pendingTls: tls.filter((t) => t.approvalStatus === 'pending').length,
    totalHrs: hrs.length,
    totalApplications: applications.length,
    selectedCandidates: applications.filter((a) => ['selected', 'hired', 'joined', 'converted'].includes(String(a.status || '').toLowerCase())).length,
    interviewCandidates: applications.filter((a) => String(a.status || '').toLowerCase().includes('interview')).length,
  };

  // Interviews List
  const interviewsList = useMemo(() => {
    return applications.filter((app) => {
      const s = String(app.status || '').toLowerCase().trim();
      if (['rejected', 'not interested', 'cancelled', 'payment pending', 'unpaid', 'selected', 'joined'].includes(s)) {
        return false;
      }
      return s.includes('interview') || app.interviewDate;
    });
  }, [applications]);

  // Shortlisted count
  const shortlistedCount = useMemo(() => {
    return applications.filter((a) => String(a.status || '').toLowerCase() === 'shortlisted').length;
  }, [applications]);

  // Total Expected Incentives for branch
  const totalExpectedIncentives = useMemo(() => {
    return applications.reduce((sum, a) => sum + (Number(a.incentiveAmount) || 0), 0);
  }, [applications]);

  // Active HR count (HRs who sourced >= 1 candidate)
  const activeHrsCount = useMemo(() => {
    return hrs.filter((h) => (h.candidatesApplied || h.candidatesCount || 0) > 0).length;
  }, [hrs]);

  // Date Filtered Applications
  const dateFilteredApplications = useMemo(() => {
    if (dateFilter === 'all') return applications;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const yesterdayStart = todayStart - 86400000;
    const last7DaysStart = todayStart - 7 * 86400000;

    return applications.filter((app) => {
      const appDate = new Date(app.appliedAt || app.createdAt || 0).getTime();
      if (dateFilter === 'today') return appDate >= todayStart;
      if (dateFilter === 'yesterday') return appDate >= yesterdayStart && appDate < todayStart;
      if (dateFilter === 'last7') return appDate >= last7DaysStart;
      return true;
    });
  }, [applications, dateFilter]);

  // Filtered Applications by search, status, and TL
  const filteredApps = useMemo(() => {
    return dateFilteredApplications.filter((app) => {
      const q = appSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (app.candidateName || '').toLowerCase().includes(q) ||
        (app.candidateEmail || '').toLowerCase().includes(q) ||
        (app.jobTitle || '').toLowerCase().includes(q) ||
        (app.companyName || '').toLowerCase().includes(q) ||
        (app.referringHrName || '').toLowerCase().includes(q);

      const matchesStatus =
        appStatus === 'all' ||
        String(app.status || '').toLowerCase() === appStatus.toLowerCase();

      const matchesTl =
        appTlFilter === 'all' ||
        String(app.referringTlId || '') === appTlFilter ||
        String(app.referringTlName || '').toLowerCase() === appTlFilter.toLowerCase();

      return matchesSearch && matchesStatus && matchesTl;
    });
  }, [dateFilteredApplications, appSearch, appStatus, appTlFilter]);

  // Filtered Branch HRs
  const filteredHrs = useMemo(() => {
    return hrs.filter((h) => {
      const q = hrSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (h.name || '').toLowerCase().includes(q) ||
        (h.email || '').toLowerCase().includes(q) ||
        (h.referralCode || '').toLowerCase().includes(q) ||
        (h.teamLeaderName || '').toLowerCase().includes(q);

      const matchesTl =
        hrTlFilter === 'all' ||
        String(h.teamLeaderId || '') === hrTlFilter;

      return matchesSearch && matchesTl;
    });
  }, [hrs, hrSearch, hrTlFilter]);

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

  // 3 Leadership Boards: Top Applications Received, Top Selected, Top Closers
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

  const activeRangeSubtext = useMemo(() => {
    return getActiveDateRangeSubtext(leaderboardDateFilter, leaderboardCustomMonth);
  }, [leaderboardDateFilter, leaderboardCustomMonth]);

  const monthOptions = useMemo(() => getRecentMonthOptions(12), []);

  // Candidate distribution across 10 Banking Partners
  const bankStats = useMemo(() => {
    return BANK_PARTNERS.map((bank) => {
      const count = applications.filter((app) => {
        const text = `${app.companyName || ''} ${app.jobTitle || ''}`.toLowerCase();
        return text.includes(bank.key);
      }).length;
      return { ...bank, count };
    });
  }, [applications]);

  if (loading && !refreshing) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Loading Branch Operations Hub...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Standard FIC RecruitPro Admin Header with Logo, Gold Accent & Hamburger */}
      <AdminHeader
        currentUser={currentUser}
        onLogout={onLogout}
        onOpenMenu={() => setMenuOpen(true)}
      />

      {/* Slide-out Sidebar Drawer matching Website Navigation */}
      <Modal visible={menuOpen} transparent animationType="fade">
        <View style={styles.drawerBackdrop}>
          <View style={styles.drawerPanel}>
            {/* Drawer Brand Header */}
            <View style={styles.drawerBrandHeader}>
              <View style={styles.drawerBrandLeft}>
                <Image
                  source={require('../../assets/images/logo.png')}
                  style={styles.drawerLogo}
                  resizeMode="contain"
                />
                <View>
                  <Text style={styles.brandFIC}>FIC <Text style={styles.brandPro}>RecruitPro</Text></Text>
                  <Text style={styles.drawerPortalSub}>BRANCH CONTROL PANEL</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setMenuOpen(false)} style={styles.drawerCloseBtn}>
                <Text style={styles.drawerCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Branch Badge in Drawer */}
            <View style={styles.drawerBranchBadgeRow}>
              <Text style={styles.drawerBranchTag}>
                📍 {(currentUser?.branch || 'Main Branch').toUpperCase()} MANAGER
              </Text>
            </View>

            {/* Nav Menu Items */}
            <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
              {[
                { key: 'overview', icon: '📊', label: 'Dashboard' },
                { key: 'tls', icon: '👔', label: `Team Leaders (${tls.length})` },
                { key: 'hrs', icon: '👥', label: `Branch HRs (${hrs.length})` },
                { key: 'apps', icon: '📄', label: `Applied (${applications.length})` },
                { key: 'hr_daily_reports', icon: '📊', label: 'HR Reports 📊' },
                { key: 'interviews', icon: '📅', label: `Interviews (${interviewsList.length})` },
                { key: 'it_projects', icon: '💻', label: 'IT Team & Projects' },
                { key: 'projects', icon: '🚀', label: 'Projects 🚀' },
                { key: 'bank_proofs', icon: '💳', label: 'FIC Bank Proofs' },
                { key: 'incentives', icon: '🎁', label: 'Incentives & Payouts' },
                { key: 'offers_targets', icon: '🔥', label: 'Offers & Targets' },
              ].map((item) => {
                const isActive = activeTab === item.key;
                return (
                  <TouchableOpacity
                    key={item.key}
                    style={[styles.sidebarItem, isActive && styles.sidebarItemActive]}
                    onPress={() => {
                      setActiveTab(item.key);
                      setSelectedTlId(null);
                      setSelectedHrForCandidates(null);
                      setMenuOpen(false);
                    }}
                  >
                    <Text style={[styles.sidebarItemIcon, isActive && styles.sidebarItemIconActive]}>
                      {item.icon}
                    </Text>
                    <Text style={[styles.sidebarItemLabel, isActive && styles.sidebarItemLabelActive]}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Drawer Footer with User & Logout */}
            <View style={styles.drawerFooter}>
              <View style={styles.drawerFooterUser}>
                <View>
                  <Text style={styles.drawerUserName}>{currentUser?.name || 'Branch Manager'}</Text>
                  <Text style={styles.drawerUserRole}>Branch Manager • {currentUser?.branch || 'Branch'}</Text>
                </View>
                <TouchableOpacity style={styles.drawerLogoutBtn} onPress={onLogout}>
                  <Text style={styles.drawerLogoutText}>Logout</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Touch backdrop outside to close */}
          <TouchableOpacity
            style={styles.drawerDismissBackdrop}
            onPress={() => setMenuOpen(false)}
            activeOpacity={1}
          />
        </View>
      </Modal>

      {/* Modern Tabs Navigation Bar */}
      <View style={styles.tabsRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsScroll}>
          {[
            { key: 'overview', label: '📊 Dashboard' },
            { key: 'apps', label: `📄 Applied (${applications.length})` },
            { key: 'hr_daily_reports', label: '📊 HR Reports' },
            { key: 'interviews', label: `📅 Interviews (${interviewsList.length})` },
            { key: 'tls', label: `👔 Team Leaders (${tls.length})` },
            { key: 'hrs', label: `👥 Branch HRs (${hrs.length})` },
            { key: 'it_projects', label: '💻 IT Team' },
            { key: 'projects', label: '🚀 Projects' },
            { key: 'bank_proofs', label: '💳 Bank Proofs' },
            { key: 'ads', label: adSuggestions.length > 0 ? `📢 Branch Ads (${adSuggestions.length} New)` : '📢 Branch Ads' },
            { key: 'assets', label: '📦 Assets' },
            { key: 'hr_attendance', label: '⏰ Attendance' },
            { key: 'hr_salary', label: '💰 Salary' },
            { key: 'office_expenses', label: '🧾 Expenses' },
            { key: 'it_team_reports', label: '💻 IT Reports' },
            { key: 'incentives', label: '🎁 Incentives' },
            { key: 'offers_targets', label: '🔥 Offers & Targets' },
          ].map((t) => (
            <TouchableOpacity
              key={t.key}
              style={[styles.tabBtn, activeTab === t.key && styles.tabBtnActive]}
              onPress={() => {
                setActiveTab(t.key);
                setSelectedTlId(null);
                setSelectedHrForCandidates(null);
              }}
            >
              <Text style={[styles.tabBtnText, activeTab === t.key && styles.tabBtnTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {activeTab === 'assets' ? (
        <AssetsScreen
          currentUser={currentUser}
          userRole="branch_manager"
          branch={currentUser?.branch || cleanManagerBranch}
        />
      ) : activeTab === 'hr_attendance' || activeTab === 'hr_salary' ? (
        <HrAttendanceSalaryScreen
          currentUser={currentUser}
          userRole="branch_manager"
          branch={currentUser?.branch || cleanManagerBranch}
          defaultSection={activeTab === 'hr_salary' ? 'salary' : 'attendance'}
        />
      ) : activeTab === 'office_expenses' ? (
        <OfficeExpensesScreen
          currentUser={currentUser}
          userRole="branch_manager"
          branch={currentUser?.branch || cleanManagerBranch}
        />
      ) : activeTab === 'it_team_reports' ? (
        <ItTeamAdminScreen
          currentUser={currentUser}
          userRole="branch_manager"
          branch={currentUser?.branch || cleanManagerBranch}
        />
      ) : activeTab === 'projects' ? (
        <ProjectsManagerScreen
          currentUser={currentUser}
          userRole="branch_manager"
          lockedBranch={currentUser?.branch || cleanManagerBranch}
        />
      ) : activeTab === 'hr_daily_reports' ? (
        <HrDailyReportScreen
          currentUser={currentUser}
          userRole="branch_manager"
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0284c7']} />}
        >
          {/* ===================== DRILLDOWN 3: CANDIDATES LIST FOR AN HR ===================== */}
          {selectedTlId && selectedHrForCandidates ? (
            <View style={styles.tabContent}>
              <TouchableOpacity
                style={styles.backBtn}
                onPress={() => setSelectedHrForCandidates(null)}
                activeOpacity={0.7}
              >
                <Text style={styles.backBtnText}>← Back to Team HRs</Text>
              </TouchableOpacity>

              <View style={styles.heroBanner}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.heroBannerTitle}>{selectedHrForCandidates.name}</Text>
                  <Text style={styles.heroBannerSub}>
                    Referral Code: <Text style={{ fontWeight: '800', color: '#fff' }}>{selectedHrForCandidates.referralCode || 'HR'}</Text>
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.heroBannerValue}>
                    ₹{(selectedHrForCandidates.totalAmount || 0).toLocaleString()}
                  </Text>
                  <Text style={styles.heroBannerSub}>Projected Pool</Text>
                </View>
              </View>

              <Text style={styles.sectionHeading}>
                Candidates ({selectedHrForCandidates.applications?.length || 0})
              </Text>

              {(selectedHrForCandidates.applications || []).length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>No candidates applied yet</Text>
                  <Text style={styles.emptySub}>Applications submitted with this HR's referral code will appear here.</Text>
                </View>
              ) : (
                (selectedHrForCandidates.applications || []).map((app, idx) => {
                  const badge = getStatusBadge(app.status);
                  const bankColor = getBankBrandColor(app.companyName, app.jobTitle);
                  return (
                    <View key={app.id || idx} style={styles.appCard}>
                      <View style={[styles.bankTopStrip, { backgroundColor: bankColor }]} />
                      <View style={styles.appCardBody}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <View style={{ flex: 1, paddingRight: 8 }}>
                            <Text style={styles.appName}>{app.candidateName || 'Applicant'}</Text>
                            <Text style={styles.appMeta}>{app.candidateEmail} {app.candidateMobile ? `• ${app.candidateMobile}` : ''}</Text>
                          </View>
                          <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                            <Text style={[styles.statusBadgeText, { color: badge.text }]}>{badge.label}</Text>
                          </View>
                        </View>

                        <View style={styles.jobBox}>
                          <Text style={styles.jobTitleText}>{app.jobTitle || 'Job Role'}</Text>
                          <Text style={styles.jobCompanyText}>{app.companyName || 'Corporate Partner'}</Text>
                        </View>

                        <View style={styles.cardDivider} />

                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={{ fontSize: 12, color: '#64748b' }}>
                            Incentive: <Text style={{ fontWeight: '800', color: '#16a34a' }}>₹{(Number(app.incentiveAmount) || 0).toLocaleString()}</Text>
                          </Text>
                          <TouchableOpacity
                            style={styles.updateStatusBtn}
                            onPress={() => handleOpenStatusModal(app)}
                          >
                            <Text style={styles.updateStatusText}>Update Status</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          ) : selectedTlId && !selectedHrForCandidates ? (
            /* ===================== DRILLDOWN 2: HRs UNDER A TL ===================== */
            <View style={styles.tabContent}>
              <TouchableOpacity
                style={styles.backBtn}
                onPress={() => setSelectedTlId(null)}
                activeOpacity={0.7}
              >
                <Text style={styles.backBtnText}>← Back to Team Leaders</Text>
              </TouchableOpacity>

              {tlOverviewLoading ? (
                <View style={styles.centerContainer}>
                  <ActivityIndicator size="large" color="#0284c7" />
                  <Text style={styles.loadingText}>Loading Team Leader overview...</Text>
                </View>
              ) : tlOverviewData && (
                <View>
                  <View style={styles.heroBanner}>
                    <Text style={styles.heroBannerTitle}>{tlOverviewData.teamLeader?.name}</Text>
                    <Text style={styles.heroBannerSub}>
                      {tlOverviewData.teamLeader?.email} {tlOverviewData.teamLeader?.mobile ? `• 📱 ${tlOverviewData.teamLeader?.mobile}` : ''}
                    </Text>
                    <View style={styles.bannerStatsRow}>
                      <View style={styles.bannerStat}>
                        <Text style={styles.bannerStatNum}>{tlOverviewData.kpis?.totalHrs || 0}</Text>
                        <Text style={styles.bannerStatLbl}>Assigned HRs</Text>
                      </View>
                      <View style={styles.bannerStat}>
                        <Text style={styles.bannerStatNum}>{tlOverviewData.kpis?.totalCandidates || 0}</Text>
                        <Text style={styles.bannerStatLbl}>Candidates</Text>
                      </View>
                      <View style={styles.bannerStat}>
                        <Text style={styles.bannerStatNum}>₹{(tlOverviewData.kpis?.totalAmount || 0).toLocaleString()}</Text>
                        <Text style={styles.bannerStatLbl}>Projected Pool</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.tabHeaderRow}>
                    <Text style={styles.sectionHeading}>
                      Assigned HRs under {tlOverviewData.teamLeader?.name} ({tlOverviewData.hrs?.length || 0})
                    </Text>
                  </View>

                  {(tlOverviewData.hrs || []).length === 0 ? (
                    <View style={styles.emptyCard}>
                      <Text style={styles.emptyTitle}>No HRs assigned to this TL yet</Text>
                      <Text style={styles.emptySub}>Go to "Branch HRs" tab and use "+ Add HR" to assign executives.</Text>
                    </View>
                  ) : (
                    (tlOverviewData.hrs || []).map((hr, idx) => (
                      <View key={hr.id || idx} style={styles.fullCard}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.fullCardTitle}>{hr.name}</Text>
                            <Text style={styles.fullCardMeta}>📧 {hr.email} {hr.mobile ? `• 📱 ${hr.mobile}` : ''}</Text>
                          </View>
                          <View style={styles.referralCodeBadge}>
                            <Text style={styles.referralCodeText}>{hr.referralCode || 'HR'}</Text>
                          </View>
                        </View>

                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                          <View>
                            <Text style={{ fontSize: 11, color: '#64748b' }}>Candidates Sourced</Text>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: '#0f172a' }}>
                              {hr.candidatesCount || hr.candidatesApplied || 0} Candidates
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={{ fontSize: 11, color: '#64748b' }}>Projected Incentive</Text>
                            <Text style={{ fontSize: 15, fontWeight: '800', color: '#16a34a' }}>
                              ₹{(hr.totalAmount || 0).toLocaleString()}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.cardDivider} />

                        <TouchableOpacity
                          style={styles.viewCandidatesBtn}
                          onPress={() => setSelectedHrForCandidates(hr)}
                        >
                          <Text style={styles.viewCandidatesBtnText}>View Candidates →</Text>
                        </TouchableOpacity>
                      </View>
                    ))
                  )}
                </View>
              )}
            </View>
          ) : (
            <>
              {/* ===================== TAB 1: OVERVIEW ===================== */}
              {activeTab === 'overview' && (
                <View style={styles.tabContent}>
                  <QuickAttendanceBar
                    currentUser={currentUser}
                    onOpenFullAttendance={() => setActiveTab('hr_attendance')}
                  />
                  <UnlockPendingBanner
                    userRole="branch_manager"
                    branch={cleanManagerBranch || currentUser?.branch || ''}
                    currentUser={currentUser}
                  />
                  {/* Admin Recommendation Banner for Branch Ads */}
                  {adSuggestions.length > 0 && (
                    <View style={{
                      backgroundColor: '#fffbeb',
                      borderWidth: 1.5,
                      borderColor: '#fde68a',
                      borderRadius: 14,
                      padding: 14,
                      marginBottom: 16,
                    }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <Text style={{ fontSize: 16, marginRight: 6 }}>💡</Text>
                          <Text style={{ fontSize: 13, fontWeight: '800', color: '#92400e' }}>
                            Admin Recommendation
                          </Text>
                        </View>
                        <View style={{ backgroundColor: '#fef3c7', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, borderWidth: 1, borderColor: '#f59e0b' }}>
                          <Text style={{ fontSize: 11, fontWeight: '800', color: '#b45309' }}>
                            {adSuggestions.length} Suggested
                          </Text>
                        </View>
                      </View>

                      {adSuggestions.slice(0, 2).map((sug) => (
                        <View key={sug.id} style={{ backgroundColor: '#ffffff', borderRadius: 10, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#fed7aa' }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                            <Text style={{ fontSize: 15, fontWeight: '800', color: '#0f172a' }}>{sug.bankName}</Text>
                            <Text style={{ fontSize: 10, fontWeight: '800', color: '#dc2626', backgroundColor: '#fee2e2', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                              {sug.priority ? sug.priority.toUpperCase() : 'HIGH'}
                            </Text>
                          </View>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: '#2563eb', marginBottom: 6 }}>{sug.jobTitle}</Text>
                          <Text style={{ fontSize: 12, color: '#475569', marginBottom: 8 }}>
                            Budget: <Text style={{ fontWeight: '800', color: '#059669' }}>₹{sug.recommendedBudget}</Text> • Target: <Text style={{ fontWeight: '800' }}>{sug.targetLeads} leads</Text>
                          </Text>
                          <TouchableOpacity
                            style={{
                              backgroundColor: '#f59e0b',
                              borderRadius: 8,
                              paddingVertical: 7,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                            onPress={() => setActiveTab('ads')}
                            activeOpacity={0.8}
                          >
                            <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>⚡ Open Branch Ads & Run</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* 2-Column Soft-Colored KPI Cards Grid Matching Website Mobile View exactly */}
                  <View style={styles.webKpiGrid}>
                    {/* 1. Applications Received */}
                    <TouchableOpacity
                      style={[styles.webKpiCard, { backgroundColor: '#fffbeb', borderColor: '#fcd34d' }]}
                      onPress={() => setActiveTab('apps')}
                      activeOpacity={0.8}
                    >
                      <View style={styles.webKpiHeader}>
                        <Text style={[styles.webKpiTitle, { color: '#78350f' }]}>APPLICATIONS RECEIVED</Text>
                        <View style={[styles.webKpiIconBox, { backgroundColor: '#fef3c7' }]}>
                          <Text style={{ fontSize: 14 }}>📄</Text>
                        </View>
                      </View>
                      <Text style={[styles.webKpiVal, { color: '#78350f' }]}>{applications.length}</Text>
                      <Text style={[styles.webKpiSub, { color: '#b45309' }]}>Branch Pipeline</Text>
                    </TouchableOpacity>

                    {/* 2. Total Candidates */}
                    <TouchableOpacity
                      style={[styles.webKpiCard, { backgroundColor: '#f0fdfa', borderColor: '#5eead4' }]}
                      onPress={() => setActiveTab('apps')}
                      activeOpacity={0.8}
                    >
                      <View style={styles.webKpiHeader}>
                        <Text style={[styles.webKpiTitle, { color: '#134e4a' }]}>TOTAL CANDIDATES</Text>
                        <View style={[styles.webKpiIconBox, { backgroundColor: '#ccfbf1' }]}>
                          <Text style={{ fontSize: 14 }}>👥</Text>
                        </View>
                      </View>
                      <Text style={[styles.webKpiVal, { color: '#134e4a' }]}>{applications.length}</Text>
                      <Text style={[styles.webKpiSub, { color: '#0f766e' }]}>In Branch Talent Pool</Text>
                    </TouchableOpacity>

                    {/* 3. Processing */}
                    <TouchableOpacity
                      style={[styles.webKpiCard, { backgroundColor: '#e0e7ff', borderColor: '#a5b4fc' }]}
                      onPress={() => { setAppStatus('applied'); setActiveTab('apps'); }}
                      activeOpacity={0.8}
                    >
                      <View style={styles.webKpiHeader}>
                        <Text style={[styles.webKpiTitle, { color: '#312e81' }]}>PROCESSING</Text>
                        <View style={[styles.webKpiIconBox, { backgroundColor: '#c7d2fe' }]}>
                          <Text style={{ fontSize: 14 }}>🔄</Text>
                        </View>
                      </View>
                      <Text style={[styles.webKpiVal, { color: '#312e81' }]}>
                        {applications.filter(a => ['applied', 'processing', 'in_screening'].includes(String(a.status || '').toLowerCase())).length}
                      </Text>
                      <Text style={[styles.webKpiSub, { color: '#4338ca' }]}>Active in Pipeline</Text>
                    </TouchableOpacity>

                    {/* 4. Interviews Scheduled */}
                    <TouchableOpacity
                      style={[styles.webKpiCard, { backgroundColor: '#fdf4ff', borderColor: '#f0abfc' }]}
                      onPress={() => setActiveTab('interviews')}
                      activeOpacity={0.8}
                    >
                      <View style={styles.webKpiHeader}>
                        <Text style={[styles.webKpiTitle, { color: '#701a75' }]}>INTERVIEWS</Text>
                        <View style={[styles.webKpiIconBox, { backgroundColor: '#fae8ff' }]}>
                          <Text style={{ fontSize: 14 }}>📅</Text>
                        </View>
                      </View>
                      <Text style={[styles.webKpiVal, { color: '#701a75' }]}>{interviewsList.length}</Text>
                      <Text style={[styles.webKpiSub, { color: '#a21caf' }]}>Interviews Lineup</Text>
                    </TouchableOpacity>

                    {/* 5. Document Submission */}
                    <TouchableOpacity
                      style={[styles.webKpiCard, { backgroundColor: '#ecfeff', borderColor: '#67e8f9' }]}
                      onPress={() => { setAppStatus('shortlisted'); setActiveTab('apps'); }}
                      activeOpacity={0.8}
                    >
                      <View style={styles.webKpiHeader}>
                        <Text style={[styles.webKpiTitle, { color: '#164e63' }]}>DOC SUBMISSION</Text>
                        <View style={[styles.webKpiIconBox, { backgroundColor: '#cffafe' }]}>
                          <Text style={{ fontSize: 14 }}>📋</Text>
                        </View>
                      </View>
                      <Text style={[styles.webKpiVal, { color: '#164e63' }]}>{shortlistedCount}</Text>
                      <Text style={[styles.webKpiSub, { color: '#0e7490' }]}>Verification Stage</Text>
                    </TouchableOpacity>

                    {/* 6. Selected / Placed */}
                    <TouchableOpacity
                      style={[styles.webKpiCard, { backgroundColor: '#ecfdf5', borderColor: '#6ee7b7' }]}
                      onPress={() => { setAppStatus('selected'); setActiveTab('apps'); }}
                      activeOpacity={0.8}
                    >
                      <View style={styles.webKpiHeader}>
                        <Text style={[styles.webKpiTitle, { color: '#064e3b' }]}>SELECTED</Text>
                        <View style={[styles.webKpiIconBox, { backgroundColor: '#d1fae5' }]}>
                          <Text style={{ fontSize: 14 }}>✅</Text>
                        </View>
                      </View>
                      <Text style={[styles.webKpiVal, { color: '#064e3b' }]}>{kpis.selectedCandidates}</Text>
                      <Text style={[styles.webKpiSub, { color: '#047857' }]}>Successful Placements</Text>
                    </TouchableOpacity>

                    {/* 7. Team Leaders */}
                    <TouchableOpacity
                      style={[styles.webKpiCard, { backgroundColor: '#f0f9ff', borderColor: '#bae6fd' }]}
                      onPress={() => setActiveTab('tls')}
                      activeOpacity={0.8}
                    >
                      <View style={styles.webKpiHeader}>
                        <Text style={[styles.webKpiTitle, { color: '#0369a1' }]}>TEAM LEADERS</Text>
                        <View style={[styles.webKpiIconBox, { backgroundColor: '#e0f2fe' }]}>
                          <Text style={{ fontSize: 14 }}>👔</Text>
                        </View>
                      </View>
                      <Text style={[styles.webKpiVal, { color: '#0369a1' }]}>{kpis.totalTls}</Text>
                      <Text style={[styles.webKpiSub, { color: '#0284c7' }]}>{kpis.approvedTls} Active • {hrs.length} HRs</Text>
                    </TouchableOpacity>

                    {/* 8. Upcoming Incentives */}
                    <TouchableOpacity
                      style={[styles.webKpiCard, { backgroundColor: '#fffbeb', borderColor: '#fde68a' }]}
                      onPress={() => setActiveTab('incentives')}
                      activeOpacity={0.8}
                    >
                      <View style={styles.webKpiHeader}>
                        <Text style={[styles.webKpiTitle, { color: '#78350f' }]}>UPCOMING POOL</Text>
                        <View style={[styles.webKpiIconBox, { backgroundColor: '#fef3c7' }]}>
                          <Text style={{ fontSize: 14 }}>🎁</Text>
                        </View>
                      </View>
                      <Text style={[styles.webKpiVal, { color: '#78350f', fontSize: 18 }]}>₹{totalExpectedIncentives.toLocaleString('en-IN')}</Text>
                      <Text style={[styles.webKpiSub, { color: '#b45309' }]}>Branch Expected</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Quick Action Button */}
                  <View style={styles.quickActionBox}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.quickActionTitle}>Build Your Branch Squad</Text>
                      <Text style={styles.quickActionSub}>
                        Add Team Leaders or assign Executive HRs directly to branch.
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        style={styles.addBtn}
                        onPress={() => setTlModalVisible(true)}
                      >
                        <Text style={styles.addBtnText}>+ Add TL</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.addBtn, { backgroundColor: '#8b5cf6' }]}
                        onPress={() => setHrModalVisible(true)}
                      >
                        <Text style={styles.addBtnText}>+ Add HR</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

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

                  {/* 2 LEADERSHIP BOARDS MATCHING WEBSITE EXACTLY */}
                  {/* 1. 🚀 Top Applications Received (Branch HRs) */}
                  <View style={styles.webBoardCard}>
                    <View style={styles.webBoardHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.webBoardTitle}>
                          🚀 Top Applications Received{' '}
                          <Text style={styles.webBoardCountPill}>({topSourcers.length} Branch HRs)</Text>
                        </Text>
                        <Text style={styles.webBoardSub}>
                          {activeRangeSubtext} • Ranked by total applications sourced from this branch
                        </Text>
                      </View>
                    </View>

                    {topSourcers.length === 0 ? (
                      <Text style={styles.emptyText}>No HRs found in this branch yet.</Text>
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
                              setAppHrFilter(hr.referralCode || 'all');
                              setActiveTab('apps');
                            }}
                            activeOpacity={0.7}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                              {/* Avatar with Badge */}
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
                                <View style={styles.webCodeBox}>
                                  <Text style={styles.webCodeText}>{hr.referralCode || 'N/A'}</Text>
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

                  {/* 2. 🏆 Top Selected (Branch HRs - Selected Only) */}
                  <View style={styles.webBoardCard}>
                    <View style={styles.webBoardHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.webBoardTitle}>
                          🏆 Top Selected{' '}
                          <Text style={styles.webBoardCountPill}>({topSelected.length} Branch HRs - Selected Only)</Text>
                        </Text>
                        <Text style={styles.webBoardSub}>
                          {activeRangeSubtext} • Ranked by Selected candidates only
                        </Text>
                      </View>
                    </View>

                    {topSelected.length === 0 ? (
                      <Text style={styles.emptyText}>No HRs found in this branch yet.</Text>
                    ) : (
                      topSelected.map((hr, idx) => {
                        const isScored = Number(hr.totalSelected || 0) > 0;
                        const initial = (hr.name || 'H').substring(0, 2).toUpperCase();
                        return (
                          <TouchableOpacity
                            key={`sel-${hr.id || idx}`}
                            style={styles.webBoardRow}
                            onPress={() => {
                              setAppHrFilter(hr.referralCode || 'all');
                              setAppStatus('selected');
                              setActiveTab('apps');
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
                                {Number(hr.agentSelected || 0) > 0 && (
                                  <Text style={{ fontSize: 10, fontWeight: '700', color: '#1d4ed8', marginTop: 2 }}>
                                    Direct: {hr.directSelected || 0} • Agent: {hr.agentSelected} • Total: {hr.totalSelected}
                                  </Text>
                                )}
                              </View>
                            </View>
                            <View style={[styles.webScoreBox, { backgroundColor: isScored ? '#dbeafe' : '#f1f5f9' }]}>
                              <Text style={[styles.webScoreVal, { color: isScored ? '#1d4ed8' : '#94a3b8' }]}>{hr.totalSelected || 0}</Text>
                              <Text style={[styles.webScoreLbl, { color: isScored ? '#1e40af' : '#64748b' }]}>Selected</Text>
                            </View>
                          </TouchableOpacity>
                        );
                      })
                    )}
                  </View>

                  {/* 3. 🤝 Top Closers (Branch HRs - Joined & Closed Only) */}
                  <View style={styles.webBoardCard}>
                    <View style={styles.webBoardHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.webBoardTitle}>
                          🤝 Top Closers{' '}
                          <Text style={styles.webBoardCountPill}>({topClosers.length} Branch HRs - Joined & Closed)</Text>
                        </Text>
                        <Text style={styles.webBoardSub}>
                          {activeRangeSubtext} • Ranked by Joined / Closed candidates
                        </Text>
                      </View>
                    </View>

                    {topClosers.length === 0 ? (
                      <Text style={styles.emptyText}>No HRs found in this branch yet.</Text>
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
                              setAppHrFilter(hr.referralCode || 'all');
                              setAppStatus('closed');
                              setActiveTab('apps');
                            }}
                            activeOpacity={0.7}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                              {/* Avatar with Badge */}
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
                                  {isScored && idx === 0 && <Text style={{ fontSize: 13 }}>⭐</Text>}
                                </View>
                                <View style={styles.webCodeBox}>
                                  <Text style={styles.webCodeText}>{hr.referralCode || 'N/A'}</Text>
                                </View>
                                {Number(hr.agentClosed || 0) > 0 && (
                                  <Text style={{ fontSize: 10, fontWeight: '700', color: '#7c3aed', marginTop: 2 }}>
                                    🤝 Direct: {hr.directClosed || 0} • Agent: {hr.agentClosed} • Total: {hr.totalClosed}
                                  </Text>
                                )}
                              </View>
                            </View>

                            <View style={[styles.webScoreBox, { backgroundColor: isScored ? '#dcfce7' : '#f1f5f9' }]}>
                              <Text style={[styles.webScoreVal, { color: isScored ? '#15803d' : '#94a3b8' }]}>{hr.totalClosed}</Text>
                              <Text style={[styles.webScoreLbl, { color: isScored ? '#166534' : '#64748b' }]}>Closed</Text>
                            </View>
                          </TouchableOpacity>
                        );
                      })
                    )}
                  </View>

                  {/* 10 CORPORATE BANKING PARTNER CARDS */}
                  <View style={styles.sectionHeaderRow}>
                    <View>
                      <Text style={styles.sectionHeading}>Banking Partners Pipeline</Text>
                      <Text style={styles.sectionSub}>Branch candidate breakdown across 10 official banks</Text>
                    </View>
                  </View>

                  <View style={styles.bankGrid}>
                    {bankStats.map((bank) => (
                      <View key={bank.key} style={[styles.bankCard, { borderLeftColor: bank.color, borderLeftWidth: 4 }]}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={{ fontSize: 18 }}>{bank.icon}</Text>
                          <View style={[styles.bankCountBadge, { backgroundColor: bank.color }]}>
                            <Text style={styles.bankCountText}>{bank.count}</Text>
                          </View>
                        </View>
                        <Text style={styles.bankCardName}>{bank.name}</Text>
                        <Text style={styles.bankCardSub}>{bank.count} candidates in branch</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* ===================== TAB 2: TEAM LEADERS ===================== */}
              {activeTab === 'tls' && (
                <View style={styles.tabContent}>
                  <View style={styles.tabHeaderRow}>
                    <View>
                      <Text style={styles.sectionHeading}>Team Leaders ({tls.length})</Text>
                      <Text style={styles.sectionSub}>Tap any TL to inspect their team HRs and candidates.</Text>
                    </View>
                    <TouchableOpacity style={styles.addBtn} onPress={() => setTlModalVisible(true)}>
                      <Text style={styles.addBtnText}>+ Add TL</Text>
                    </TouchableOpacity>
                  </View>

                  {tls.length === 0 ? (
                    <View style={styles.emptyCard}>
                      <Text style={styles.emptyTitle}>No Team Leaders in this branch</Text>
                      <Text style={styles.emptySub}>Add your first Team Leader to start building your squad.</Text>
                      <TouchableOpacity style={[styles.addBtn, { marginTop: 12 }]} onPress={() => setTlModalVisible(true)}>
                        <Text style={styles.addBtnText}>+ Add Team Leader</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    tls.map((tl, idx) => {
                      const isApproved = tl.approvalStatus === 'approved';
                      const isPending = tl.approvalStatus === 'pending';
                      return (
                        <TouchableOpacity
                          key={tl.id || idx}
                          style={styles.fullCard}
                          onPress={() => handleOpenTl(tl.id)}
                          activeOpacity={0.7}
                        >
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.fullCardTitle}>{tl.name} ➔</Text>
                              <Text style={styles.fullCardMeta}>📧 {tl.email}</Text>
                              {tl.mobile ? <Text style={styles.fullCardMeta}>📱 {tl.mobile}</Text> : null}
                            </View>
                            <View style={[styles.statusBadge, { backgroundColor: isApproved ? '#dcfce7' : isPending ? '#fef3c7' : '#fee2e2' }]}>
                              <Text style={[styles.statusBadgeText, { color: isApproved ? '#15803d' : isPending ? '#b45309' : '#b91c1c' }]}>
                                {isApproved ? '✓ APPROVED' : isPending ? '⏳ PENDING' : '✗ REJECTED'}
                              </Text>
                            </View>
                          </View>

                          <View style={styles.cardDivider} />

                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Text style={{ fontSize: 12, color: '#64748b' }}>
                              Assigned HRs: <Text style={{ fontWeight: '800', color: '#0f172a' }}>{tl.assignedHrsCount || 0}</Text>
                            </Text>
                            <Text style={{ fontSize: 12, color: '#0284c7', fontWeight: '700' }}>
                              View Team HRs ➔
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })
                  )}
                </View>
              )}

              {/* ===================== TAB 3: BRANCH HRS ===================== */}
              {activeTab === 'hrs' && (
                <View style={styles.tabContent}>
                  <View style={styles.tabHeaderRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sectionHeading}>Branch Executive HRs ({hrs.length})</Text>
                      <Text style={styles.sectionSub}>All HRs assigned under your branch</Text>
                    </View>
                    <TouchableOpacity style={styles.addBtn} onPress={() => setHrModalVisible(true)}>
                      <Text style={styles.addBtnText}>+ Add HR</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Filter by Team Leader */}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                    <TouchableOpacity
                      style={[styles.statusPill, hrTlFilter === 'all' && styles.statusPillActive]}
                      onPress={() => setHrTlFilter('all')}
                    >
                      <Text style={[styles.statusPillText, hrTlFilter === 'all' && styles.statusPillTextActive]}>
                        All TLs ({hrs.length})
                      </Text>
                    </TouchableOpacity>
                    {tls.map((t) => (
                      <TouchableOpacity
                        key={t.id}
                        style={[styles.statusPill, hrTlFilter === t.id && styles.statusPillActive]}
                        onPress={() => setHrTlFilter(t.id)}
                      >
                        <Text style={[styles.statusPillText, hrTlFilter === t.id && styles.statusPillTextActive]}>
                          TL: {t.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search HR by name, code, email..."
                    placeholderTextColor="#94a3b8"
                    value={hrSearch}
                    onChangeText={setHrSearch}
                  />

                  {filteredHrs.length === 0 ? (
                    <View style={styles.emptyCard}>
                      <Text style={styles.emptyTitle}>No Branch HRs found</Text>
                      <Text style={styles.emptySub}>Tap "+ Add HR" to create an executive under this branch.</Text>
                    </View>
                  ) : (
                    filteredHrs.map((hr, idx) => (
                      <View key={hr.id || idx} style={styles.fullCard}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.fullCardTitle}>{hr.name}</Text>
                            <Text style={styles.fullCardMeta}>📧 {hr.email} {hr.mobile ? `• 📱 ${hr.mobile}` : ''}</Text>
                          </View>
                          <View style={styles.referralCodeBadge}>
                            <Text style={styles.referralCodeText}>{hr.referralCode || 'HR CODE'}</Text>
                          </View>
                        </View>

                        <View style={styles.cardDivider} />

                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={{ fontSize: 12, color: '#0284c7', fontWeight: '700' }}>
                            TL: {hr.teamLeaderName || 'Direct Branch HR'}
                          </Text>
                          <Text style={{ fontSize: 12, color: '#64748b' }}>
                            Candidates: <Text style={{ fontWeight: '800', color: '#0f172a' }}>{hr.candidatesApplied || hr.candidatesCount || 0}</Text>
                          </Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              )}

              {/* ===================== TAB 4: PIPELINE ===================== */}
              {activeTab === 'apps' && (
                <View style={styles.tabContent}>
                  <View style={styles.tabHeaderRow}>
                    <View>
                      <Text style={styles.sectionHeading}>Branch Candidate Pipeline</Text>
                      <Text style={styles.sectionSub}>All applications across your branch</Text>
                    </View>
                  </View>

                  {/* Quick Date Filters */}
                  <View style={styles.dateFilterRow}>
                    {[
                      { key: 'all', label: 'All' },
                      { key: 'today', label: 'Today' },
                      { key: 'yesterday', label: 'Yesterday 🟡' },
                      { key: 'last7', label: 'Last 7D' },
                    ].map((d) => (
                      <TouchableOpacity
                        key={d.key}
                        style={[styles.dateFilterBtn, dateFilter === d.key && styles.dateFilterBtnActive]}
                        onPress={() => setDateFilter(d.key)}
                      >
                        <Text style={[styles.dateFilterText, dateFilter === d.key && styles.dateFilterTextActive]}>
                          {d.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {/* Search */}
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search candidate, job, company, HR..."
                    placeholderTextColor="#94a3b8"
                    value={appSearch}
                    onChangeText={setAppSearch}
                  />

                  {/* Status Pills */}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                    {['all', 'applied', 'shortlisted', 'interview', 'selected', 'rejected'].map((st) => (
                      <TouchableOpacity
                        key={st}
                        style={[styles.statusPill, appStatus === st && styles.statusPillActive]}
                        onPress={() => setAppStatus(st)}
                      >
                        <Text style={[styles.statusPillText, appStatus === st && styles.statusPillTextActive]}>
                          {st.charAt(0).toUpperCase() + st.slice(1)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  {/* TL Filter Pills */}
                  {tls.length > 0 ? (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
                      <TouchableOpacity
                        style={[styles.statusPill, appTlFilter === 'all' && styles.statusPillActive]}
                        onPress={() => setAppTlFilter('all')}
                      >
                        <Text style={[styles.statusPillText, appTlFilter === 'all' && styles.statusPillTextActive]}>
                          All TLs
                        </Text>
                      </TouchableOpacity>
                      {tls.map((t) => (
                        <TouchableOpacity
                          key={t.id}
                          style={[styles.statusPill, appTlFilter === t.id && styles.statusPillActive]}
                          onPress={() => setAppTlFilter(t.id)}
                        >
                          <Text style={[styles.statusPillText, appTlFilter === t.id && styles.statusPillTextActive]}>
                            TL: {t.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  ) : null}

                  {filteredApps.length === 0 ? (
                    <View style={styles.emptyCard}>
                      <Text style={styles.emptyTitle}>No applications found</Text>
                      <Text style={styles.emptySub}>No candidate applications match your current filters.</Text>
                    </View>
                  ) : (
                    filteredApps.map((app, idx) => {
                      const badge = getStatusBadge(app.status);
                      const cardBg = getBankCardBg(app.companyName, app.jobTitle);
                      const paymentAmt = getAppPaymentAmount(app);
                      const candidateMobile = app.candidateMobile;
                      const candidateEmail = app.candidateEmail;
                      const candidateExp = app.experience || app.candidateExperience || 'Fresher';
                      const candidateLocation = app.city || app.candidateCity || app.location || app.candidateLocation || '';
                      const candidateDob = app.dob || app.candidateDob || '';
                      const hrName = app.referringHrName || app.hrName || 'Branch HR';
                      const appNumber = String(app.id || idx + 1).slice(-6).toUpperCase();
                      const formattedDate = app.appliedAt ? new Date(app.appliedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Recent';

                      return (
                        <View key={app.id || idx} style={[styles.gradientCard, { backgroundColor: cardBg }]}>
                          {/* Glowing Overlay */}
                          <View style={styles.cardGlowOverlay} />

                          {/* Top Row: Candidate Name + Bank Badge + Status Badge */}
                          <View style={styles.cardHeaderRow}>
                            <View style={{ flex: 1, paddingRight: 8 }}>
                              <Text style={styles.cardCandidateName}>{app.candidateName || 'Applicant'}</Text>
                              <View style={styles.cardRoleRow}>
                                <Text style={styles.cardJobTitle} numberOfLines={1}>
                                  {app.jobTitle || 'Executive'}
                                </Text>
                                <View style={styles.cardBankBadge}>
                                  <Text style={styles.cardBankBadgeText}>
                                    🏦 {app.companyName || 'Corporate Partner'}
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
                            <Text style={styles.cardJobNumber}>#APP-{appNumber}</Text>
                            <Text style={styles.cardDateTime}>📅 {formattedDate}</Text>
                          </View>

                          {/* Hierarchy Tags: Branch + Referring HR + TL */}
                          <View style={styles.metaTagsRow}>
                            <View style={styles.branchTag}>
                              <Text style={styles.branchTagText}>🏢 {currentUser?.branch || 'Branch'}</Text>
                            </View>
                            <View style={styles.hrTag}>
                              <Text style={styles.hrTagText}>👤 HR: {hrName}</Text>
                            </View>
                            {(app.referringTlName || app.tlName) ? (
                              <View style={styles.tlTag}>
                                <Text style={styles.tlTagText}>👥 TL: {app.referringTlName || app.tlName}</Text>
                              </View>
                            ) : null}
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
                              <Text style={styles.hrRefLabel}>Referred By: </Text>
                              <Text style={styles.hrRefName}>{hrName}</Text>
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
                              onPress={() => handleOpenStatusModal(app)}
                              activeOpacity={0.8}
                            >
                              <Text style={styles.updateStatusBtnText}>✏️ Update Status</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      );
                    })
                  )}
                </View>
              )}

              {/* ===================== TAB 5: INTERVIEWS ===================== */}
              {activeTab === 'interviews' && (
                <View style={styles.tabContent}>
                  <View style={styles.tabHeaderRow}>
                    <View>
                      <Text style={styles.sectionHeading}>Branch Interviews ({interviewsList.length})</Text>
                      <Text style={styles.sectionSub}>Candidates invited for client interviews</Text>
                    </View>
                  </View>

                  {interviewsList.length === 0 ? (
                    <View style={styles.emptyCard}>
                      <Text style={styles.emptyTitle}>No active interviews scheduled</Text>
                      <Text style={styles.emptySub}>When candidates from this branch are scheduled for interviews, they will appear here.</Text>
                    </View>
                  ) : (
                    interviewsList.map((app, idx) => {
                      const bankColor = getBankBrandColor(app.companyName, app.jobTitle);
                      return (
                        <View key={app.id || idx} style={styles.appCard}>
                          <View style={[styles.bankTopStrip, { backgroundColor: bankColor }]} />
                          <View style={styles.appCardBody}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.appName}>{app.candidateName}</Text>
                                <Text style={styles.appMeta}>{app.jobTitle} • {app.companyName}</Text>
                              </View>
                              <View style={[styles.statusBadge, { backgroundColor: '#ede9fe' }]}>
                                <Text style={[styles.statusBadgeText, { color: '#6d28d9' }]}>INTERVIEW</Text>
                              </View>
                            </View>

                            <View style={styles.interviewInfoBox}>
                              <Text style={styles.interviewDateText}>
                                🗓 Interview: {app.interviewDate ? new Date(app.interviewDate).toLocaleString() : 'Date to be confirmed'}
                              </Text>
                              {app.interviewRound ? (
                                <Text style={styles.interviewRoundText}>Round: {app.interviewRound}</Text>
                              ) : null}
                            </View>

                            <View style={styles.cardDivider} />

                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                              <Text style={{ fontSize: 11, color: '#0284c7', fontWeight: '700' }}>
                                HR: {app.referringHrName || 'Branch HR'} {app.referringTlName ? `(TL: ${app.referringTlName})` : ''}
                              </Text>
                              <View style={{ flexDirection: 'row', gap: 8 }}>
                                {app.candidateMobile ? (
                                  <>
                                    <TouchableOpacity
                                      style={styles.contactActionBtn}
                                      onPress={() => Linking.openURL(`tel:${app.candidateMobile}`)}
                                    >
                                      <Text style={styles.contactActionText}>📞 Call</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                      style={[styles.contactActionBtn, { backgroundColor: '#25D366' }]}
                                      onPress={() => Linking.openURL(`https://wa.me/91${app.candidateMobile.replace(/\D/g, '')}`)}
                                    >
                                      <Text style={[styles.contactActionText, { color: '#fff' }]}>💬 WA</Text>
                                    </TouchableOpacity>
                                  </>
                                ) : null}
                              </View>
                            </View>
                          </View>
                        </View>
                      );
                    })
                  )}
                </View>
              )}

              {/* ===================== TAB 6: INCENTIVES ===================== */}
              {activeTab === 'incentives' && (
                <View style={styles.tabContent}>
                  <View style={styles.heroBanner}>
                    <Text style={styles.heroBannerTitle}>Branch Projected Commission Pool</Text>
                    <Text style={[styles.heroBannerValue, { fontSize: 30, color: '#86efac' }]}>
                      ₹{totalExpectedIncentives.toLocaleString()}
                    </Text>
                    <Text style={styles.heroBannerSub}>
                      Total combined commission for all placed and ongoing candidates from this branch
                    </Text>
                  </View>

                  <View style={styles.tabHeaderRow}>
                    <Text style={styles.sectionHeading}>HR-wise Incentive Breakdown</Text>
                  </View>

                  {hrs.length === 0 ? (
                    <View style={styles.emptyCard}>
                      <Text style={styles.emptyTitle}>No Branch HRs registered yet</Text>
                    </View>
                  ) : (
                    hrs.map((hr, idx) => (
                      <View key={hr.id || idx} style={styles.fullCard}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.fullCardTitle}>{hr.name}</Text>
                            <Text style={styles.fullCardMeta}>Referral: {hr.referralCode} • TL: {hr.teamLeaderName || 'Direct Branch'}</Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={{ fontSize: 16, fontWeight: '800', color: '#16a34a' }}>
                              ₹{(hr.expectedAmount || hr.totalAmount || 0).toLocaleString()}
                            </Text>
                            <Text style={{ fontSize: 10, color: '#64748b' }}>Projected Pool</Text>
                          </View>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              )}

              {/* ===================== TAB 7: IT TEAM & PROJECTS (MATCHING WEBSITE EXACTLY) ===================== */}
              {activeTab === 'it_projects' && (
                <View style={styles.tabContent}>
                  <BranchItProjectsScreen currentUser={currentUser} />
                </View>
              )}

              {/* ===================== TAB: BRANCH ADS ===================== */}
              {activeTab === 'ads' && (
                <View style={styles.tabContent}>
                  <BranchManagerAdsScreen currentUser={currentUser} />
                </View>
              )}

              {/* ===================== TAB 8: OFFERS & TARGETS ===================== */}
              {activeTab === 'offers_targets' && (
                <View style={styles.tabContent}>
                  <OffersTargetsScreen currentUser={currentUser} />
                </View>
              )}

              {/* ===================== TAB 9: FIC BANK PROOFS ===================== */}
              {activeTab === 'bank_proofs' && (
                <View style={styles.tabContent}>
                  <AdminBankProofsScreen currentUser={currentUser} branch={cleanManagerBranch} />
                </View>
              )}          </>
          )}
        </ScrollView>
      )}

      {/* ===================== ADD TL MODAL ===================== */}
      <Modal visible={tlModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add New Team Leader</Text>
            <Text style={styles.modalSub}>
              New TLs require Super Admin approval before they can log in to {currentUser?.branch || 'this branch'}.
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Full Name *"
              placeholderTextColor="#94a3b8"
              value={tlForm.name}
              onChangeText={(t) => setTlForm({ ...tlForm, name: t })}
            />
            <TextInput
              style={styles.input}
              placeholder="Email Address *"
              placeholderTextColor="#94a3b8"
              keyboardType="email-address"
              autoCapitalize="none"
              value={tlForm.email}
              onChangeText={(t) => setTlForm({ ...tlForm, email: t })}
            />
            <TextInput
              style={styles.input}
              placeholder="Password *"
              placeholderTextColor="#94a3b8"
              secureTextEntry
              value={tlForm.password}
              onChangeText={(t) => setTlForm({ ...tlForm, password: t })}
            />
            <TextInput
              style={styles.input}
              placeholder="Mobile Number (Optional)"
              placeholderTextColor="#94a3b8"
              keyboardType="phone-pad"
              value={tlForm.mobile}
              onChangeText={(t) => setTlForm({ ...tlForm, mobile: t })}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.cancelBtn]}
                onPress={() => setTlModalVisible(false)}
                disabled={tlSaving}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.submitBtn]}
                onPress={handleCreateTl}
                disabled={tlSaving}
              >
                {tlSaving ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>Submit for Approval</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ===================== ADD HR MODAL ===================== */}
      <Modal visible={hrModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add Branch HR Executive</Text>
            <Text style={styles.modalSub}>
              Add an HR executive and optionally assign them to a Team Leader in {currentUser?.branch || 'this branch'}.
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Full Name *"
              placeholderTextColor="#94a3b8"
              value={hrForm.name}
              onChangeText={(t) => setHrForm({ ...hrForm, name: t })}
            />
            <TextInput
              style={styles.input}
              placeholder="Email Address *"
              placeholderTextColor="#94a3b8"
              keyboardType="email-address"
              autoCapitalize="none"
              value={hrForm.email}
              onChangeText={(t) => setHrForm({ ...hrForm, email: t })}
            />
            <TextInput
              style={styles.input}
              placeholder="Password *"
              placeholderTextColor="#94a3b8"
              secureTextEntry
              value={hrForm.password}
              onChangeText={(t) => setHrForm({ ...hrForm, password: t })}
            />
            <TextInput
              style={styles.input}
              placeholder="Mobile Number (Optional)"
              placeholderTextColor="#94a3b8"
              keyboardType="phone-pad"
              value={hrForm.mobile}
              onChangeText={(t) => setHrForm({ ...hrForm, mobile: t })}
            />

            {tls.length > 0 ? (
              <View style={{ marginBottom: 12 }}>
                <Text style={styles.inputLabel}>Assign to Team Leader (Optional):</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }}>
                  <TouchableOpacity
                    style={[styles.statusSelectBtn, !hrForm.teamLeaderId && styles.statusSelectBtnActive]}
                    onPress={() => setHrForm({ ...hrForm, teamLeaderId: '' })}
                  >
                    <Text style={[styles.statusSelectText, !hrForm.teamLeaderId && styles.statusSelectTextActive]}>
                      Direct Branch HR
                    </Text>
                  </TouchableOpacity>
                  {tls.map((t) => (
                    <TouchableOpacity
                      key={t.id}
                      style={[styles.statusSelectBtn, hrForm.teamLeaderId === t.id && styles.statusSelectBtnActive]}
                      onPress={() => setHrForm({ ...hrForm, teamLeaderId: t.id })}
                    >
                      <Text style={[styles.statusSelectText, hrForm.teamLeaderId === t.id && styles.statusSelectTextActive]}>
                        TL: {t.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            <View style={{ marginBottom: 12 }}>
              <Text style={styles.modalLabel}>HR Work Type</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                {[
                  { key: 'hr', label: '🏢 Office HR' },
                  { key: 'wfh_hr', label: '🏠 Work From HR' },
                ].map((opt) => (
                  <TouchableOpacity
                    key={opt.key}
                    style={[
                      styles.statusSelectBtn,
                      (hrForm.role || 'hr') === opt.key && styles.statusSelectBtnActive,
                    ]}
                    onPress={() => setHrForm({ ...hrForm, role: opt.key })}
                  >
                    <Text
                      style={[
                        styles.statusSelectText,
                        (hrForm.role || 'hr') === opt.key && styles.statusSelectTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.cancelBtn]}
                onPress={() => setHrModalVisible(false)}
                disabled={hrSaving}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.submitBtn]}
                onPress={handleCreateHr}
                disabled={hrSaving}
              >
                {hrSaving ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>Create HR</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ===================== STATUS UPDATE MODAL ===================== */}
      <Modal visible={statusModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Update Application Status</Text>
            {selectedApp ? (
              <Text style={styles.modalSub}>
                Candidate: <Text style={{ fontWeight: '700', color: '#0f172a' }}>{selectedApp.candidateName}</Text>
                {'\n'}Role: {selectedApp.jobTitle} • {selectedApp.companyName}
              </Text>
            ) : null}

            <Text style={styles.inputLabel}>Select New Status:</Text>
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
                'Joined in Manipal Training',
                'Joined in Cracket Training',
                'Loan Process Finished',
                'Loan Process Dropped',
                'Training Dropped',
                'Closed',
                'Joined Manipal',
                'Rejected',
              ].map((st) => (
                <TouchableOpacity
                  key={st}
                  style={[styles.statusSelectBtn, newStatus === st && styles.statusSelectBtnActive]}
                  onPress={() => setNewStatus(st)}
                >
                  <Text style={[styles.statusSelectText, newStatus === st && styles.statusSelectTextActive]}>
                    {st}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {newStatus.toLowerCase().includes('interview') ? (
              <View style={{ marginTop: 10 }}>
                <Text style={styles.inputLabel}>Interview Date & Time (YYYY-MM-DD HH:MM):</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. 2026-11-05 11:30"
                  placeholderTextColor="#94a3b8"
                  value={interviewDate}
                  onChangeText={setInterviewDate}
                />
              </View>
            ) : null}

            <Text style={[styles.inputLabel, { marginTop: 10 }]}>Internal Notes (Optional):</Text>
            <TextInput
              style={[styles.input, { height: 60 }]}
              placeholder="Add interview round or feedback..."
              placeholderTextColor="#94a3b8"
              multiline
              value={statusNotes}
              onChangeText={setStatusNotes}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.cancelBtn]}
                onPress={() => setStatusModalVisible(false)}
                disabled={updatingStatus}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.submitBtn]}
                onPress={handleSaveStatus}
                disabled={updatingStatus}
              >
                {updatingStatus ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>Save Status</Text>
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
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 10,
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600',
  },
  header: {
    backgroundColor: '#0284c7',
    paddingTop: 45,
    paddingBottom: 14,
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
  headerRoleBadge: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  headerRoleText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
  },
  headerBranchBadge: {
    backgroundColor: 'rgba(0,0,0,0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  headerBranchText: {
    color: '#e0f2fe',
    fontSize: 11,
    fontWeight: '700',
  },
  logoutBtn: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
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
    paddingVertical: 6,
    gap: 6,
  },
  tabBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  tabBtnActive: {
    backgroundColor: '#0284c7',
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
    paddingBottom: 40,
  },
  tabContent: {
    gap: 14,
  },
  heroBanner: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    padding: 18,
    marginBottom: 4,
  },
  heroBannerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#fff',
  },
  heroBannerSub: {
    fontSize: 12,
    color: '#cbd5e1',
    marginTop: 4,
    lineHeight: 17,
  },
  heroBannerValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#86efac',
    marginTop: 4,
  },
  bannerStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    padding: 10,
    borderRadius: 10,
  },
  bannerStat: {
    alignItems: 'center',
    flex: 1,
  },
  bannerStatNum: {
    fontSize: 15,
    fontWeight: '800',
    color: '#fff',
  },
  bannerStatLbl: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 2,
    fontWeight: '600',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    minWidth: '46%',
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 1,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '900',
    marginVertical: 4,
  },
  kpiSub: {
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: '600',
  },
  quickActionBox: {
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quickActionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1e40af',
  },
  quickActionSub: {
    fontSize: 11,
    color: '#3b82f6',
    marginTop: 2,
  },
  addBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  addBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  leaderboardCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 1,
  },
  leaderboardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  leaderboardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  leaderboardSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  countPill: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  leaderboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  medalText: {
    fontSize: 16,
    width: 24,
    fontWeight: '700',
    color: '#64748b',
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0284c7',
  },
  hrNameText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  hrCodeText: {
    fontSize: 11,
    color: '#64748b',
  },
  sourcedBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    alignItems: 'center',
  },
  sourcedVal: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  sourcedSub: {
    fontSize: 9,
    color: '#64748b',
    fontWeight: '600',
  },
  bankGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  bankCard: {
    flex: 1,
    minWidth: '47%',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  bankCountBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  bankCountText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
  },
  bankCardName: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 6,
  },
  bankCardSub: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2,
  },
  fullCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
    elevation: 1,
  },
  fullCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  fullCardMeta: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 10,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  referralCodeBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  referralCodeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f172a',
  },
  viewCandidatesBtn: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  viewCandidatesBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  backBtn: {
    marginBottom: 8,
    paddingVertical: 4,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0284c7',
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  sectionSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 4,
  },
  tabHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  searchInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0f172a',
    marginBottom: 10,
  },
  dateFilterRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  dateFilterBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
  },
  dateFilterBtnActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  dateFilterText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  dateFilterTextActive: {
    color: '#fff',
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginRight: 6,
  },
  statusPillActive: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  statusPillTextActive: {
    color: '#fff',
  },
  appCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
    marginBottom: 10,
    elevation: 1,
  },
  bankTopStrip: {
    height: 4,
    width: '100%',
  },
  appCardBody: {
    padding: 12,
  },
  appName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  appMeta: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  jobBox: {
    marginTop: 8,
    backgroundColor: '#f8fafc',
    padding: 8,
    borderRadius: 8,
  },
  jobTitleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  jobCompanyText: {
    fontSize: 11,
    color: '#64748b',
  },
  updateStatusBtn: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  updateStatusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  interviewInfoBox: {
    marginTop: 8,
    backgroundColor: '#f5f3ff',
    padding: 10,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#7c3aed',
  },
  interviewDateText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6d28d9',
  },
  interviewRoundText: {
    fontSize: 11,
    color: '#5b21b6',
    marginTop: 2,
  },
  contactActionBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  contactActionText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  emptySub: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 4,
  },
  emptyText: {
    paddingVertical: 20,
    textAlign: 'center',
    color: '#94a3b8',
    fontSize: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  modalSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4,
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0f172a',
    marginBottom: 10,
  },
  statusOptionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  statusSelectBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginRight: 6,
  },
  statusSelectBtnActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  statusSelectText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  statusSelectTextActive: {
    color: '#fff',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelBtn: {
    backgroundColor: '#f1f5f9',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  submitBtn: {
    backgroundColor: '#0284c7',
  },
  submitBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff',
  },

  /* ================= DRAWER STYLES ================= */
  drawerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    flexDirection: 'row',
  },
  drawerPanel: {
    width: '78%',
    maxWidth: 320,
    height: '100%',
    backgroundColor: '#0a0f1d',
    borderRightWidth: 1,
    borderRightColor: '#1e293b',
  },
  drawerDismissBackdrop: {
    flex: 1,
    height: '100%',
  },
  drawerBrandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 45,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  drawerBrandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  drawerLogo: {
    width: 32,
    height: 32,
    borderRadius: 8,
    marginRight: 10,
  },
  brandFIC: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '900',
  },
  brandPro: {
    color: '#f59e0b',
    fontSize: 15,
    fontWeight: '900',
  },
  drawerPortalSub: {
    color: '#64748b',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginTop: 2,
  },
  drawerCloseBtn: {
    padding: 6,
  },
  drawerCloseText: {
    color: '#94a3b8',
    fontSize: 18,
    fontWeight: '700',
  },
  drawerBranchBadgeRow: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    backgroundColor: '#080d19',
  },
  drawerBranchTag: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#38bdf8',
    letterSpacing: 0.5,
  },
  sidebarItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 14,
    marginHorizontal: 10,
    marginVertical: 2,
    borderRadius: 8,
  },
  sidebarItemActive: {
    backgroundColor: '#2563eb',
  },
  sidebarItemIcon: {
    fontSize: 16,
    color: '#94a3b8',
    marginRight: 12,
    width: 22,
    textAlign: 'center',
  },
  sidebarItemIconActive: {
    color: '#ffffff',
  },
  sidebarItemLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94a3b8',
    flex: 1,
  },
  sidebarItemLabelActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  drawerFooter: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    backgroundColor: '#070b14',
  },
  drawerFooterUser: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  drawerUserName: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  drawerUserRole: {
    color: '#f59e0b',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  drawerLogoutBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  drawerLogoutText: {
    color: '#ef4444',
    fontSize: 11,
    fontWeight: '700',
  },

  /* ================= GRADIENT CARD STYLES ================= */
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
  metaTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginVertical: 4,
  },
  branchTag: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  branchTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#38bdf8',
  },
  hrTag: {
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.3)',
  },
  hrTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#d8b4fe',
  },
  tlTag: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)',
  },
  tlTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#86efac',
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
  callActionBtn: {
    flex: 1,
    backgroundColor: 'rgba(16, 185, 129, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.5)',
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  callActionText: {
    color: '#86efac',
    fontWeight: '800',
    fontSize: 11,
  },
  waActionBtn: {
    flex: 1,
    backgroundColor: 'rgba(37, 211, 102, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.5)',
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  waActionText: {
    color: '#6ee7b7',
    fontWeight: '800',
    fontSize: 11,
  },
  updateStatusBtnText: {
    color: '#0f172a',
    fontWeight: '800',
    fontSize: 11,
  },


  webKpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 8,
  },
  webKpiCard: {
    width: '48%',
    flexGrow: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  webKpiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  webKpiTitle: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.3,
    flex: 1,
    paddingRight: 4,
  },
  webKpiIconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webKpiVal: {
    fontSize: 22,
    fontWeight: '900',
    lineHeight: 26,
    marginVertical: 2,
  },
  webKpiSub: {
    fontSize: 10,
    fontWeight: '700',
  },


  /* Web-identical Leaderboard Boards */
  webBoardCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 14,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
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
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webAvatarText: {
    fontSize: 14,
    fontWeight: '800',
  },
  webRankBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 17,
    height: 17,
    borderRadius: 8.5,
    borderWidth: 1.5,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  webRankBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
  },
  webHrName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  webCodeBox: {
    alignSelf: 'flex-start',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    marginTop: 3,
  },
  webCodeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  webScoreBox: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    minWidth: 46,
  },
  webScoreVal: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0284c7',
  },
  webScoreLbl: {
    fontSize: 9,
    fontWeight: '700',
    color: '#0369a1',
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
