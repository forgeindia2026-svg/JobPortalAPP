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
  Share,
} from 'react-native';
import apiClient from '../../services/api';
import TlDailyReportScreen from './TlDailyReportScreen';
import HrDailyReportScreen from '../Common/HrDailyReportScreen';
import {
  computeHrLeaderboardStats,
  LEADERBOARD_DATE_FILTERS,
  filterApplicationsByDate,
  filterSelectedApplicationsByDate,
  filterClosedApplicationsByDate,
  getRecentMonthOptions,
  getActiveDateRangeSubtext,
} from '../../constants/leaderboardHelper';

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

const getBankBrandColor = (companyName, jobTitle) => {
  const text = `${companyName || ''} ${jobTitle || ''}`.toLowerCase();
  for (const [key, color] of Object.entries(BANK_BRAND_COLORS)) {
    if (text.includes(key)) return color;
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

export default function TeamLeaderDashboardScreen({ currentUser, onLogout }) {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'team_hrs' | 'applications' | 'interviews' | 'incentives'
  const [overviewData, setOverviewData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedHr, setSelectedHr] = useState(null);

  // Status update modal
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [selectedApp, setSelectedApp] = useState(null);
  const [newStatus, setNewStatus] = useState('Shortlisted');
  const [statusNotes, setStatusNotes] = useState('');
  const [interviewDate, setInterviewDate] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Search & Filters
  const [appSearch, setAppSearch] = useState('');
  const [appStatusFilter, setAppStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'today' | 'yesterday' | 'last7'
  const [hrSearch, setHrSearch] = useState('');

  // Create HR Modal
  const [hrModalOpen, setHrModalOpen] = useState(false);
  const [hrName, setHrName] = useState('');
  const [hrEmail, setHrEmail] = useState('');
  const [hrPassword, setHrPassword] = useState('');
  const [hrMobile, setHrMobile] = useState('');
  const [hrRole, setHrRole] = useState('hr');
  const [hrSaving, setHrSaving] = useState(false);

  const fetchTlOverview = useCallback(async () => {
    try {
      const res = await apiClient.get('/api/users/team-leaders/' + (currentUser?.id || '') + '/overview');
      setOverviewData(res.data);
    } catch (err) {
      console.warn('Error fetching TL overview:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    fetchTlOverview();
  }, [fetchTlOverview]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchTlOverview();
  };

  const handleCreateHr = async () => {
    if (!hrName.trim() || !hrEmail.trim() || !hrPassword) {
      Alert.alert('Required Fields', 'Please enter Name, Email, and Password.');
      return;
    }
    try {
      setHrSaving(true);
      const res = await apiClient.post('/api/users/hr', {
        name: hrName.trim(),
        email: hrEmail.trim(),
        password: hrPassword,
        mobile: hrMobile.trim(),
        teamLeaderId: currentUser?.id,
        branchManagerId: currentUser?.branchManagerId || '',
        branch: currentUser?.branch || '',
        role: hrRole || 'hr',
      });
      Alert.alert(
        'HR Created!',
        `HR "${res.data?.name || hrName}" added to your team successfully!\nReferral Code: ${res.data?.referralCode || ''}`
      );
      setHrName('');
      setHrEmail('');
      setHrPassword('');
      setHrMobile('');
      setHrRole('hr');
      setHrModalOpen(false);
      fetchTlOverview();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || err.message || 'Failed to create HR');
    } finally {
      setHrSaving(false);
    }
  };

  const handleDeleteHr = (hr) => {
    Alert.alert(
      'Remove HR',
      `Are you sure you want to remove HR "${hr.name}" from your team?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiClient.delete(`/api/users/hr/${hr.id || hr._id}`);
              Alert.alert('Removed', `HR "${hr.name}" has been removed.`);
              fetchTlOverview();
            } catch (err) {
              Alert.alert('Error', err.response?.data?.error || 'Failed to remove HR');
            }
          },
        },
      ]
    );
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
    const isRejected = String(newStatus || '').toLowerCase().trim() === 'rejected';
    const cleanReason = String(statusNotes || '').trim();
    if (isRejected && cleanReason.length < 2) {
      Alert.alert('Rejection Reason Required', 'Please enter the Rejection Reason in Notes before marking as Rejected.');
      return;
    }
    try {
      setUpdatingStatus(true);
      await apiClient.put(`/api/applications/${selectedApp.id}/status`, {
        status: newStatus,
        notes: statusNotes,
        adminNotes: isRejected ? `Rejected: ${cleanReason}` : statusNotes,
        rejectionReason: isRejected ? cleanReason : '',
        updatedBy: currentUser?.id || currentUser?._id || '',
        updatedByRole: currentUser?.role || 'team_leader',
        updatedByName: currentUser?.name || 'Team Leader',
        interviewDate: newStatus.toLowerCase().includes('interview') ? interviewDate : undefined,
      });
      Alert.alert('Success', `Status updated to "${newStatus}"!`);
      setStatusModalVisible(false);
      fetchTlOverview();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || err.message || 'Failed to update status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const hrs = overviewData?.hrs || [];
  const applications = overviewData?.applications || [];
  const validApplications = applications.filter((a) => a.status !== 'Payment Pending');

  // Filter applications by date range
  const dateFilteredApplications = useMemo(() => {
    if (dateFilter === 'all') return validApplications;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const yesterdayStart = todayStart - 86400000;
    const last7DaysStart = todayStart - 7 * 86400000;

    return validApplications.filter((app) => {
      const appDate = new Date(app.appliedAt || app.createdAt || 0).getTime();
      if (dateFilter === 'today') return appDate >= todayStart;
      if (dateFilter === 'yesterday') return appDate >= yesterdayStart && appDate < todayStart;
      if (dateFilter === 'last7') return appDate >= last7DaysStart;
      return true;
    });
  }, [validApplications, dateFilter]);

  // Filter applications by search and status
  const filteredApps = useMemo(() => {
    const q = appSearch.toLowerCase().trim();
    return dateFilteredApplications.filter((app) => {
      const matchesSearch =
        !q ||
        (app.candidateName && app.candidateName.toLowerCase().includes(q)) ||
        (app.candidateEmail && app.candidateEmail.toLowerCase().includes(q)) ||
        (app.jobTitle && app.jobTitle.toLowerCase().includes(q)) ||
        (app.companyName && app.companyName.toLowerCase().includes(q)) ||
        (app.referringHrName && app.referringHrName.toLowerCase().includes(q));

      const matchesStatus =
        appStatusFilter === 'all' ||
        String(app.status || '').toLowerCase() === appStatusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [dateFilteredApplications, appSearch, appStatusFilter]);

  // Filtered Team HRs
  const filteredHrs = useMemo(() => {
    if (!hrSearch.trim()) return hrs;
    const q = hrSearch.toLowerCase().trim();
    return hrs.filter((h) =>
      (h.name || '').toLowerCase().includes(q) ||
      (h.email || '').toLowerCase().includes(q) ||
      (h.referralCode || '').toLowerCase().includes(q) ||
      (h.mobile || '').includes(q)
    );
  }, [hrs, hrSearch]);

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

  // Calculate HR rankings for Leaderboards
  const hrRankings = useMemo(() => {
    const base = computeHrLeaderboardStats(hrs, filteredLeaderboardApps, filteredClosedApps);
    const selStats = computeHrLeaderboardStats(hrs, filteredLeaderboardApps, filteredSelectedApps);
    const selMap = new Map(selStats.map((s) => [s.id || s.referralCode, s.totalSelected || 0]));
    return base.map((b) => ({ ...b, totalSelected: selMap.get(b.id || b.referralCode) ?? 0 }));
  }, [hrs, filteredLeaderboardApps, filteredClosedApps, filteredSelectedApps]);

  const topSourcers = useMemo(() => {
    return [...hrRankings].sort((a, b) => b.totalSourced - a.totalSourced);
  }, [hrRankings]);

  const topSelected = useMemo(() => {
    return [...hrRankings].sort((a, b) => b.totalSelected - a.totalSelected);
  }, [hrRankings]);

  const topClosers = useMemo(() => {
    return [...hrRankings].sort((a, b) => b.totalClosed - a.totalClosed);
  }, [hrRankings]);

  const activeRangeSubtext = useMemo(() => {
    return getActiveDateRangeSubtext(leaderboardDateFilter, leaderboardCustomMonth);
  }, [leaderboardDateFilter, leaderboardCustomMonth]);

  const monthOptions = useMemo(() => getRecentMonthOptions(12), []);

  // KPIs
  const kpis = overviewData?.kpis || {
    totalHrs: hrs.length,
    totalCandidates: validApplications.length,
    totalAmount: 0,
    selectedCount: 0,
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Loading Team Leader Dashboard...</Text>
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
              <Text style={styles.headerRoleText}>TEAM LEADER</Text>
            </View>
            <View style={styles.headerBranchBadge}>
              <Text style={styles.headerBranchText}>{currentUser?.branch || 'Main Branch'}</Text>
            </View>
          </View>
          <Text style={styles.headerTitle}>{currentUser?.name || 'Team Leader'}</Text>
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={onLogout} activeOpacity={0.7}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs Navigation Row */}
      <View style={styles.tabsRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsScroll}>
          {[
            { key: 'overview', label: '📊 Overview' },
            { key: 'team_hrs', label: `👥 Team HRs (${hrs.length})` },
            { key: 'applications', label: `📄 Applications (${validApplications.length})` },
            { key: 'hr_daily_reports', label: '📊 Team HR Reports' },
            { key: 'interviews', label: `📅 Interviews (${interviewsList.length})` },
            { key: 'incentives', label: '🎁 Incentives' },
            { key: 'daily_report', label: '📋 Daily Report' },
          ].map((t) => (
            <TouchableOpacity
              key={t.key}
              style={[styles.tabBtn, activeTab === t.key && styles.tabBtnActive]}
              onPress={() => {
                setActiveTab(t.key);
                setSelectedHr(null);
              }}
            >
              <Text style={[styles.tabBtnText, activeTab === t.key && styles.tabBtnTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {activeTab === 'hr_daily_reports' ? (
        <HrDailyReportScreen currentUser={currentUser} userRole="team_leader" />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0284c7']} />}
        >
          {/* ===================== TAB 1: OVERVIEW ===================== */}
          {activeTab === 'overview' && (
            <View style={styles.tabContent}>
              {/* 4 KPI Cards Grid */}
              <View style={styles.kpiGrid}>
                <TouchableOpacity
                  style={[styles.kpiCard, { borderTopColor: '#0284c7', borderTopWidth: 4 }]}
                  onPress={() => setActiveTab('team_hrs')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.kpiLabel}>Assigned HRs</Text>
                  <Text style={[styles.kpiValue, { color: '#0284c7' }]}>{kpis.totalHrs || hrs.length}</Text>
                  <Text style={styles.kpiSub}>Active in team</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.kpiCard, { borderTopColor: '#3b82f6', borderTopWidth: 4 }]}
                  onPress={() => setActiveTab('applications')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.kpiLabel}>Candidates</Text>
                  <Text style={[styles.kpiValue, { color: '#3b82f6' }]}>{validApplications.length}</Text>
                  <Text style={styles.kpiSub}>Total applications</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.kpiCard, { borderTopColor: '#10b981', borderTopWidth: 4 }]}
                  onPress={() => setActiveTab('incentives')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.kpiLabel}>Expected Pool</Text>
                  <Text style={[styles.kpiValue, { color: '#10b981' }]}>
                    ₹{(kpis.totalAmount || 0).toLocaleString()}
                  </Text>
                  <Text style={styles.kpiSub}>Upcoming incentives</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.kpiCard, { borderTopColor: '#f59e0b', borderTopWidth: 4 }]}
                  onPress={() => setActiveTab('applications')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.kpiLabel}>Selected / Placed</Text>
                  <Text style={[styles.kpiValue, { color: '#f59e0b' }]}>{kpis.selectedCount || 0}</Text>
                  <Text style={styles.kpiSub}>Successful hires</Text>
                </TouchableOpacity>
              </View>

              {/* Quick Action Banner */}
              <View style={styles.quickActionBox}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.quickActionTitle}>Team Recruitment Squad</Text>
                  <Text style={styles.quickActionSub}>
                    Manage HR executives and track candidate submissions.
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.addHrActionBtn}
                  onPress={() => setHrModalOpen(true)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.addHrActionText}>+ Add HR</Text>
                </TouchableOpacity>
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

              {/* LEADERBOARD 1: Top Applications Received */}
              <View style={styles.leaderboardCard}>
                <View style={styles.leaderboardHeader}>
                  <View>
                    <Text style={styles.leaderboardTitle}>🚀 Top Applications Received</Text>
                    <Text style={styles.leaderboardSub}>
                      {activeRangeSubtext} • Ranked by candidates sourced from your team
                    </Text>
                  </View>
                  <View style={styles.countPill}>
                    <Text style={styles.countPillText}>{topSourcers.length} HRs</Text>
                  </View>
                </View>

                {topSourcers.length === 0 ? (
                  <Text style={styles.emptyText}>No HRs assigned to your team yet.</Text>
                ) : (
                  topSourcers.map((hr, idx) => {
                    const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`;
                    return (
                      <TouchableOpacity
                        key={hr.id || idx}
                        style={styles.leaderboardRow}
                        onPress={() => {
                          setSelectedHr(hr);
                          setActiveTab('team_hrs');
                        }}
                        activeOpacity={0.7}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                          <Text style={styles.medalText}>{medal}</Text>
                          <View style={styles.avatarCircle}>
                            <Text style={styles.avatarText}>{(hr.name || 'H')[0].toUpperCase()}</Text>
                          </View>
                          <View style={{ marginLeft: 10, flex: 1 }}>
                            <Text style={styles.hrNameText}>{hr.name}</Text>
                            <Text style={styles.hrCodeText}>Code: {hr.referralCode || 'N/A'}</Text>
                          </View>
                        </View>
                        <View style={styles.sourcedBadge}>
                          <Text style={styles.sourcedVal}>{hr.totalSourced}</Text>
                          <Text style={styles.sourcedSub}>Sourced</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>

              {/* LEADERBOARD 2: Top Selected (Selected Only) */}
              <View style={styles.leaderboardCard}>
                <View style={styles.leaderboardHeader}>
                  <View>
                    <Text style={styles.leaderboardTitle}>🏆 Top Selected</Text>
                    <Text style={styles.leaderboardSub}>
                      {activeRangeSubtext} • Ranked by Selected candidates only
                    </Text>
                  </View>
                  <View style={[styles.countPill, { backgroundColor: '#eff6ff' }]}>
                    <Text style={[styles.countPillText, { color: '#1d4ed8' }]}>Selected</Text>
                  </View>
                </View>

                {topSelected.length === 0 ? (
                  <Text style={styles.emptyText}>No HRs assigned to your team yet.</Text>
                ) : (
                  topSelected.map((hr, idx) => {
                    const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`;
                    return (
                      <TouchableOpacity
                        key={`sel-${hr.id || idx}`}
                        style={styles.leaderboardRow}
                        onPress={() => {
                          setSelectedHr(hr);
                          setActiveTab('team_hrs');
                        }}
                        activeOpacity={0.7}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                          <Text style={styles.medalText}>{medal}</Text>
                          <View style={[styles.avatarCircle, { backgroundColor: '#dbeafe' }]}>
                            <Text style={[styles.avatarText, { color: '#1d4ed8' }]}>
                              {(hr.name || 'H')[0].toUpperCase()}
                            </Text>
                          </View>
                          <View style={{ marginLeft: 10, flex: 1 }}>
                            <Text style={styles.hrNameText}>{hr.name}</Text>
                            <Text style={styles.hrCodeText}>Code: {hr.referralCode || 'N/A'}</Text>
                          </View>
                        </View>
                        <View style={[styles.sourcedBadge, { backgroundColor: '#eff6ff' }]}>
                          <Text style={[styles.sourcedVal, { color: '#1d4ed8' }]}>{hr.totalSelected || 0}</Text>
                          <Text style={[styles.sourcedSub, { color: '#2563eb' }]}>Selected</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>

              {/* LEADERBOARD 3: Top Closers (Joined & Closed Only) */}
              <View style={styles.leaderboardCard}>
                <View style={styles.leaderboardHeader}>
                  <View>
                    <Text style={styles.leaderboardTitle}>🤝 Top Closers</Text>
                    <Text style={styles.leaderboardSub}>
                      {activeRangeSubtext} • Ranked by Joined / Closed candidates
                    </Text>
                  </View>
                  <View style={[styles.countPill, { backgroundColor: '#dcfce7' }]}>
                    <Text style={[styles.countPillText, { color: '#15803d' }]}>Closed</Text>
                  </View>
                </View>

                {topClosers.length === 0 ? (
                  <Text style={styles.emptyText}>No HRs assigned to your team yet.</Text>
                ) : (
                  topClosers.map((hr, idx) => {
                    const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`;
                    return (
                      <TouchableOpacity
                        key={hr.id || idx}
                        style={styles.leaderboardRow}
                        onPress={() => {
                          setSelectedHr(hr);
                          setActiveTab('team_hrs');
                        }}
                        activeOpacity={0.7}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                          <Text style={styles.medalText}>{medal}</Text>
                          <View style={[styles.avatarCircle, { backgroundColor: '#fef3c7' }]}>
                            <Text style={[styles.avatarText, { color: '#b45309' }]}>
                              {(hr.name || 'H')[0].toUpperCase()}
                            </Text>
                          </View>
                          <View style={{ marginLeft: 10, flex: 1 }}>
                            <Text style={styles.hrNameText}>{hr.name}</Text>
                            <Text style={styles.hrCodeText}>Code: {hr.referralCode || 'N/A'}</Text>
                          </View>
                        </View>
                        <View style={[styles.sourcedBadge, { backgroundColor: '#dcfce7' }]}>
                          <Text style={[styles.sourcedVal, { color: '#15803d' }]}>{hr.totalClosed}</Text>
                          <Text style={[styles.sourcedSub, { color: '#16a34a' }]}>Placed</Text>
                          {Number(hr.agentClosed || 0) > 0 && (
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#7c3aed', marginTop: 2 }}>
                              🤝 Direct: {hr.directClosed || 0} • Agent: {hr.agentClosed} • Total: {hr.totalClosed}
                            </Text>
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>
            </View>
          )}

          {/* ===================== TAB 2: TEAM HRS ===================== */}
          {activeTab === 'team_hrs' && (
            <View style={styles.tabContent}>
              {selectedHr ? (
                /* DRILLDOWN: Candidates for Selected HR */
                <View>
                  <TouchableOpacity
                    style={styles.backBtn}
                    onPress={() => setSelectedHr(null)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.backBtnText}>← Back to All HRs</Text>
                  </TouchableOpacity>

                  <View style={styles.hrBannerCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.hrBannerName}>{selectedHr.name}</Text>
                      <Text style={styles.hrBannerMeta}>
                        📧 {selectedHr.email} {selectedHr.mobile ? `• 📱 ${selectedHr.mobile}` : ''}
                      </Text>
                      <View style={styles.referralPill}>
                        <Text style={styles.referralPillText}>Referral Code: {selectedHr.referralCode}</Text>
                      </View>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.hrBannerAmount}>
                        ₹{(selectedHr.totalAmount || 0).toLocaleString()}
                      </Text>
                      <Text style={styles.hrBannerSub}>Expected Pool</Text>
                    </View>
                  </View>

                  <Text style={styles.sectionHeading}>
                    Candidates ({selectedHr.applications?.length || 0})
                  </Text>

                  {(selectedHr.applications || []).length === 0 ? (
                    <View style={styles.emptyCard}>
                      <Text style={styles.emptyTitle}>No candidates submitted yet</Text>
                      <Text style={styles.emptySub}>
                        Applications submitted with referral code "{selectedHr.referralCode}" will appear here.
                      </Text>
                    </View>
                  ) : (
                    (selectedHr.applications || []).map((app, idx) => {
                      const badge = getStatusBadge(app.status);
                      const bankColor = getBankBrandColor(app.companyName, app.jobTitle);
                      return (
                        <View key={app.id || idx} style={styles.appCard}>
                          <View style={[styles.bankTopStrip, { backgroundColor: bankColor }]} />
                          <View style={styles.appCardBody}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.appName}>{app.candidateName || 'Applicant'}</Text>
                                <Text style={styles.appMeta}>
                                  {app.candidateEmail} {app.candidateMobile ? `• ${app.candidateMobile}` : ''}
                                </Text>
                              </View>
                              <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                                <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                                  {badge.label}
                                </Text>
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
              ) : (
                /* HRs List */
                <View>
                  <View style={styles.tabHeaderRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sectionHeading}>Team HR Members ({hrs.length})</Text>
                      <Text style={styles.sectionSub}>Executives reporting to you</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.smallAddBtn}
                      onPress={() => setHrModalOpen(true)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.smallAddBtnText}>+ Add HR</Text>
                    </TouchableOpacity>
                  </View>

                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search HR by name, email, code..."
                    placeholderTextColor="#94a3b8"
                    value={hrSearch}
                    onChangeText={setHrSearch}
                  />

                  {filteredHrs.length === 0 ? (
                    <View style={styles.emptyCard}>
                      <Text style={styles.emptyTitle}>No HR executives found</Text>
                      <Text style={styles.emptySub}>Tap "+ Add HR" to create an executive under your team.</Text>
                    </View>
                  ) : (
                    filteredHrs.map((hr, idx) => (
                      <View key={hr.id || idx} style={styles.hrCard}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.hrCardName}>{hr.name}</Text>
                            <Text style={styles.hrCardMeta}>📧 {hr.email}</Text>
                            {hr.mobile ? <Text style={styles.hrCardMeta}>📱 {hr.mobile}</Text> : null}
                          </View>
                          <View style={styles.referralCodeBadge}>
                            <Text style={styles.referralCodeText}>{hr.referralCode || 'HR CODE'}</Text>
                          </View>
                        </View>

                        <View style={styles.cardDivider} />

                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <View>
                            <Text style={{ fontSize: 11, color: '#64748b' }}>Candidates Sourced</Text>
                            <Text style={{ fontSize: 14, fontWeight: '800', color: '#0f172a' }}>
                              {hr.candidatesCount || hr.candidatesApplied || 0}
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={{ fontSize: 11, color: '#64748b' }}>Upcoming Pool</Text>
                            <Text style={{ fontSize: 14, fontWeight: '800', color: '#16a34a' }}>
                              ₹{(hr.totalAmount || 0).toLocaleString()}
                            </Text>
                          </View>
                        </View>

                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                          <TouchableOpacity
                            style={styles.viewCandidatesBtn}
                            onPress={() => setSelectedHr(hr)}
                            activeOpacity={0.8}
                          >
                            <Text style={styles.viewCandidatesBtnText}>View Candidates →</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.deleteHrBtn}
                            onPress={() => handleDeleteHr(hr)}
                            activeOpacity={0.8}
                          >
                            <Text style={styles.deleteHrText}>🗑️</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              )}
            </View>
          )}

          {/* ===================== TAB 3: APPLICATIONS ===================== */}
          {activeTab === 'applications' && (
            <View style={styles.tabContent}>
              <View style={styles.tabHeaderRow}>
                <View>
                  <Text style={styles.sectionHeading}>Candidate Applications</Text>
                  <Text style={styles.sectionSub}>All candidates referred by your team HRs</Text>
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

              {/* Search Input */}
              <TextInput
                style={styles.searchInput}
                placeholder="Search candidate, company, role, HR..."
                placeholderTextColor="#94a3b8"
                value={appSearch}
                onChangeText={setAppSearch}
              />

              {/* Status Pills */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
                {['all', 'applied', 'shortlisted', 'interview', 'selected', 'rejected'].map((st) => (
                  <TouchableOpacity
                    key={st}
                    style={[styles.statusPill, appStatusFilter === st && styles.statusPillActive]}
                    onPress={() => setAppStatusFilter(st)}
                  >
                    <Text style={[styles.statusPillText, appStatusFilter === st && styles.statusPillTextActive]}>
                      {st.charAt(0).toUpperCase() + st.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {filteredApps.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>No applications found</Text>
                  <Text style={styles.emptySub}>No candidate applications match your current filters.</Text>
                </View>
              ) : (
                filteredApps.map((app, idx) => {
                  const badge = getStatusBadge(app.status);
                  const bankColor = getBankBrandColor(app.companyName, app.jobTitle);
                  return (
                    <View key={app.id || idx} style={styles.appCard}>
                      <View style={[styles.bankTopStrip, { backgroundColor: bankColor }]} />
                      <View style={styles.appCardBody}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <View style={{ flex: 1, paddingRight: 8 }}>
                            <Text style={styles.appName}>{app.candidateName || 'Applicant'}</Text>
                            <Text style={styles.appMeta}>
                              {app.candidateEmail} {app.candidateMobile ? `• ${app.candidateMobile}` : ''}
                            </Text>
                          </View>
                          <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                            <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                              {badge.label}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.jobBox}>
                          <Text style={styles.jobTitleText}>{app.jobTitle || 'Job Role'}</Text>
                          <Text style={styles.jobCompanyText}>{app.companyName || 'Corporate Partner'}</Text>
                        </View>

                        <View style={styles.cardDivider} />

                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 11, color: '#0284c7', fontWeight: '700' }}>
                              HR: {app.referringHrName || 'Team HR'} ({app.referredBy || 'Direct'})
                            </Text>
                            {app.appliedAt ? (
                              <Text style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>
                                Applied: {new Date(app.appliedAt).toLocaleDateString()}
                              </Text>
                            ) : null}
                          </View>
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
          )}

          {/* ===================== TAB 4: INTERVIEWS ===================== */}
          {activeTab === 'interviews' && (
            <View style={styles.tabContent}>
              <View style={styles.tabHeaderRow}>
                <View>
                  <Text style={styles.sectionHeading}>Scheduled Interviews ({interviewsList.length})</Text>
                  <Text style={styles.sectionSub}>Candidates invited for client interviews</Text>
                </View>
              </View>

              {interviewsList.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>No scheduled interviews</Text>
                  <Text style={styles.emptySub}>
                    When your team's candidates reach the interview stage, they will appear here with contact details.
                  </Text>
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
                            🗓 {app.interviewDate ? new Date(app.interviewDate).toLocaleString() : 'Date to be confirmed'}
                          </Text>
                          {app.interviewRound ? (
                            <Text style={styles.interviewRoundText}>Round: {app.interviewRound}</Text>
                          ) : null}
                        </View>

                        <View style={styles.cardDivider} />

                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={{ fontSize: 11, color: '#0284c7', fontWeight: '600' }}>
                            HR: {app.referringHrName || 'Team HR'}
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

          {/* ===================== TAB 5: INCENTIVES ===================== */}
          {activeTab === 'incentives' && (
            <View style={styles.tabContent}>
              <View style={styles.incentiveHeroBox}>
                <Text style={styles.incentiveHeroLabel}>Expected Team Incentive Pool</Text>
                <Text style={styles.incentiveHeroValue}>
                  ₹{(kpis.totalAmount || 0).toLocaleString()}
                </Text>
                <Text style={styles.incentiveHeroSub}>
                  Combined upcoming commission from your team's candidate pipeline
                </Text>
              </View>

              <View style={styles.tabHeaderRow}>
                <Text style={styles.sectionHeading}>Team HR Earnings Breakdown</Text>
              </View>

              {hrs.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>No HRs in your team yet</Text>
                </View>
              ) : (
                hrs.map((hr, idx) => (
                  <View key={hr.id || idx} style={styles.incentiveRowCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.hrCardName}>{hr.name}</Text>
                      <Text style={styles.hrCardMeta}>Referral Code: {hr.referralCode || 'N/A'}</Text>
                      <Text style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                        Candidates: <Text style={{ fontWeight: '700', color: '#0f172a' }}>{hr.candidatesCount || hr.candidatesApplied || 0}</Text>
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.incentiveAmountVal}>
                        ₹{(hr.totalAmount || 0).toLocaleString()}
                      </Text>
                      <Text style={styles.incentiveAmountSub}>Projected Pool</Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          )}

          {activeTab === 'daily_report' && (
            <TlDailyReportScreen currentUser={currentUser} />
          )}
        </ScrollView>
      )}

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

      {/* ===================== ADD HR MODAL ===================== */}
      <Modal visible={hrModalOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add Team HR</Text>
            <Text style={styles.modalSub}>
              Add an HR executive under your leadership in {currentUser?.branch || 'your branch'}.
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Full Name *"
              placeholderTextColor="#94a3b8"
              value={hrName}
              onChangeText={setHrName}
            />
            <TextInput
              style={styles.input}
              placeholder="Email Address *"
              placeholderTextColor="#94a3b8"
              keyboardType="email-address"
              autoCapitalize="none"
              value={hrEmail}
              onChangeText={setHrEmail}
            />
            <TextInput
              style={styles.input}
              placeholder="Password *"
              placeholderTextColor="#94a3b8"
              secureTextEntry
              value={hrPassword}
              onChangeText={setHrPassword}
            />
            <TextInput
              style={styles.input}
              placeholder="Mobile Number (Optional)"
              placeholderTextColor="#94a3b8"
              keyboardType="phone-pad"
              value={hrMobile}
              onChangeText={setHrMobile}
            />

            <View style={{ marginBottom: 12 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 6 }}>HR Work Type</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[
                  { key: 'hr', label: '🏢 Office HR' },
                  { key: 'wfh_hr', label: '🏠 Work From HR' },
                ].map((opt) => (
                  <TouchableOpacity
                    key={opt.key}
                    style={[
                      { flex: 1, paddingVertical: 9, borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#f8fafc', alignItems: 'center' },
                      hrRole === opt.key && { backgroundColor: '#2563eb', borderColor: '#2563eb' },
                    ]}
                    onPress={() => setHrRole(opt.key)}
                  >
                    <Text style={[{ fontSize: 12, fontWeight: '700', color: '#334155' }, hrRole === opt.key && { color: '#fff' }]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.cancelBtn]}
                onPress={() => setHrModalOpen(false)}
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
  addHrActionBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addHrActionText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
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
  emptyText: {
    paddingVertical: 20,
    textAlign: 'center',
    color: '#94a3b8',
    fontSize: 12,
  },
  backBtn: {
    marginBottom: 10,
    paddingVertical: 6,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0284c7',
  },
  hrBannerCard: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  hrBannerName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#fff',
  },
  hrBannerMeta: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 4,
  },
  referralPill: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 8,
  },
  referralPillText: {
    color: '#e2e8f0',
    fontSize: 11,
    fontWeight: '700',
  },
  hrBannerAmount: {
    fontSize: 20,
    fontWeight: '900',
    color: '#86efac',
  },
  hrBannerSub: {
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: '600',
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 2,
  },
  sectionSub: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 10,
  },
  tabHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  smallAddBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  smallAddBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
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
  cardDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 10,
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
  hrCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
  },
  hrCardName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  hrCardMeta: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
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
    flex: 1,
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
  deleteHrBtn: {
    width: 38,
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteHrText: {
    fontSize: 14,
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
  incentiveHeroBox: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    marginBottom: 14,
  },
  incentiveHeroLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94a3b8',
    textTransform: 'uppercase',
  },
  incentiveHeroValue: {
    fontSize: 28,
    fontWeight: '900',
    color: '#86efac',
    marginVertical: 4,
  },
  incentiveHeroSub: {
    fontSize: 11,
    color: '#cbd5e1',
    textAlign: 'center',
  },
  incentiveRowCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  incentiveAmountVal: {
    fontSize: 16,
    fontWeight: '800',
    color: '#16a34a',
  },
  incentiveAmountSub: {
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: '600',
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
