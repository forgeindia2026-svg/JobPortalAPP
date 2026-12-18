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
  Share,
  TextInput,
  Modal,
} from 'react-native';
import { theme } from '../../styles/theme';
import hrService from '../../services/hrService';
import applicationService from '../../services/applicationService';
import ChangeJobModal from '../../components/modals/ChangeJobModal';
import apiClient from '../../services/api';
import { computePartnerLeaderboardStats, getValidApplications, isApplicationSelected, isApplicationClosed } from '../../constants/leaderboardHelper';

const CLOSED_STATUSES = ['closed', 'joined', 'joined manipal', 'converted', 'hired', 'enrollment'];

export default function AdminPartnersScreen() {
  const [partners, setPartners] = useState([]);
  const [hrs, setHrs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('card'); // default card view as requested in image 2

  // Drill-down candidate detail view (Image 3, 4, 5)
  const [selectedPartnerForCandidates, setSelectedPartnerForCandidates] = useState(null);
  const [candidateSearch, setCandidateSearch] = useState('');
  const [candidateFilter, setCandidateFilter] = useState('all');

  // Modals
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [partnerToEdit, setPartnerToEdit] = useState(null);
  const [partnerName, setPartnerName] = useState('');
  const [partnerEmail, setPartnerEmail] = useState('');
  const [partnerMobile, setPartnerMobile] = useState('');
  const [partnerPassword, setPartnerPassword] = useState('');
  const [partnerParentHrId, setPartnerParentHrId] = useState('');
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Status update modal for drill-down candidate
  const [statusModalApp, setStatusModalApp] = useState(null);
  const [changeJobApp, setChangeJobApp] = useState(null);
  const [newStatus, setNewStatus] = useState('');
  const [statusUpdating, setStatusUpdating] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [agentsRes, hrRes, appsRes] = await Promise.all([
        apiClient.get('/api/users/agents/all').catch(() => ({ data: [] })),
        hrService.getHrs().catch(() => []),
        applicationService.getApplications().catch(() => []),
      ]);
      setPartners(Array.isArray(agentsRes.data) ? agentsRes.data : []);
      setHrs(Array.isArray(hrRes) ? hrRes : []);
      setApplications(Array.isArray(appsRes) ? appsRes : []);
    } catch (err) {
      console.error('Error loading partners data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleShareReferral = async (p) => {
    const link = `https://jobs.forgeindiaconnect.in?ref=${p.referralCode}`;
    try {
      await Share.share({
        message: `Forge India Connect Job Portal - Partner Referral for ${p.name}: ${link}`,
      });
    } catch (err) {
      console.error('Error sharing link:', err);
    }
  };

  const handleDeletePartner = (p) => {
    Alert.alert(
      'Remove Partner',
      `Are you sure you want to delete partner ${p.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const hrId = p.parentHrId;
              const url = hrId ? `/api/users/hr/${hrId}/agents/${p.id || p._id}` : `/api/users/agents/${p.id || p._id}`;
              await apiClient.delete(url);
              loadData();
            } catch (err) {
              Alert.alert('Error', err.message || 'Failed to delete partner');
            }
          },
        },
      ]
    );
  };

  const handleOpenAddModal = () => {
    setPartnerToEdit(null);
    setPartnerName('');
    setPartnerEmail('');
    setPartnerMobile('');
    setPartnerPassword('');
    setPartnerParentHrId(hrs[0]?.id || hrs[0]?._id || '');
    setFormError('');
    setAddModalVisible(true);
  };

  const handleOpenEditModal = (p) => {
    setPartnerToEdit(p);
    setPartnerName(p.name || '');
    setPartnerEmail(p.email || '');
    setPartnerMobile(p.mobile || '');
    setPartnerPassword('');
    setPartnerParentHrId(p.parentHrId || (hrs[0]?.id || hrs[0]?._id || ''));
    setFormError('');
    setAddModalVisible(true);
  };

  const handleSavePartner = async () => {
    if (!partnerName.trim() || !partnerEmail.trim()) {
      setFormError('Name and Email are required.');
      return;
    }
    if (!partnerToEdit && !partnerPassword.trim()) {
      setFormError('Password is required for new partner account.');
      return;
    }
    setFormSaving(true);
    setFormError('');
    try {
      if (partnerToEdit) {
        await apiClient.put(`/api/users/agents/${partnerToEdit.id || partnerToEdit._id}`, {
          name: partnerName.trim(),
          email: partnerEmail.trim(),
          mobile: partnerMobile.trim(),
          parentHrId: partnerParentHrId,
          password: partnerPassword.trim() || undefined,
        });
      } else {
        const hrId = partnerParentHrId || (hrs[0]?.id || hrs[0]?._id);
        await apiClient.post(`/api/users/hr/${hrId}/agents`, {
          name: partnerName.trim(),
          email: partnerEmail.trim(),
          mobile: partnerMobile.trim(),
          password: partnerPassword.trim() || '123456',
        });
      }
      setAddModalVisible(false);
      loadData();
    } catch (err) {
      setFormError(err.response?.data?.error || err.message || 'Failed to save partner');
    } finally {
      setFormSaving(false);
    }
  };

  const handleUpdateStatus = async () => {
    if (!statusModalApp || !newStatus) return;
    setStatusUpdating(true);
    try {
      await applicationService.updateApplicationStatus(statusModalApp.id || statusModalApp._id, newStatus);
      setStatusModalApp(null);
      loadData();
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to update candidate status');
    } finally {
      setStatusUpdating(false);
    }
  };

  const getParentHr = (p) => {
    if (!p) return null;
    if (p.parentHrId) {
      const found = hrs.find((h) => String(h.id || h._id) === String(p.parentHrId));
      if (found) return found;
    }
    const pCode = String(p.referralCode || '').toLowerCase().trim();
    if (pCode) {
      const byCode = hrs.find((h) =>
        Array.isArray(h.agentCodes) && h.agentCodes.map(c => String(c).toLowerCase()).includes(pCode)
      );
      if (byCode) return byCode;
    }
    return null;
  };

  // Filtered partners
  const filteredPartners = useMemo(() => {
    const clean = partners.filter(
      (p) => p && p.name !== '__FOLLOW_UP_HR_MARKER__' && !String(p.email || '').startsWith('fu_')
    );
    if (!searchQuery.trim()) return clean;
    const q = searchQuery.toLowerCase();
    return clean.filter((p) => {
      return (
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.email && p.email.toLowerCase().includes(q)) ||
        (p.referralCode && p.referralCode.toLowerCase().includes(q))
      );
    });
  }, [partners, searchQuery]);

  const validApplications = useMemo(() => getValidApplications(applications), [applications]);

  const getPartnerMetrics = (referralCode) => {
    if (!referralCode) return { count: 0, closed: 0, apps: [] };
    const pApps = validApplications.filter((app) => String(app.referredBy || '').toLowerCase() === String(referralCode).toLowerCase());
    const closed = pApps.filter((app) => isApplicationClosed(app)).length;
    return { count: pApps.length, closed, apps: pApps };
  };

  // Drill-down calculations for selected partner (Matches Image 3, 4, 5)
  const partnerCandidates = useMemo(() => {
    if (!selectedPartnerForCandidates) return [];
    const code = String(selectedPartnerForCandidates.referralCode || '').toLowerCase();
    return validApplications.filter((app) => String(app.referredBy || '').toLowerCase() === code);
  }, [selectedPartnerForCandidates, validApplications]);

  // Dedicated Partner Leaderboards (Top Sourced & Top Closers)
  const partnerLeaderboardStats = useMemo(() => {
    return computePartnerLeaderboardStats(partners, applications);
  }, [partners, applications]);

  const topPartnerSourcers = useMemo(() => {
    return [...partnerLeaderboardStats].sort((a, b) => b.totalSourced - a.totalSourced);
  }, [partnerLeaderboardStats]);

  const topPartnerSelected = useMemo(() => {
    return [...partnerLeaderboardStats].sort((a, b) => b.totalSelected - a.totalSelected);
  }, [partnerLeaderboardStats]);

  const topPartnerClosers = useMemo(() => {
    return [...partnerLeaderboardStats].sort((a, b) => b.totalClosed - a.totalClosed);
  }, [partnerLeaderboardStats]);

  const partnerStats = useMemo(() => {
    const total = partnerCandidates.length;
    const isDoc = (a) => String(a.status || '').toLowerCase().includes('document');
    const isSel = (a) => isApplicationSelected(a);
    const isClo = (a) => isApplicationClosed(a);
    const isRej = (a) => {
      const s = String(a.status || '').toLowerCase();
      return s.includes('reject') || s.includes('not interested');
    };

    const documentSubmitted = partnerCandidates.filter((a) => isDoc(a) && !isSel(a) && !isClo(a) && !isRej(a)).length;
    const selected = partnerCandidates.filter((a) => isSel(a)).length;
    const closed = partnerCandidates.filter((a) => isClo(a)).length;
    const rejected = partnerCandidates.filter((a) => isRej(a)).length;
    const processing = partnerCandidates.filter((a) => !isDoc(a) && !isSel(a) && !isClo(a) && !isRej(a)).length;
    const incentives = Number(selectedPartnerForCandidates?.incentives) || 0;
    const upcomingAmount = partnerCandidates.reduce((sum, a) => {
      if (isSel(a) || isClo(a)) return sum;
      return sum + (Number(a.incentiveAmount) || 500);
    }, 0);

    return { total, documentSubmitted, selected, closed, rejected, processing, incentives, upcomingAmount };
  }, [partnerCandidates, selectedPartnerForCandidates]);

  const filteredPartnerCandidates = useMemo(() => {
    return partnerCandidates.filter((app) => {
      if (candidateFilter !== 'all') {
        const s = String(app.status || '').toLowerCase();
        if (candidateFilter === 'document' && !s.includes('document')) return false;
        if (candidateFilter === 'processing' && (s.includes('document') || s.includes('select') || s.includes('reject') || CLOSED_STATUSES.includes(s))) return false;
        if (candidateFilter === 'selected' && (!s.includes('select') || CLOSED_STATUSES.includes(s))) return false;
        if (candidateFilter === 'closed' && !CLOSED_STATUSES.includes(s)) return false;
        if (candidateFilter === 'rejected' && !s.includes('reject')) return false;
      }
      if (candidateSearch.trim()) {
        const q = candidateSearch.toLowerCase();
        const mName = String(app.candidateName || '').toLowerCase().includes(q);
        const mEmail = String(app.candidateEmail || '').toLowerCase().includes(q);
        const mMobile = String(app.candidateMobile || '').toLowerCase().includes(q);
        const mAppNo = String(app.applicationNumber || '').toLowerCase().includes(q);
        const mJob = String(app.jobTitle || '').toLowerCase().includes(q);
        if (!mName && !mEmail && !mMobile && !mAppNo && !mJob) return false;
      }
      return true;
    });
  }, [partnerCandidates, candidateFilter, candidateSearch]);

  return (
    <View style={styles.container}>
      {/* ======================================================== */}
      {/* DRILL-DOWN CANDIDATE DETAIL VIEW (Images 3, 4, 5)        */}
      {/* ======================================================== */}
      {selectedPartnerForCandidates ? (
        <ScrollView
          style={styles.container}
          contentContainerStyle={{ padding: 14 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {/* Back Button */}
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => setSelectedPartnerForCandidates(null)}
            activeOpacity={0.8}
          >
            <Text style={styles.backBtnText}>← Back to Partners List</Text>
          </TouchableOpacity>

          {/* Partner Profile Banner (Image 3) */}
          <View style={styles.detailBanner}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={styles.detailAvatar}>
                <Text style={styles.detailAvatarText}>
                  {(selectedPartnerForCandidates.name || 'P').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Text style={styles.detailName}>{selectedPartnerForCandidates.name}</Text>
                  <View style={styles.detailRefBadge}>
                    <Text style={styles.detailRefText}>Referral: {selectedPartnerForCandidates.referralCode}</Text>
                  </View>
                </View>
                <Text style={styles.detailContactText}>{selectedPartnerForCandidates.email}</Text>
                {selectedPartnerForCandidates.mobile ? (
                  <Text style={styles.detailContactText}>📱 {selectedPartnerForCandidates.mobile}</Text>
                ) : null}
                <Text style={styles.detailClicksText}>🔗 {selectedPartnerForCandidates.linkClicks || 0} link clicks</Text>
              </View>
            </View>
            <View style={styles.detailEarnedBox}>
              <Text style={styles.detailEarnedLabel}>EARNED INCENTIVES</Text>
              <Text style={styles.detailEarnedVal}>₹{(selectedPartnerForCandidates.incentives || 0).toLocaleString()}</Text>
            </View>
          </View>

          {/* 8 KPI CARDS GRID (Images 3 & 4) */}
          <View style={styles.kpiGrid}>
            <View style={[styles.kpiCard, { borderColor: '#99f6e4' }]}>
              <Text style={[styles.kpiLabel, { color: '#0d9488' }]}>UPCOMING INCENTIVE</Text>
              <Text style={[styles.kpiVal, { color: '#0f766e' }]}>₹{partnerStats.upcomingAmount.toLocaleString()}</Text>
            </View>

            <TouchableOpacity
              style={[styles.kpiCard, candidateFilter === 'all' && styles.kpiCardActive]}
              onPress={() => setCandidateFilter('all')}
              activeOpacity={0.7}
            >
              <Text style={styles.kpiLabel}>TOTAL CANDIDATES</Text>
              <Text style={styles.kpiVal}>{partnerStats.total}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.kpiCard, candidateFilter === 'document' && styles.kpiCardActive]}
              onPress={() => setCandidateFilter('document')}
              activeOpacity={0.7}
            >
              <Text style={[styles.kpiLabel, { color: '#0891b2' }]}>DOCUMENT SUBMITTED</Text>
              <Text style={[styles.kpiVal, { color: '#0e7490' }]}>{partnerStats.documentSubmitted}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.kpiCard, candidateFilter === 'processing' && styles.kpiCardActive]}
              onPress={() => setCandidateFilter('processing')}
              activeOpacity={0.7}
            >
              <Text style={[styles.kpiLabel, { color: '#ea580c' }]}>IN PROGRESS / REVIEW</Text>
              <Text style={[styles.kpiVal, { color: '#c2410c' }]}>{partnerStats.processing}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.kpiCard, candidateFilter === 'selected' && styles.kpiCardActive]}
              onPress={() => setCandidateFilter('selected')}
              activeOpacity={0.7}
            >
              <Text style={[styles.kpiLabel, { color: '#059669' }]}>SELECTED</Text>
              <Text style={[styles.kpiVal, { color: '#047857' }]}>{partnerStats.selected}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.kpiCard, candidateFilter === 'closed' && styles.kpiCardActive]}
              onPress={() => setCandidateFilter('closed')}
              activeOpacity={0.7}
            >
              <Text style={[styles.kpiLabel, { color: '#4f46e5' }]}>CLOSED</Text>
              <Text style={[styles.kpiVal, { color: '#4338ca' }]}>{partnerStats.closed}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.kpiCard, candidateFilter === 'rejected' && styles.kpiCardActive]}
              onPress={() => setCandidateFilter('rejected')}
              activeOpacity={0.7}
            >
              <Text style={[styles.kpiLabel, { color: '#dc2626' }]}>REJECTED</Text>
              <Text style={[styles.kpiVal, { color: '#b91c1c' }]}>{partnerStats.rejected}</Text>
            </TouchableOpacity>

            <View style={[styles.kpiCard, { borderColor: '#bbf7d0' }]}>
              <Text style={[styles.kpiLabel, { color: '#16a34a' }]}>TOTAL INCENTIVES</Text>
              <Text style={[styles.kpiVal, { color: '#15803d' }]}>₹{partnerStats.incentives.toLocaleString()}</Text>
            </View>
          </View>

          {/* Search Bar for Candidates */}
          <View style={styles.searchBox}>
            <Text style={styles.searchIcon}>🔍</Text>
            <TextInput
              style={styles.searchInput}
              placeholder="Search candidate name, mobile, email, app ID..."
              placeholderTextColor="#94a3b8"
              value={candidateSearch}
              onChangeText={setCandidateSearch}
              autoCapitalize="none"
              returnKeyType="search"
              blurOnSubmit={false}
            />
            {candidateSearch.length > 0 && (
              <TouchableOpacity onPress={() => setCandidateSearch('')} style={styles.clearBtn}>
                <Text style={styles.clearBtnText}>✕</Text>
              </TouchableOpacity>
            )}
          </View>

          <Text style={styles.showingText}>
            Showing {filteredPartnerCandidates.length} of {partnerStats.total} candidates
          </Text>

          {/* Candidate Cards (Image 5) */}
          {filteredPartnerCandidates.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>👥</Text>
              <Text style={styles.emptyTitle}>No candidates found</Text>
              <Text style={styles.emptySub}>
                {partnerCandidates.length === 0
                  ? `No candidates applied under ${selectedPartnerForCandidates.name} yet.`
                  : 'No candidates match your current filter.'}
              </Text>
            </View>
          ) : (
            filteredPartnerCandidates.map((app, idx) => {
              const bgGradient =
                idx % 3 === 0
                  ? ['#1e3a8a', '#172554']
                  : idx % 3 === 1
                    ? ['#701a75', '#4a044e']
                    : ['#134e4a', '#042f2e'];
              return (
                <View
                  key={String(app.id || app._id || idx)}
                  style={[styles.candidateBankCard, { backgroundColor: bgGradient[0] }]}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.candName}>{app.candidateName || 'Candidate'}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                        <Text style={styles.candJobTitle}>{app.jobTitle || 'Job'}</Text>
                        {app.companyName ? (
                          <View style={styles.bankPill}>
                            <Text style={styles.bankPillText}>🏦 {app.companyName}</Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusPillText}>{app.status || 'Applied'}</Text>
                    </View>
                  </View>

                  <View style={styles.candSubMeta}>
                    <Text style={styles.candAppNo}>#{app.applicationNumber || 'N/A'}</Text>
                    <Text style={styles.candDate}>
                      {app.appliedAt ? new Date(app.appliedAt).toLocaleDateString('en-GB') : '-'}
                    </Text>
                  </View>

                  {/* Contact Badges */}
                  <View style={styles.candBadgeWrap}>
                    {app.candidateMobile ? (
                      <View style={styles.metaBadge}>
                        <Text style={styles.metaBadgeText}>📱 {app.candidateMobile}</Text>
                      </View>
                    ) : null}
                    {app.candidateEmail ? (
                      <View style={styles.metaBadge}>
                        <Text style={styles.metaBadgeText}>✉️ {app.candidateEmail}</Text>
                      </View>
                    ) : null}
                    <View style={styles.metaBadge}>
                      <Text style={styles.metaBadgeText}>💼 {app.candidateExperience || 'Fresher'}</Text>
                    </View>
                    {app.candidateLocation ? (
                      <View style={styles.metaBadge}>
                        <Text style={styles.metaBadgeText}>📍 {app.candidateLocation}</Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Fee & Action Row */}
                  <View style={styles.candBottomRow}>
                    <Text style={styles.partnerRefTag}>
                      Partner: <Text style={{ fontWeight: '800' }}>{selectedPartnerForCandidates.name}</Text>
                    </Text>
                    <Text style={styles.candFeeText}>
                      Fee: ₹{app.paymentAmount || 49} (Inc: ₹{app.incentiveAmount || 500})
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                    <TouchableOpacity
                      style={styles.updateStatusBtn}
                      onPress={() => {
                        setStatusModalApp(app);
                        setNewStatus(app.status || 'Applied');
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.updateStatusBtnText}>Update Status</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.updateStatusBtn, { backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe' }]}
                      onPress={() => setChangeJobApp(app)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.updateStatusBtnText, { color: '#1d4ed8' }]}>💼 Change Job</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
          <View style={{ height: 40 }} />
        </ScrollView>
      ) : (
        /* ======================================================== */
        /* MAIN PARTNERS LIST VIEW (Image 1 Table & Image 2 Cards)   */
        /* ======================================================== */
        <ScrollView
          style={styles.container}
          contentContainerStyle={{ padding: 14 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {/* Top Header */}
          <View style={styles.topHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle}>Partners Management</Text>
              <Text style={styles.headerSubtitle}>
                Manage partners/agents, referral tracking, and incentives.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.addBtn}
              onPress={handleOpenAddModal}
              activeOpacity={0.8}
            >
              <Text style={styles.addBtnText}>+ Add Partner</Text>
            </TouchableOpacity>
          </View>

          {/* Search & Toggle Controls */}
          <View style={styles.controlsBar}>
            <View style={styles.searchBox}>
              <Text style={styles.searchIcon}>🔍</Text>
              <TextInput
                style={styles.searchInput}
                placeholder="Search partner by name, email, code..."
                placeholderTextColor="#94a3b8"
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoCapitalize="none"
                returnKeyType="search"
                blurOnSubmit={false}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearBtn}>
                  <Text style={styles.clearBtnText}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.switchRow}>
              <View style={styles.countPill}>
                <Text style={styles.countText}>
                  {filteredPartners.length} {filteredPartners.length === 1 ? 'Partner' : 'Partners'}
                </Text>
              </View>

              <View style={styles.viewToggleGroup}>
                <TouchableOpacity
                  style={[styles.toggleBtn, viewMode === 'card' && styles.toggleBtnActive]}
                  onPress={() => setViewMode('card')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.toggleBtnText, viewMode === 'card' && styles.toggleBtnTextActive]}>
                    🪪 Cards
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.toggleBtn, viewMode === 'table' && styles.toggleBtnActive]}
                  onPress={() => setViewMode('table')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.toggleBtnText, viewMode === 'table' && styles.toggleBtnTextActive]}>
                    📊 Table
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* ======================================================== */}
          {/* DEDICATED PARTNER LEADERBOARDS: Top Sourced & Top Closed */}
          {/* ======================================================== */}
          <View style={styles.partnerLeaderboardsContainer}>
            {/* 1. Top Applications Received (Partners) */}
            <View style={styles.partnerBoardCard}>
              <View style={styles.partnerBoardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.partnerBoardTitle}>🚀 Top Applications Received (Partners)</Text>
                  <Text style={styles.partnerBoardSub}>Ranked by candidates sourced via partner code</Text>
                </View>
                <View style={styles.partnerBoardPill}>
                  <Text style={styles.partnerBoardPillText}>{topPartnerSourcers.length} Partners</Text>
                </View>
              </View>

              {topPartnerSourcers.length === 0 ? (
                <Text style={styles.boardEmptyText}>No partner applications yet.</Text>
              ) : (
                topPartnerSourcers.slice(0, 5).map((partner, idx) => {
                  const initial = (partner.name || 'P').substring(0, 2).toUpperCase();
                  const avatarBg = idx === 0 ? '#fef08a' : idx === 1 ? '#e2e8f0' : idx === 2 ? '#fed7aa' : '#f1f5f9';
                  const avatarColor = idx === 0 ? '#a16207' : idx === 1 ? '#475569' : idx === 2 ? '#9a3412' : '#059669';
                  const borderCol = idx === 0 ? '#eab308' : idx === 1 ? '#94a3b8' : idx === 2 ? '#f97316' : '#cbd5e1';

                  return (
                    <TouchableOpacity
                      key={partner.id || idx}
                      style={styles.partnerBoardRow}
                      onPress={() => handleOpenCandidates(partner)}
                      activeOpacity={0.7}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                        <View style={{ position: 'relative', marginRight: 12 }}>
                          <View style={[styles.partnerAvatarCircle, { backgroundColor: avatarBg, borderColor: borderCol }]}>
                            <Text style={[styles.partnerAvatarText, { color: avatarColor }]}>{initial}</Text>
                          </View>
                          {idx < 3 && (
                            <View style={[styles.partnerRankBadge, { backgroundColor: borderCol }]}>
                              <Text style={styles.partnerRankBadgeText}>{idx + 1}</Text>
                            </View>
                          )}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.partnerRowName}>{partner.name}</Text>
                          <Text style={styles.partnerRowCode}>{partner.referralCode || 'N/A'}</Text>
                        </View>
                      </View>
                      <View style={styles.partnerScoreBox}>
                        <Text style={styles.partnerScoreNum}>{partner.totalSourced}</Text>
                        <Text style={styles.partnerScoreLbl}>Applied</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>

            {/* 2. Top Selected (Partners) */}
            <View style={styles.partnerBoardCard}>
              <View style={styles.partnerBoardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.partnerBoardTitle}>🏆 Top Selected (Partners)</Text>
                  <Text style={styles.partnerBoardSub}>Ranked by Selected candidates only</Text>
                </View>
                <View style={[styles.partnerBoardPill, { backgroundColor: '#eff6ff' }]}>
                  <Text style={[styles.partnerBoardPillText, { color: '#1d4ed8' }]}>{topPartnerSelected.length} Partners</Text>
                </View>
              </View>

              {topPartnerSelected.length === 0 ? (
                <Text style={styles.boardEmptyText}>No selected partner candidates yet.</Text>
              ) : (
                topPartnerSelected.slice(0, 5).map((partner, idx) => {
                  const initial = (partner.name || 'P').substring(0, 2).toUpperCase();
                  return (
                    <TouchableOpacity
                      key={`psel-${partner.id || idx}`}
                      style={styles.partnerBoardRow}
                      onPress={() => handleOpenCandidates(partner)}
                      activeOpacity={0.7}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                        <View style={[styles.partnerAvatarCircle, { backgroundColor: '#dbeafe', borderColor: '#93c5fd', marginRight: 12 }]}>
                          <Text style={[styles.partnerAvatarText, { color: '#1d4ed8' }]}>{initial}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.partnerRowName}>{partner.name}</Text>
                          <Text style={styles.partnerRowCode}>{partner.referralCode || 'N/A'}</Text>
                        </View>
                      </View>
                      <View style={[styles.partnerScoreBox, { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }]}>
                        <Text style={[styles.partnerScoreNum, { color: '#1d4ed8' }]}>{partner.totalSelected || 0}</Text>
                        <Text style={[styles.partnerScoreLbl, { color: '#2563eb' }]}>Selected</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>

            {/* 3. Top Closers (Partners) */}
            <View style={styles.partnerBoardCard}>
              <View style={styles.partnerBoardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.partnerBoardTitle}>🤝 Top Closers (Partners)</Text>
                  <Text style={styles.partnerBoardSub}>Ranked by Joined / Closed candidates</Text>
                </View>
                <View style={[styles.partnerBoardPill, { backgroundColor: '#dcfce7' }]}>
                  <Text style={[styles.partnerBoardPillText, { color: '#15803d' }]}>{topPartnerClosers.length} Closers</Text>
                </View>
              </View>

              {topPartnerClosers.length === 0 ? (
                <Text style={styles.boardEmptyText}>No closed partner candidates yet.</Text>
              ) : (
                topPartnerClosers.slice(0, 5).map((partner, idx) => {
                  const initial = (partner.name || 'P').substring(0, 2).toUpperCase();
                  const avatarBg = idx === 0 ? '#fef08a' : idx === 1 ? '#e2e8f0' : idx === 2 ? '#fed7aa' : '#f1f5f9';
                  const avatarColor = idx === 0 ? '#a16207' : idx === 1 ? '#475569' : idx === 2 ? '#9a3412' : '#059669';
                  const borderCol = idx === 0 ? '#eab308' : idx === 1 ? '#94a3b8' : idx === 2 ? '#f97316' : '#cbd5e1';

                  return (
                    <TouchableOpacity
                      key={partner.id || idx}
                      style={styles.partnerBoardRow}
                      onPress={() => handleOpenCandidates(partner)}
                      activeOpacity={0.7}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                        <View style={{ position: 'relative', marginRight: 12 }}>
                          <View style={[styles.partnerAvatarCircle, { backgroundColor: avatarBg, borderColor: borderCol }]}>
                            <Text style={[styles.partnerAvatarText, { color: avatarColor }]}>{initial}</Text>
                          </View>
                          {idx < 3 && (
                            <View style={[styles.partnerRankBadge, { backgroundColor: borderCol }]}>
                              <Text style={styles.partnerRankBadgeText}>{idx + 1}</Text>
                            </View>
                          )}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.partnerRowName}>{partner.name}</Text>
                          <Text style={styles.partnerRowCode}>{partner.referralCode || 'N/A'}</Text>
                        </View>
                      </View>
                      <View style={[styles.partnerScoreBox, { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0' }]}>
                        <Text style={[styles.partnerScoreNum, { color: '#047857' }]}>{partner.totalClosed}</Text>
                        <Text style={[styles.partnerScoreLbl, { color: '#059669' }]}>Closed</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          </View>

          {loading && !refreshing ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color="#059669" />
              <Text style={styles.loadingText}>Loading partners...</Text>
            </View>
          ) : filteredPartners.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>👥</Text>
              <Text style={styles.emptyTitle}>No partners found</Text>
              <Text style={styles.emptySub}>
                {searchQuery
                  ? 'No partners match your search query.'
                  : 'Tap "+ Add Partner" to create a partner/agent account.'}
              </Text>
            </View>
          ) : viewMode === 'card' ? (
            /* ======================================================== */
            /* MOBILE CARDS VIEW (MATCHES IMAGE 2 EXACTLY)              */
            /* ======================================================== */
            filteredPartners.map((p, idx) => {
              const metrics = getPartnerMetrics(p.referralCode);
              const parentHr = getParentHr(p);
              return (
                <View key={String(p.id || p._id || idx)} style={styles.partnerCard}>
                  {/* Top: Avatar, Name, Managing HR, Email, Active Badge */}
                  <View style={styles.cardTopRow}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>{(p.name || 'P').charAt(0).toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={styles.cardPartnerName}>{p.name}</Text>
                      {parentHr ? (
                        <View style={styles.parentHrBadge}>
                          <Text style={styles.parentHrBadgeText}>
                            👤 Managing HR: {parentHr.name} ({parentHr.referralCode || 'HR'})
                          </Text>
                        </View>
                      ) : null}
                      <Text style={styles.cardPartnerEmail}>{p.email}</Text>
                      {p.mobile ? <Text style={styles.cardPartnerMobile}>📱 {p.mobile}</Text> : null}
                    </View>
                    <View style={styles.activeBadge}>
                      <Text style={styles.activeBadgeText}>Active</Text>
                    </View>
                  </View>

                  {/* 4 Pills Grid (Image 2) */}
                  <View style={styles.pillGrid}>
                    <View style={styles.referralPill}>
                      <Text style={styles.pillLabelAmber}>Referral:</Text>
                      <Text style={styles.pillValAmber}>{p.referralCode}</Text>
                    </View>

                    <View style={styles.clicksPill}>
                      <Text style={styles.pillLabelBlue}>Clicks:</Text>
                      <Text style={styles.pillValBlue}>{p.linkClicks || 0}</Text>
                    </View>

                    {/* Clicking Candidates opens Drill-Down (Image 3,4,5) */}
                    <TouchableOpacity
                      style={styles.candidatesPill}
                      onPress={() => {
                        setSelectedPartnerForCandidates(p);
                        setCandidateFilter('all');
                        setCandidateSearch('');
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.pillLabelGreen}>Candidates:</Text>
                      <Text style={styles.pillValGreen}>
                        {metrics.count} <Text style={{ fontSize: 11, fontWeight: '500' }}>({metrics.closed} closed)</Text> ›
                      </Text>
                    </TouchableOpacity>

                    <View style={styles.earnedPill}>
                      <Text style={styles.pillLabelEmerald}>Earned:</Text>
                      <Text style={styles.pillValEmerald}>₹{(p.incentives || 0).toLocaleString()}</Text>
                    </View>
                  </View>

                  {/* Action Buttons (Image 2) */}
                  <View style={styles.cardActionsRow}>
                    <TouchableOpacity
                      style={styles.editBtn}
                      onPress={() => handleOpenEditModal(p)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.editBtnText}>✏️ Edit Partner</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.incentivesBtn}
                      onPress={() => {
                        setSelectedPartnerForCandidates(p);
                        setCandidateFilter('all');
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.incentivesBtnText}>🎁 Incentives</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDeletePartner(p)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.deleteBtnText}>🗑️</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          ) : (
            /* ======================================================== */
            /* TABLE VIEW (MATCHES IMAGE 1 TABLE EXACTLY)               */
            /* ======================================================== */
            <View style={styles.tableCard}>
              <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                <View>
                  <View style={styles.tableHeaderRow}>
                    <Text style={[styles.headerCell, { width: 140 }]}>Name</Text>
                    <Text style={[styles.headerCell, { width: 140 }]}>Managing HR</Text>
                    <Text style={[styles.headerCell, { width: 180 }]}>Email / Mobile</Text>
                    <Text style={[styles.headerCell, { width: 130 }]}>Referral Code</Text>
                    <Text style={[styles.headerCell, { width: 100 }]}>Link Clicks</Text>
                    <Text style={[styles.headerCell, { width: 150 }]}>Candidates Applied</Text>
                    <Text style={[styles.headerCell, { width: 130 }]}>Incentives Earned</Text>
                    <Text style={[styles.headerCell, { width: 90 }]}>Status</Text>
                    <Text style={[styles.headerCell, { width: 180 }]}>Actions</Text>
                  </View>

                  {filteredPartners.map((p, idx) => {
                    const metrics = getPartnerMetrics(p.referralCode);
                    const parentHr = getParentHr(p);
                    const isEven = idx % 2 === 0;
                    return (
                      <View
                        key={String(p.id || p._id || idx)}
                        style={[styles.tableRow, isEven ? styles.rowEven : styles.rowOdd]}
                      >
                        <View style={[styles.tableCell, { width: 140 }]}>
                          <Text style={styles.tableNameText}>{p.name}</Text>
                        </View>

                        <View style={[styles.tableCell, { width: 140 }]}>
                          {parentHr ? (
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#1d4ed8' }}>
                              {parentHr.name}
                            </Text>
                          ) : (
                            <Text style={{ fontSize: 12, color: '#94a3b8' }}>—</Text>
                          )}
                        </View>

                        <View style={[styles.tableCell, { width: 180 }]}>
                          <Text style={styles.tableEmailText}>{p.email}</Text>
                          {p.mobile ? <Text style={styles.tableMobileText}>📱 {p.mobile}</Text> : null}
                        </View>

                        <View style={[styles.tableCell, { width: 130 }]}>
                          <View style={styles.refCodeBadge}>
                            <Text style={styles.refCodeBadgeText}>{p.referralCode}</Text>
                          </View>
                        </View>

                        <View style={[styles.tableCell, { width: 100 }]}>
                          <Text style={styles.linkClicksText}>{p.linkClicks || 0}</Text>
                        </View>

                        <TouchableOpacity
                          style={[styles.tableCell, { width: 150 }]}
                          onPress={() => {
                            setSelectedPartnerForCandidates(p);
                            setCandidateFilter('all');
                            setCandidateSearch('');
                          }}
                        >
                          <View style={styles.candApplyPill}>
                            <Text style={styles.candApplyCount}>{metrics.count} Candidates</Text>
                            <Text style={styles.candApplyClosed}>{metrics.closed} closed →</Text>
                          </View>
                        </TouchableOpacity>

                        <View style={[styles.tableCell, { width: 130 }]}>
                          <Text style={styles.incentivesText}>₹{(p.incentives || 0).toLocaleString()}</Text>
                        </View>

                        <View style={[styles.tableCell, { width: 90 }]}>
                          <View style={styles.activeBadge}>
                            <Text style={styles.activeBadgeText}>Active</Text>
                          </View>
                        </View>

                        <View style={[styles.tableCell, { width: 180, flexDirection: 'row', gap: 6 }]}>
                          <TouchableOpacity
                            style={styles.actionBtnSmall}
                            onPress={() => handleOpenEditModal(p)}
                          >
                            <Text>✏️</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.actionBtnSmall}
                            onPress={() => handleShareReferral(p)}
                          >
                            <Text>🔗</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.actionBtnSmall, { backgroundColor: '#fee2e2' }]}
                            onPress={() => handleDeletePartner(p)}
                          >
                            <Text>🗑️</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      )}

      {/* Add / Edit Partner Modal */}
      <Modal visible={addModalVisible} transparent animationType="fade" onRequestClose={() => setAddModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeaderEmerald}>
              <Text style={styles.modalHeaderTitle}>
                {partnerToEdit ? 'Edit Partner Details' : 'Add New Partner'}
              </Text>
              <TouchableOpacity onPress={() => setAddModalVisible(false)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={{ padding: 16 }}>
              {formError ? <Text style={styles.errorText}>⚠️ {formError}</Text> : null}

              <Text style={styles.inputLabel}>Managing HR *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {hrs.map((h) => {
                    const isSelected = String(partnerParentHrId) === String(h.id || h._id);
                    return (
                      <TouchableOpacity
                        key={String(h.id || h._id)}
                        onPress={() => setPartnerParentHrId(h.id || h._id)}
                        style={[
                          styles.hrSelectPill,
                          isSelected && styles.hrSelectPillActive,
                        ]}
                      >
                        <Text style={[styles.hrSelectPillText, isSelected && styles.hrSelectPillTextActive]}>
                          {h.name} ({h.referralCode || 'HR'})
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>

              <Text style={styles.inputLabel}>Full Name *</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. Ramesh K"
                value={partnerName}
                onChangeText={setPartnerName}
              />

              <Text style={styles.inputLabel}>Email Address *</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. ramesh@partner.com"
                keyboardType="email-address"
                autoCapitalize="none"
                value={partnerEmail}
                onChangeText={setPartnerEmail}
              />

              <Text style={styles.inputLabel}>Mobile Number</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. 9876543210"
                keyboardType="phone-pad"
                value={partnerMobile}
                onChangeText={setPartnerMobile}
              />

              <Text style={styles.inputLabel}>
                {partnerToEdit ? 'New Password (optional)' : 'Login Password *'}
              </Text>
              <TextInput
                style={styles.modalInput}
                placeholder={partnerToEdit ? 'Leave blank to keep current' : 'Set password'}
                secureTextEntry
                value={partnerPassword}
                onChangeText={setPartnerPassword}
              />

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 16, marginBottom: 20 }}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setAddModalVisible(false)}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.saveBtnEmerald}
                  disabled={formSaving}
                  onPress={handleSavePartner}
                >
                  <Text style={styles.saveBtnText}>
                    {formSaving ? 'Saving...' : partnerToEdit ? 'Save Changes' : 'Create Partner'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Candidate Status Update Modal */}
      <Modal visible={!!statusModalApp} transparent animationType="fade" onRequestClose={() => setStatusModalApp(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeaderBlue}>
              <Text style={styles.modalHeaderTitle}>Update Application Status</Text>
              <TouchableOpacity onPress={() => setStatusModalApp(null)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>
            <View style={{ padding: 16 }}>
              <Text style={{ fontWeight: '700', fontSize: 16, marginBottom: 10 }}>
                {statusModalApp?.candidateName} (#{statusModalApp?.applicationNumber})
              </Text>

              {['Applied', 'Processing', 'Document Submitted', 'Interview Scheduled', 'Selected', 'Closed', 'Rejected'].map((st) => (
                <TouchableOpacity
                  key={st}
                  style={[styles.statusOption, newStatus === st && styles.statusOptionActive]}
                  onPress={() => setNewStatus(st)}
                >
                  <Text style={[styles.statusOptionText, newStatus === st && styles.statusOptionTextActive]}>
                    {st}
                  </Text>
                </TouchableOpacity>
              ))}

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setStatusModalApp(null)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveBtnBlue}
                  disabled={statusUpdating}
                  onPress={handleUpdateStatus}
                >
                  <Text style={styles.saveBtnText}>{statusUpdating ? 'Updating...' : 'Save Status'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Change Applied Job Modal */}
      {changeJobApp && (
        <ChangeJobModal
          visible={Boolean(changeJobApp)}
          application={changeJobApp}
          onClose={() => setChangeJobApp(null)}
          onSuccess={() => {
            setChangeJobApp(null);
            loadData();
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  topHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#0f172a' },
  headerSubtitle: { fontSize: 12, color: '#64748b', marginTop: 2 },
  addBtn: { backgroundColor: '#059669', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8 },
  addBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 13 },
  controlsBar: { marginBottom: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  searchIcon: { fontSize: 14, marginRight: 8, color: '#94a3b8' },
  searchInput: { flex: 1, height: 40, fontSize: 13, color: '#0f172a' },
  clearBtn: { padding: 4 },
  clearBtnText: { color: '#94a3b8', fontSize: 13 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  countPill: { backgroundColor: '#e2e8f0', paddingVertical: 4, paddingHorizontal: 10, borderRadius: 12 },
  countText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  viewToggleGroup: { flexDirection: 'row', backgroundColor: '#e2e8f0', borderRadius: 8, padding: 2 },
  toggleBtn: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 6 },
  toggleBtnActive: { backgroundColor: '#ffffff', elevation: 1 },
  toggleBtnText: { fontSize: 12, fontWeight: '600', color: '#64748b' },
  toggleBtnTextActive: { color: '#0f172a', fontWeight: '800' },
  centerContainer: { padding: 40, alignItems: 'center' },
  loadingText: { marginTop: 10, color: '#64748b', fontSize: 13 },
  emptyContainer: { padding: 40, alignItems: 'center' },
  emptyIcon: { fontSize: 40, marginBottom: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#334155' },
  emptySub: { fontSize: 12, color: '#64748b', textAlign: 'center', marginTop: 4 },

  // Card View (Image 2)
  partnerCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardTopRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#ecfdf5',
    borderWidth: 1.5,
    borderColor: '#a7f3d0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 18, fontWeight: '800', color: '#059669' },
  cardPartnerName: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  parentHrBadge: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    alignSelf: 'flex-start',
    marginTop: 2,
    marginBottom: 4,
  },
  parentHrBadgeText: {
    color: '#1d4ed8',
    fontSize: 10,
    fontWeight: '700',
  },
  cardPartnerEmail: { fontSize: 12, color: '#64748b', marginTop: 1 },
  cardPartnerMobile: { fontSize: 11, color: '#047857', fontWeight: '600', marginTop: 1 },
  activeBadge: { backgroundColor: '#ecfdf5', paddingVertical: 3, paddingHorizontal: 8, borderRadius: 12, borderWidth: 1, borderColor: '#a7f3d0' },
  activeBadgeText: { fontSize: 11, fontWeight: '700', color: '#059669' },
  hrSelectPill: {
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  hrSelectPillActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#2563eb',
  },
  hrSelectPillText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },
  hrSelectPillTextActive: {
    color: '#1d4ed8',
    fontWeight: '800',
  },
  pillGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  referralPill: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#fef3c7',
    borderRadius: 8,
    padding: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pillLabelAmber: { fontSize: 11, fontWeight: '600', color: '#b45309' },
  pillValAmber: { fontSize: 12, fontWeight: '800', color: '#78350f' },
  clicksPill: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#eff6ff',
    borderRadius: 8,
    padding: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pillLabelBlue: { fontSize: 11, fontWeight: '600', color: '#3b82f6' },
  pillValBlue: { fontSize: 12, fontWeight: '800', color: '#1e40af' },
  candidatesPill: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#ecfdf5',
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#a7f3d0',
    padding: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pillLabelGreen: { fontSize: 11, fontWeight: '700', color: '#047857' },
  pillValGreen: { fontSize: 12, fontWeight: '800', color: '#047857' },
  earnedPill: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#f0fdf4',
    borderRadius: 8,
    padding: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pillLabelEmerald: { fontSize: 11, fontWeight: '600', color: '#15803d' },
  pillValEmerald: { fontSize: 12, fontWeight: '800', color: '#166534' },
  cardActionsRow: { flexDirection: 'row', gap: 8, marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  editBtn: { flex: 1, backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe', borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  editBtnText: { fontSize: 12, fontWeight: '700', color: '#2563eb' },
  incentivesBtn: { flex: 1, backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#a7f3d0', borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  incentivesBtnText: { fontSize: 12, fontWeight: '700', color: '#059669' },
  deleteBtn: { width: 38, backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  deleteBtnText: { fontSize: 13 },

  // Table View
  tableCard: { backgroundColor: '#ffffff', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', overflow: 'hidden' },
  tableHeaderRow: { flexDirection: 'row', backgroundColor: '#f8fafc', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  headerCell: { fontSize: 12, fontWeight: '800', color: '#475569', paddingHorizontal: 10 },
  tableRow: { flexDirection: 'row', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', alignItems: 'center' },
  rowEven: { backgroundColor: '#ffffff' },
  rowOdd: { backgroundColor: '#fafbfc' },
  tableCell: { paddingHorizontal: 10 },
  tableNameText: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  tableEmailText: { fontSize: 12, color: '#334155' },
  tableMobileText: { fontSize: 11, color: '#047857', fontWeight: '600' },
  refCodeBadge: { backgroundColor: '#fef3c7', paddingVertical: 3, paddingHorizontal: 8, borderRadius: 4, alignSelf: 'flex-start' },
  refCodeBadgeText: { fontSize: 11, fontWeight: '800', color: '#b45309' },
  linkClicksText: { fontSize: 13, fontWeight: '700', color: '#3b82f6' },
  candApplyPill: { backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#a7f3d0', padding: 4, borderRadius: 6 },
  candApplyCount: { fontSize: 12, fontWeight: '800', color: '#047857' },
  candApplyClosed: { fontSize: 10, color: '#059669', fontWeight: '600' },
  incentivesText: { fontSize: 13, fontWeight: '800', color: '#059669' },
  actionBtnSmall: { width: 32, height: 32, borderRadius: 6, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' },

  // Drill Down View (Images 3, 4, 5)
  backBtn: { alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 12, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#bfdbfe', borderRadius: 8, marginBottom: 12 },
  backBtnText: { color: '#2563eb', fontWeight: '700', fontSize: 13 },
  detailBanner: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#c7d2fe',
    padding: 14,
    marginBottom: 14,
  },
  detailAvatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#e0e7ff', alignItems: 'center', justifyContent: 'center' },
  detailAvatarText: { fontSize: 20, fontWeight: '800', color: '#4f46e5' },
  detailName: { fontSize: 17, fontWeight: '800', color: '#0f172a' },
  detailRefBadge: { backgroundColor: '#dbeafe', paddingVertical: 2, paddingHorizontal: 8, borderRadius: 10, borderWidth: 1, borderColor: '#bfdbfe' },
  detailRefText: { fontSize: 11, fontWeight: '700', color: '#1d4ed8' },
  detailContactText: { fontSize: 12, color: '#64748b', marginTop: 2 },
  detailClicksText: { fontSize: 12, color: '#2563eb', fontWeight: '700', marginTop: 2 },
  detailEarnedBox: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#f1f5f9', alignItems: 'flex-end' },
  detailEarnedLabel: { fontSize: 10, fontWeight: '700', color: '#059669' },
  detailEarnedVal: { fontSize: 18, fontWeight: '800', color: '#059669' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  kpiCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 10,
  },
  kpiCardActive: { borderColor: '#2563eb', borderWidth: 2 },
  kpiLabel: { fontSize: 10, fontWeight: '700', color: '#64748b' },
  kpiVal: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginTop: 4 },
  showingText: { fontSize: 12, fontWeight: '600', color: '#64748b', marginBottom: 10 },

  // Candidate Bank Gradient Card (Image 5)
  candidateBankCard: {
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  candName: { fontSize: 16, fontWeight: '800', color: '#ffffff' },
  candJobTitle: { fontSize: 12, color: 'rgba(255,255,255,0.9)', fontWeight: '600' },
  bankPill: { backgroundColor: 'rgba(255,255,255,0.2)', paddingVertical: 2, paddingHorizontal: 6, borderRadius: 6 },
  bankPillText: { fontSize: 11, fontWeight: '700', color: '#ffffff' },
  statusPill: { backgroundColor: '#ffffff', paddingVertical: 3, paddingHorizontal: 8, borderRadius: 12 },
  statusPillText: { fontSize: 11, fontWeight: '800', color: '#0f172a' },
  candSubMeta: { flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.15)', paddingVertical: 6, marginTop: 4 },
  candAppNo: { fontSize: 11, fontWeight: '700', color: '#ffffff' },
  candDate: { fontSize: 11, color: 'rgba(255,255,255,0.85)' },
  candBadgeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  metaBadge: { backgroundColor: 'rgba(255,255,255,0.18)', paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6 },
  metaBadgeText: { fontSize: 11, fontWeight: '600', color: '#ffffff' },
  candBottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.2)', padding: 8, borderRadius: 8, marginTop: 8 },
  partnerRefTag: { fontSize: 11, color: '#ffffff' },
  candFeeText: { fontSize: 11, fontWeight: '700', color: '#fef08a' },
  updateStatusBtn: { flex: 1, backgroundColor: '#ffffff', paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  updateStatusBtnText: { fontSize: 12, fontWeight: '800', color: '#0f172a' },

  // Modals
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  modalBox: { backgroundColor: '#ffffff', borderRadius: 14, overflow: 'hidden', maxHeight: '85%' },
  modalHeaderEmerald: { backgroundColor: '#059669', padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalHeaderBlue: { backgroundColor: '#2563eb', padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalHeaderTitle: { color: '#ffffff', fontWeight: '800', fontSize: 15 },
  modalCloseText: { color: '#ffffff', fontSize: 16, fontWeight: 'bold' },
  modalInput: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, fontSize: 13, marginTop: 4, marginBottom: 10 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#334155' },
  errorText: { color: '#dc2626', fontSize: 12, fontWeight: '600', marginBottom: 10 },
  cancelBtn: { flex: 1, backgroundColor: '#f1f5f9', paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  cancelBtnText: { color: '#475569', fontWeight: '700', fontSize: 13 },
  saveBtnEmerald: { flex: 1, backgroundColor: '#059669', paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  saveBtnBlue: { flex: 1, backgroundColor: '#2563eb', paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  saveBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 13 },
  statusOption: { padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 6 },
  statusOptionActive: { borderColor: '#2563eb', backgroundColor: '#eff6ff' },
  statusOptionText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  statusOptionTextActive: { color: '#1d4ed8', fontWeight: '800' },

  // Dedicated Partner Leaderboard styles
  partnerLeaderboardsContainer: {
    marginBottom: 16,
    gap: 12,
  },
  partnerBoardCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  partnerBoardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 8,
  },
  partnerBoardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  partnerBoardSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  partnerBoardPill: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  partnerBoardPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  boardEmptyText: {
    textAlign: 'center',
    color: '#94a3b8',
    fontSize: 12,
    paddingVertical: 12,
  },
  partnerBoardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  partnerAvatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  partnerAvatarText: {
    fontSize: 13,
    fontWeight: '800',
  },
  partnerRankBadge: {
    position: 'absolute',
    bottom: -3,
    right: -3,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  partnerRankBadgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
  },
  partnerRowName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e293b',
  },
  partnerRowCode: {
    fontSize: 11,
    fontWeight: '600',
    color: '#b45309',
    marginTop: 2,
  },
  partnerScoreBox: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignItems: 'center',
    minWidth: 54,
  },
  partnerScoreNum: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1d4ed8',
  },
  partnerScoreLbl: {
    fontSize: 9,
    fontWeight: '700',
    color: '#3b82f6',
  },
});
