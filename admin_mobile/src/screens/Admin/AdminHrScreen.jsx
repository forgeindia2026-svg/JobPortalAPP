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
import HrFormModal from '../../components/modals/HrFormModal';
import UpdateStatusModal from '../../components/modals/UpdateStatusModal';
import ChangeJobModal from '../../components/modals/ChangeJobModal';
import hrService from '../../services/hrService';
import applicationService from '../../services/applicationService';
import { getValidApplications, isApplicationClosed } from '../../constants/leaderboardHelper';

export default function AdminHrScreen({ onNavigateTab, initialHr = null, initialFilter = "all" }) {
  const [hrs, setHrs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [payTypeFilter, setPayTypeFilter] = useState('all'); // 'all' | 'training' | 'salary'
  const [viewMode, setViewMode] = useState('table'); // 'table' or 'card'

  // Modals
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [hrToEdit, setHrToEdit] = useState(null);
  const [selectedHrIncentives, setSelectedHrIncentives] = useState(null);
  const [selectedHrForCandidates, setSelectedHrForCandidates] = useState(initialHr || null);
  const [candidateFilter, setCandidateFilter] = useState(initialFilter || 'all');

  useEffect(() => {
    setSelectedHrForCandidates(initialHr || null);
  }, [initialHr]);

  useEffect(() => {
    setCandidateFilter(initialFilter || 'all');
  }, [initialFilter]);
  const [candidateSearch, setCandidateSearch] = useState('');
  const [statusModalApp, setStatusModalApp] = useState(null);
  const [changeJobApp, setChangeJobApp] = useState(null);
  const [newStatus, setNewStatus] = useState('');
  const [statusUpdating, setStatusUpdating] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [hrData, appData] = await Promise.all([
        hrService.getHrs().catch(() => []),
        applicationService.getApplications().catch(() => []),
      ]);
      setHrs(Array.isArray(hrData) ? hrData : []);
      setApplications(Array.isArray(appData) ? appData : []);
    } catch (err) {
      console.error('Error loading HR team:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    hrService.clearCache();
    applicationService.clearCache();
    setRefreshing(true);
    loadData();
  };

  const handleShareReferral = async (hr) => {
    const mobileLink = hr?.mobileReferralUrl || `https://jobs.forgeindiaconnect.in?m.ref=${hr.referralCode}`;
    const webLink = hr?.webReferralUrl || `https://jobs.forgeindiaconnect.in?ref=${hr.referralCode}`;
    try {
      await Share.share({
        message: `Forge India Connect Job Portal - Referral for ${hr.name}:\n📱 Mobile App Link: ${mobileLink}\n💻 Web Link: ${webLink}`,
      });
    } catch (err) {
      console.error('Error sharing link:', err);
    }
  };

  const handleDeleteHr = (hr) => {
    Alert.alert(
      'Remove HR Executive',
      `Are you sure you want to remove ${hr.name} (${hr.email}) from HR access?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              const targetId = hr.id || hr._id || hr.referralCode;
              await hrService.deleteHr(targetId);
              setHrs((prev) => prev.filter((h) => (h.id || h._id) !== (hr.id || hr._id) && h.referralCode !== hr.referralCode));
              loadData();
              Alert.alert('Success', `HR "${hr.name}" has been removed.`);
            } catch (err) {
              Alert.alert('Error', err.response?.data?.error || err.message || 'Failed to remove HR');
            }
          },
        },
      ]
    );
  };

  const handleTogglePayType = async (hr) => {
    const currentMode = hr?.hrPayType === 'salary' ? 'salary' : 'training';
    const nextMode = currentMode === 'salary' ? 'training' : 'salary';
    try {
      const targetId = hr.id || hr._id;
      const updated = await hrService.updateHr(targetId, { hrPayType: nextMode });
      setHrs((prev) =>
        prev.map((h) =>
          (h.id || h._id) === targetId
            ? { ...h, hrPayType: updated?.hrPayType || nextMode, salaryModeChangedAt: updated?.salaryModeChangedAt || null }
            : h
        )
      );
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to update HR pay mode');
    }
  };

  // Filtered HRs based on pay mode + search query
  const filteredHrs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return hrs.filter((hr) => {
      const mode = hr.hrPayType === 'salary' ? 'salary' : 'training';
      if (payTypeFilter !== 'all' && mode !== payTypeFilter) return false;
      if (!q) return true;
      return (
        (hr.name && hr.name.toLowerCase().includes(q)) ||
        (hr.email && hr.email.toLowerCase().includes(q)) ||
        (hr.referralCode && hr.referralCode.toLowerCase().includes(q))
      );
    });
  }, [hrs, searchQuery, payTypeFilter]);

  const validApplications = useMemo(() => getValidApplications(applications), [applications]);

  // Compute applications and closed count for a given HR (excluding Payment Pending / Unpaid)
  const getHrMetrics = (hrOrCode) => {
    const hr = typeof hrOrCode === 'object' && hrOrCode !== null ? hrOrCode : hrs.find((h) => h.referralCode === hrOrCode);
    const code = String(typeof hrOrCode === 'object' && hrOrCode !== null ? hrOrCode.referralCode : hrOrCode || '').toLowerCase();
    if (!code) return { count: 0, closed: 0, apps: [] };

    const agentCodes = hr && Array.isArray(hr.agentCodes) ? hr.agentCodes : [];
    const matchCodes = [code, ...agentCodes.map((c) => String(c).toLowerCase())].filter(Boolean);

    const hrApps = validApplications.filter((app) =>
      matchCodes.includes(String(app.referredBy || '').toLowerCase())
    );
    const closed = hrApps.filter((app) => isApplicationClosed(app)).length;
    return { count: hrApps.length, closed, apps: hrApps };
  };

  const activeHr = useMemo(() => {
    if (!selectedHrForCandidates) return null;
    const refCode = String(selectedHrForCandidates.referralCode || '').trim().toLowerCase();
    const found = hrs.find((h) => String(h.referralCode || '').trim().toLowerCase() === refCode);
    return found ? { ...selectedHrForCandidates, ...found } : selectedHrForCandidates;
  }, [selectedHrForCandidates, hrs]);

  const hrCandidates = useMemo(() => {
    if (!activeHr) return [];
    const code = String(activeHr.referralCode || '').toLowerCase().trim();
    const agentCodes = Array.isArray(activeHr.agentCodes)
      ? activeHr.agentCodes.map((c) => String(c).toLowerCase().trim())
      : [];
    const matchCodes = [code, ...agentCodes].filter(Boolean);
    const targetName = String(activeHr.name || '').toLowerCase().trim();

    return validApplications.filter((app) => {
      const refBy = String(app.referredBy || '').toLowerCase().trim();
      const hrN = String(app.hrName || app.referringHrName || '').toLowerCase().trim();
      return matchCodes.includes(refBy) || (targetName && hrN && hrN === targetName);
    });
  }, [activeHr, validApplications]);

  const hrStats = useMemo(() => {
    const total = hrCandidates.length;
    const isDoc = (a) => {
      const s = String(a.status || '').toLowerCase().trim();
      return ['document submission', 'document submitted', 'documents submitted', 'documents submission', 'document verification'].includes(s) || s.includes('document');
    };
    const isSel = (a) => {
      const s = String(a.status || '').toLowerCase().trim();
      if (s.includes('l1') || s.includes('l2')) return false;
      return ['selected', 'final selected'].includes(s) || (s.includes('select') && !s.includes('l1') && !s.includes('l2'));
    };
    const isClo = (a) => {
      const s = String(a.status || '').toLowerCase().trim();
      if (['payment pending', 'unpaid', 'rejected', 'not interested', 'cancelled'].includes(s)) return false;
      if (s.includes('l1') || s.includes('l2')) return false;
      return ['closed', 'joined', 'converted', 'hired', 'enrollment', 'joined manipal'].includes(s) || s.includes('closed') || s.includes('joined') || s.includes('hired');
    };
    const isRej = (a) => {
      const s = String(a.status || '').toLowerCase().trim();
      return ['rejected', 'not interested', 'cancelled'].includes(s) || s.includes('reject');
    };

    const documentSubmitted = hrCandidates.filter((a) => isDoc(a) && !isSel(a) && !isClo(a) && !isRej(a)).length;
    const selected = hrCandidates.filter((a) => isSel(a)).length;
    const closed = hrCandidates.filter((a) => isClo(a)).length;
    const rejected = hrCandidates.filter((a) => isRej(a)).length;
    const processing = hrCandidates.filter((a) => !isDoc(a) && !isSel(a) && !isClo(a) && !isRej(a)).length;
    const incentives = Number(activeHr?.incentives) || 0;
    const upcomingAmount = hrCandidates.reduce((sum, a) => {
      if (isSel(a) || isClo(a)) return sum;
      return sum + (Number(a.incentiveAmount) || 500);
    }, 0);

    return { total, documentSubmitted, selected, closed, rejected, processing, incentives, upcomingAmount };
  }, [hrCandidates, activeHr]);

  const filteredHrCandidates = useMemo(() => {
    return hrCandidates.filter((app) => {
      if (candidateFilter !== 'all') {
        const s = String(app.status || '').toLowerCase().trim();
        if (candidateFilter === 'document') {
          const isFinalSel = !s.includes('l1') && !s.includes('l2') && (['selected', 'final selected'].includes(s) || (s.includes('select') && !s.includes('l1') && !s.includes('l2')));
          const isFinalClo = ['closed', 'joined', 'converted', 'hired', 'enrollment', 'joined manipal'].includes(s) || s.includes('closed') || s.includes('joined');
          const isFinalRej = ['rejected', 'not interested', 'cancelled'].includes(s) || s.includes('reject');
          if (isFinalSel || isFinalClo || isFinalRej) return false;
          const isDoc = ['document submission', 'document submitted', 'documents submitted', 'documents submission', 'document verification'].includes(s) || s.includes('document');
          if (!isDoc) return false;
        } else if (candidateFilter === 'processing') {
          const procStatuses = ['applied', 'shortlisted', 'follow up', 'under review', 'hr screening', 'processing', 'pending', 'interview scheduled', 'scheduled', 'l1 selected', 'l2 selected'];
          const isDoc = ['document submission', 'document submitted', 'documents submitted', 'documents submission', 'document verification'].includes(s) || s.includes('document');
          const isFinalSel = !s.includes('l1') && !s.includes('l2') && (['selected', 'final selected'].includes(s) || (s.includes('select') && !s.includes('l1') && !s.includes('l2')));
          const isFinalClo = ['closed', 'joined', 'converted', 'hired', 'enrollment', 'joined manipal'].includes(s) || s.includes('closed') || s.includes('joined');
          const isFinalRej = ['rejected', 'not interested', 'cancelled'].includes(s) || s.includes('reject');
          if (isDoc || isFinalSel || isFinalClo || isFinalRej) return false;
        } else if (candidateFilter === 'selected_closed' || candidateFilter === 'selected & closed') {
          const isFinalSel = !s.includes('l1') && !s.includes('l2') && (['selected', 'final selected'].includes(s) || (s.includes('select') && !s.includes('l1') && !s.includes('l2')));
          const isFinalClo = !['payment pending', 'unpaid', 'rejected', 'not interested', 'cancelled'].includes(s) &&
            !s.includes('l1') && !s.includes('l2') &&
            (['closed', 'joined', 'converted', 'hired', 'enrollment', 'joined manipal'].includes(s) || s.includes('closed') || s.includes('joined') || s.includes('hired'));
          if (!isFinalSel && !isFinalClo) return false;
        } else if (candidateFilter === 'selected') {
          const isFinalSel = !s.includes('l1') && !s.includes('l2') && (['selected', 'final selected'].includes(s) || (s.includes('select') && !s.includes('l1') && !s.includes('l2')));
          if (!isFinalSel) return false;
        } else if (candidateFilter === 'closed') {
          const isFinalClo = !['payment pending', 'unpaid', 'rejected', 'not interested', 'cancelled'].includes(s) &&
            !s.includes('l1') && !s.includes('l2') &&
            (['closed', 'joined', 'converted', 'hired', 'enrollment', 'joined manipal'].includes(s) || s.includes('closed') || s.includes('joined') || s.includes('hired'));
          if (!isFinalClo) return false;
        } else if (candidateFilter === 'rejected') {
          const isRej = ['rejected', 'not interested', 'cancelled'].includes(s) || s.includes('reject');
          if (!isRej) return false;
        } else {
          if (s !== candidateFilter.toLowerCase().trim()) return false;
        }
      }
      if (candidateSearch.trim()) {
        const q = candidateSearch.toLowerCase().trim();
        const mName = String(app.candidateName || '').toLowerCase().includes(q);
        const mEmail = String(app.candidateEmail || '').toLowerCase().includes(q);
        const mMobile = String(app.candidateMobile || '').toLowerCase().includes(q);
        const mAppNo = String(app.applicationNumber || '').toLowerCase().includes(q);
        const mJob = String(app.jobTitle || '').toLowerCase().includes(q);
        const mComp = String(app.companyName || '').toLowerCase().includes(q);
        if (!mName && !mEmail && !mMobile && !mAppNo && !mJob && !mComp) return false;
      }
      return true;
    });
  }, [hrCandidates, candidateFilter, candidateSearch]);

  const handleUpdateCandidateStatus = async () => {
    if (!statusModalApp || !newStatus) return;
    setStatusUpdating(true);
    try {
      await applicationService.updateApplicationStatus(statusModalApp.id || statusModalApp._id, {
        status: newStatus,
      });
      setStatusModalApp(null);
      loadData();
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to update candidate status');
    } finally {
      setStatusUpdating(false);
    }
  };

return (
    <View style={styles.container}>
      {activeHr ? (
        <ScrollView
          style={styles.container}
          contentContainerStyle={{ padding: 14 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => {
              setSelectedHrForCandidates(null);
              if (onNavigateTab) {
                onNavigateTab('employees', 'all', null);
              }
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.backBtnText}>← Back to HR List</Text>
          </TouchableOpacity>

          <View style={styles.detailBanner}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={styles.detailAvatar}>
                <Text style={styles.detailAvatarText}>
                  {(activeHr.name || 'H').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Text style={styles.detailName}>{activeHr.name}</Text>
                  <View style={styles.detailRefBadge}>
                    <Text style={styles.detailRefText}>Referral: {activeHr.referralCode}</Text>
                  </View>
                </View>
                <Text style={styles.detailContactText}>{activeHr.email}</Text>
                {activeHr.mobile ? (
                  <Text style={styles.detailContactText}>📱 {activeHr.mobile}</Text>
                ) : null}
                <Text style={styles.detailClicksText}>🔗 {activeHr.linkClicks || 0} link clicks</Text>
              </View>
            </View>
            <View style={styles.detailEarnedBox}>
              <Text style={styles.detailEarnedLabel}>EARNED INCENTIVES</Text>
              <Text style={styles.detailEarnedVal}>₹{(activeHr.incentives || 0).toLocaleString()}</Text>
            </View>
          </View>

          <View style={styles.kpiGrid}>
            <View style={[styles.kpiCard, { borderColor: '#99f6e4' }]}>
              <Text style={[styles.kpiLabel, { color: '#0d9488' }]}>UPCOMING INCENTIVE</Text>
              <Text style={[styles.kpiVal, { color: '#0f766e' }]}>₹{hrStats.upcomingAmount.toLocaleString()}</Text>
            </View>

            <TouchableOpacity
              style={[styles.kpiCard, candidateFilter === 'all' && styles.kpiCardActive]}
              onPress={() => setCandidateFilter('all')}
              activeOpacity={0.7}
            >
              <Text style={styles.kpiLabel}>TOTAL CANDIDATES</Text>
              <Text style={styles.kpiVal}>{hrStats.total}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.kpiCard, candidateFilter === 'document' && styles.kpiCardActive]}
              onPress={() => setCandidateFilter('document')}
              activeOpacity={0.7}
            >
              <Text style={[styles.kpiLabel, { color: '#0891b2' }]}>DOCUMENT SUBMITTED</Text>
              <Text style={[styles.kpiVal, { color: '#0e7490' }]}>{hrStats.documentSubmitted}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.kpiCard, candidateFilter === 'processing' && styles.kpiCardActive]}
              onPress={() => setCandidateFilter('processing')}
              activeOpacity={0.7}
            >
              <Text style={[styles.kpiLabel, { color: '#ea580c' }]}>IN PROGRESS / REVIEW</Text>
              <Text style={[styles.kpiVal, { color: '#c2410c' }]}>{hrStats.processing}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.kpiCard, candidateFilter === 'selected' && styles.kpiCardActive]}
              onPress={() => setCandidateFilter('selected')}
              activeOpacity={0.7}
            >
              <Text style={[styles.kpiLabel, { color: '#059669' }]}>SELECTED</Text>
              <Text style={[styles.kpiVal, { color: '#047857' }]}>{hrStats.selected}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.kpiCard, candidateFilter === 'closed' && styles.kpiCardActive]}
              onPress={() => setCandidateFilter('closed')}
              activeOpacity={0.7}
            >
              <Text style={[styles.kpiLabel, { color: '#4f46e5' }]}>CLOSED</Text>
              <Text style={[styles.kpiVal, { color: '#4338ca' }]}>{hrStats.closed}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.kpiCard, candidateFilter === 'rejected' && styles.kpiCardActive]}
              onPress={() => setCandidateFilter('rejected')}
              activeOpacity={0.7}
            >
              <Text style={[styles.kpiLabel, { color: '#dc2626' }]}>REJECTED</Text>
              <Text style={[styles.kpiVal, { color: '#b91c1c' }]}>{hrStats.rejected}</Text>
            </TouchableOpacity>

            <View style={[styles.kpiCard, { borderColor: '#bbf7d0' }]}>
              <Text style={[styles.kpiLabel, { color: '#16a34a' }]}>TOTAL INCENTIVES</Text>
              <Text style={[styles.kpiVal, { color: '#15803d' }]}>₹{hrStats.incentives.toLocaleString()}</Text>
            </View>
          </View>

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
          </View>

          <Text style={styles.showingText}>
            Showing {filteredHrCandidates.length} of {hrStats.total} candidates
          </Text>

          {filteredHrCandidates.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>👥</Text>
              <Text style={styles.emptyTitle}>No candidates found</Text>
            </View>
          ) : (
            filteredHrCandidates.map((app, idx) => {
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

                  <View style={styles.candBottomRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Text style={styles.partnerRefTag}>
                        HR: <Text style={{ fontWeight: '800' }}>{app.hrName || activeHr?.name}</Text>
                      </Text>
                      {app.partnerName ? (
                        <View style={{ backgroundColor: 'rgba(234, 179, 8, 0.2)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1, borderColor: '#eab308' }}>
                          <Text style={{ color: '#fef08a', fontSize: 10, fontWeight: '700' }}>🤝 Partner: {app.partnerName}</Text>
                        </View>
                      ) : null}
                    </View>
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
        <>
        {/* Top Header matching Admin Website */}
      <View style={styles.topHeader}>
        <View style={styles.titleArea}>
          <Text style={styles.headerTitle}>HR / Employees Management</Text>
          <Text style={styles.headerSubtitle}>
            Manage HR accounts and view their referral links.
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          {onNavigateTab && (
            <TouchableOpacity
              style={styles.hrManagerBtn}
              onPress={() => onNavigateTab('hr_managers')}
              activeOpacity={0.8}
            >
              <Text style={styles.hrManagerBtnText}>👑 HR Managers</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.addHrBtn}
            onPress={() => {
              setHrToEdit(null);
              setAddModalVisible(true);
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.addHrBtnText}>+ Add HR</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search & View Controls */}
      <View style={styles.controlsBar}>
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search HR by name, email, referral code..."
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
              {filteredHrs.length} {filteredHrs.length === 1 ? 'HR Account' : 'HR Accounts'}
            </Text>
          </View>

          <View style={styles.viewToggleGroup}>
            <TouchableOpacity
              style={[styles.toggleBtn, viewMode === 'table' && styles.toggleBtnActive]}
              onPress={() => setViewMode('table')}
              activeOpacity={0.7}
            >
              <Text
                style={[styles.toggleBtnText, viewMode === 'table' && styles.toggleBtnTextActive]}
              >
                📋 Table
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleBtn, viewMode === 'card' && styles.toggleBtnActive]}
              onPress={() => setViewMode('card')}
              activeOpacity={0.7}
            >
              <Text
                style={[styles.toggleBtnText, viewMode === 'card' && styles.toggleBtnTextActive]}
              >
                🗂️ Cards
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
          {[
            { id: 'all', label: `All (${hrs.length})` },
            { id: 'training', label: `🎓 Training (${hrs.filter((h) => (h.hrPayType || 'training') !== 'salary').length})` },
            { id: 'salary', label: `💰 Salary (${hrs.filter((h) => h.hrPayType === 'salary').length})` },
          ].map((opt) => {
            const active = payTypeFilter === opt.id;
            return (
              <TouchableOpacity
                key={opt.id}
                onPress={() => setPayTypeFilter(opt.id)}
                activeOpacity={0.75}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 16,
                  backgroundColor: active
                    ? opt.id === 'salary'
                      ? '#047857'
                      : opt.id === 'training'
                      ? '#0284c7'
                      : '#0f172a'
                    : '#f1f5f9',
                  borderWidth: 1,
                  borderColor: active ? 'transparent' : '#cbd5e1',
                }}
              >
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '800',
                    color: active ? '#ffffff' : '#334155',
                  }}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Main Content */}
      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0f172a" />
          <Text style={styles.loadingText}>Loading HR / Employees...</Text>
        </View>
      ) : filteredHrs.length === 0 ? (
        <ScrollView
          contentContainerStyle={styles.emptyContainer}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <Text style={styles.emptyIcon}>👥</Text>
          <Text style={styles.emptyTitle}>No HR executives found</Text>
          <Text style={styles.emptySub}>
            {searchQuery
              ? 'No HR accounts match your search query.'
              : 'Tap "+ Add HR" to create an HR executive account.'}
          </Text>
        </ScrollView>
      ) : viewMode === 'table' ? (
        /* TABLE VIEW - MATCHES ADMIN WEBSITE EXACTLY */
        <ScrollView
          style={styles.tableScrollVertical}
          contentContainerStyle={styles.tableScrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <View style={styles.tableCard}>
            <ScrollView horizontal showsHorizontalScrollIndicator={true}>
              <View>
                {/* Table Header */}
                <View style={styles.tableHeaderRow}>
                  <View style={[styles.cell, styles.colName]}>
                    <Text style={styles.headerColText}>Name</Text>
                  </View>
                  <View style={[styles.cell, styles.colEmail]}>
                    <Text style={styles.headerColText}>Email</Text>
                  </View>
                  <View style={[styles.cell, styles.colReferralCode]}>
                    <Text style={styles.headerColText}>Referral Code</Text>
                  </View>
                  <View style={[styles.cell, styles.colLinkClicks]}>
                    <Text style={styles.headerColText}>Link Clicks</Text>
                  </View>
                  <View style={[styles.cell, styles.colCandidates]}>
                    <Text style={styles.headerColText}>Candidates Applied</Text>
                  </View>
                  <View style={[styles.cell, styles.colIncentives]}>
                    <Text style={styles.headerColText}>Incentives Earned</Text>
                  </View>
                  <View style={[styles.cell, styles.colStatus]}>
                    <Text style={styles.headerColText}>Status</Text>
                  </View>
                  <View style={[styles.cell, styles.colActions]}>
                    <Text style={styles.headerColText}>Actions</Text>
                  </View>
                </View>

                {/* Table Rows */}
                {filteredHrs.map((hr, idx) => {
                  const isEven = idx % 2 === 0;
                  const metrics = getHrMetrics(hr.referralCode);

                  return (
                    <View
                      key={String(hr._id || hr.id || idx)}
                      style={[styles.tableRow, isEven ? styles.rowEven : styles.rowOdd]}
                    >
                      {/* Name */}
                      <View style={[styles.cell, styles.colName]}>
                        <Text style={styles.nameText} numberOfLines={1}>
                          {hr.name}
                        </Text>
                        {hr.branch ? (
                          <Text style={{ fontSize: 10, color: '#2563eb', fontWeight: '700', marginTop: 2 }}>
                            📍 {hr.branch}
                          </Text>
                        ) : null}
                        <TouchableOpacity
                          onPress={() => handleTogglePayType(hr)}
                          activeOpacity={0.75}
                          style={{
                            alignSelf: 'flex-start',
                            marginTop: 3,
                            paddingHorizontal: 7,
                            paddingVertical: 2,
                            borderRadius: 10,
                            backgroundColor: hr.hrPayType === 'salary' ? '#ecfdf5' : '#e0f2fe',
                            borderWidth: 1,
                            borderColor: hr.hrPayType === 'salary' ? '#6ee7b7' : '#7dd3fc',
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 9.5,
                              fontWeight: '800',
                              color: hr.hrPayType === 'salary' ? '#047857' : '#0369a1',
                            }}
                          >
                            {hr.hrPayType === 'salary' ? '💰 Salary HR' : '🎓 Training HR'}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      {/* Email */}
                      <View style={[styles.cell, styles.colEmail]}>
                        <Text style={styles.emailText} numberOfLines={1}>
                          {hr.email}
                        </Text>
                      </View>

                      {/* Referral Code (Amber Badge) */}
                      <View style={[styles.cell, styles.colReferralCode]}>
                        <View style={styles.referralCodeBadge}>
                          <Text style={styles.referralCodeText}>{hr.referralCode}</Text>
                        </View>
                      </View>

                      {/* Link Clicks (Bold Blue) */}
                      <View style={[styles.cell, styles.colLinkClicks]}>
                        <Text style={styles.linkClicksText}>{hr.linkClicks || 0}</Text>
                      </View>

                      {/* Candidates Applied (Bold Green + closed count) */}
                      <TouchableOpacity
                        style={[styles.cell, styles.colCandidates]}
                        onPress={() => {
                          setSelectedHrForCandidates(hr);
                          setCandidateFilter('all');
                          setCandidateSearch('');
                        }}
                      >
                        <Text style={styles.candidatesCountText}>{metrics.count}</Text>
                        <Text style={styles.candidatesClosedText}>
                          {metrics.closed} closed →
                        </Text>
                      </TouchableOpacity>

                      {/* Incentives Earned (Bold Green) */}
                      <View style={[styles.cell, styles.colIncentives]}>
                        <Text style={styles.incentivesText}>
                          ₹{hr.incentives || 0}
                        </Text>
                      </View>

                      {/* Status (Active Badge) */}
                      <View style={[styles.cell, styles.colStatus]}>
                        <View style={styles.statusBadge}>
                          <Text style={styles.statusBadgeText}>Active</Text>
                        </View>
                      </View>

                      {/* Actions */}
                      <View style={[styles.cell, styles.colActions]}>
                        <View style={styles.actionsRow}>
                          <TouchableOpacity
                            style={styles.candidateIncentivesBtn}
                            onPress={() => setSelectedHrIncentives({ hr, metrics })}
                            activeOpacity={0.7}
                          >
                            <Text style={styles.candidateIncentivesBtnText}>
                              🎁 Candidate Incentives
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.iconBtnBlue}
                            onPress={() => {
                              setHrToEdit(hr);
                              setAddModalVisible(true);
                            }}
                            activeOpacity={0.7}
                            title="Edit HR"
                          >
                            <Text style={styles.iconBtnText}>✏️</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.iconBtnBlue}
                            onPress={() => handleShareReferral(hr)}
                            activeOpacity={0.7}
                          >
                            <Text style={styles.iconBtnText}>📤</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.iconBtnRed}
                            onPress={() => handleDeleteHr(hr)}
                            activeOpacity={0.7}
                          >
                            <Text style={styles.iconBtnText}>🗑️</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </View>
          <View style={{ height: 40 }} />
        </ScrollView>
      ) : (
        /* CARD VIEW */
        <ScrollView
          style={styles.cardScroll}
          contentContainerStyle={styles.cardListContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {filteredHrs.map((hr, idx) => {
            const metrics = getHrMetrics(hr.referralCode);
            return (
              <View key={String(hr._id || hr.id || idx)} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {(hr.name || 'HR').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <View style={styles.cardNameRow}>
                      <Text style={styles.cardHrName}>{hr.name}</Text>
                      <TouchableOpacity
                        onPress={() => handleTogglePayType(hr)}
                        activeOpacity={0.75}
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 12,
                          backgroundColor: hr.hrPayType === 'salary' ? '#ecfdf5' : '#e0f2fe',
                          borderWidth: 1,
                          borderColor: hr.hrPayType === 'salary' ? '#6ee7b7' : '#7dd3fc',
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 10.5,
                            fontWeight: '800',
                            color: hr.hrPayType === 'salary' ? '#047857' : '#0369a1',
                          }}
                        >
                          {hr.hrPayType === 'salary' ? '💰 Salary HR' : '🎓 Training HR'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.cardHrEmail}>{hr.email}</Text>
                    {hr.branch ? (
                      <View style={{ alignSelf: 'flex-start', backgroundColor: '#eff6ff', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10, marginTop: 3 }}>
                        <Text style={{ fontSize: 11, color: '#1d4ed8', fontWeight: '700' }}>
                          📍 {hr.branch}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                {/* Referral Code Row */}
                <View style={styles.cardReferralBox}>
                  <Text style={styles.cardReferralLabel}>Referral Code:</Text>
                  <View style={styles.referralCodeBadge}>
                    <Text style={styles.referralCodeText}>{hr.referralCode}</Text>
                  </View>
                </View>

                {/* Metrics Stats Grid */}
                <View style={styles.cardStatsGrid}>
                  <View style={styles.statCol}>
                    <Text style={styles.statLabel}>Link Clicks</Text>
                    <Text style={styles.statValBlue}>{hr.linkClicks || 0}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.statCol}
                    onPress={() => {
                      setSelectedHrForCandidates(hr);
                      setCandidateFilter('all');
                      setCandidateSearch('');
                    }}
                  >
                    <Text style={styles.statLabel}>Candidates</Text>
                    <Text style={styles.statValGreen}>{metrics.count}</Text>
                    <Text style={styles.statSubText}>{metrics.closed} closed ›</Text>
                  </TouchableOpacity>
                  <View style={styles.statCol}>
                    <Text style={styles.statLabel}>Incentives</Text>
                    <Text style={styles.statValGreen}>₹{hr.incentives || 0}</Text>
                  </View>
                </View>

                {/* Action Buttons */}
                <View style={styles.cardActionRow}>
                  <TouchableOpacity
                    style={styles.cardIncentivesBtn}
                    onPress={() => setSelectedHrIncentives({ hr, metrics })}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.cardIncentivesBtnText}>
                      🎁 Candidate Incentives
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.cardShareBtn,
                      hr.canAccessQrCode && { backgroundColor: '#dbeafe', borderColor: '#2563eb' },
                    ]}
                    onPress={async () => {
                      const nextVal = !hr.canAccessQrCode;
                      try {
                        await apiClient.put(`/api/users/hr/${hr.id}`, { canAccessQrCode: nextVal });
                        setHrs(prev => prev.map(h => h.id === hr.id ? { ...h, canAccessQrCode: nextVal } : h));
                      } catch {}
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.cardShareBtnText, hr.canAccessQrCode && { color: '#1d4ed8' }]}>
                      {hr.canAccessQrCode ? '📱 QR ✓' : '📱 QR Off'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.cardShareBtn,
                      hr.canAccessEnquiryLink && { backgroundColor: '#ede9fe', borderColor: '#7c3aed' },
                    ]}
                    onPress={async () => {
                      const nextVal = !hr.canAccessEnquiryLink;
                      try {
                        await apiClient.put(`/api/users/hr/${hr.id}`, { canAccessEnquiryLink: nextVal });
                        setHrs(prev => prev.map(h => h.id === hr.id ? { ...h, canAccessEnquiryLink: nextVal } : h));
                      } catch {}
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.cardShareBtnText, hr.canAccessEnquiryLink && { color: '#6d28d9' }]}>
                      {hr.canAccessEnquiryLink ? '🔗 Enq Link ✓' : '🔗 Enq Link Off'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.cardShareBtn}
                    onPress={() => {
                      setHrToEdit(hr);
                      setAddModalVisible(true);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.cardShareBtnText}>✏️ Edit</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.cardShareBtn}
                    onPress={() => handleShareReferral(hr)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.cardShareBtnText}>📤 Share</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.cardDeleteBtn}
                    onPress={() => handleDeleteHr(hr)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.cardDeleteBtnText}>🗑️</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
          <View style={{ height: 40 }} />
        </ScrollView>
      )}

      </>)}

      {/* Add / Edit HR Modal */}
      <HrFormModal
        visible={addModalVisible}
        hrToEdit={hrToEdit}
        onClose={() => {
          setAddModalVisible(false);
          setHrToEdit(null);
        }}
        onSaveSuccess={() => {
          loadData();
        }}
      />

      {/* Candidate Incentives Modal */}
      {selectedHrIncentives && (
        <Modal
          visible={!!selectedHrIncentives}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setSelectedHrIncentives(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalTitle}>Candidate Incentives</Text>
                  <Text style={styles.modalSubtitle}>
                    {selectedHrIncentives.hr.name} ({selectedHrIncentives.hr.referralCode})
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setSelectedHrIncentives(null)}
                  style={styles.modalCloseBtn}
                >
                  <Text style={styles.modalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>

              {/* Stats Overview */}
              <View style={styles.modalStatsRow}>
                <View style={styles.modalStatBox}>
                  <Text style={styles.modalStatLabel}>Total Applied</Text>
                  <Text style={styles.modalStatValBlue}>
                    {selectedHrIncentives.metrics.count}
                  </Text>
                </View>
                <View style={styles.modalStatBox}>
                  <Text style={styles.modalStatLabel}>Hired / Closed</Text>
                  <Text style={styles.modalStatValGreen}>
                    {selectedHrIncentives.metrics.closed}
                  </Text>
                </View>
                <View style={styles.modalStatBox}>
                  <Text style={styles.modalStatLabel}>Incentives</Text>
                  <Text style={styles.modalStatValGreen}>
                    ₹{selectedHrIncentives.hr.incentives || 0}
                  </Text>
                </View>
              </View>

              {/* Referred Candidates List */}
              <ScrollView style={styles.modalList} showsVerticalScrollIndicator={true}>
                {selectedHrIncentives.metrics.apps.length === 0 ? (
                  <View style={styles.emptyModalBox}>
                    <Text style={styles.emptyModalText}>No candidates applied through this referral code yet.</Text>
                  </View>
                ) : (
                  selectedHrIncentives.metrics.apps.map((app, i) => (
                    <View key={String(app.id || app._id || i)} style={styles.candidateItem}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.candidateItemName}>
                          {app.candidateName || 'Candidate'}
                        </Text>
                        <Text style={styles.candidateItemRole}>
                          {app.jobTitle || 'Role'} • {app.companyName || 'Company'}
                        </Text>
                        {app.appliedAt ? (
                          <Text style={styles.candidateItemDate}>
                            Applied: {new Date(app.appliedAt).toLocaleDateString()}
                          </Text>
                        ) : null}
                      </View>
                      <View style={styles.candidateItemRight}>
                        <View
                          style={[
                            styles.appStatusPill,
                            app.status === 'Selected' || app.status === 'Hired'
                              ? styles.appStatusSuccess
                              : styles.appStatusDefault,
                          ]}
                        >
                          <Text
                            style={[
                              styles.appStatusText,
                              app.status === 'Selected' || app.status === 'Hired'
                                ? styles.appStatusSuccessText
                                : styles.appStatusDefaultText,
                            ]}
                          >
                            {app.status || 'Applied'}
                          </Text>
                        </View>
                      </View>
                    </View>
                  ))
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}

      {/* Update Candidate Status Modal */}
      {statusModalApp && (
        <UpdateStatusModal
          visible={Boolean(statusModalApp)}
          application={statusModalApp}
          onClose={() => setStatusModalApp(null)}
          onSuccess={() => {
            setStatusModalApp(null);
            loadData();
          }}
          onUpdateStatus={async (appId, updatedStatus, adminNotes, extra) => {
            await applicationService.updateApplicationStatus(appId, updatedStatus, adminNotes, null, extra);
            setStatusModalApp(null);
            loadData();
          }}
        />
      )}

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
  
  backBtn: { alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 12, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#bfdbfe', borderRadius: 8, marginBottom: 12 },
  backBtnText: { color: '#2563eb', fontWeight: '700', fontSize: 13 },
  detailBanner: { backgroundColor: '#ffffff', borderRadius: 14, borderWidth: 1, borderColor: '#c7d2fe', padding: 14, marginBottom: 14 },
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
  kpiCard: { flex: 1, minWidth: '45%', backgroundColor: '#ffffff', borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0', padding: 10 },
  kpiCardActive: { borderColor: '#2563eb', borderWidth: 2 },
  kpiLabel: { fontSize: 10, fontWeight: '700', color: '#64748b' },
  kpiVal: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginTop: 4 },
  showingText: { fontSize: 12, fontWeight: '600', color: '#64748b', marginBottom: 10 },
  candidateBankCard: { borderRadius: 16, padding: 14, marginBottom: 12, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 10, elevation: 3 },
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

  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
    backgroundColor: '#ffffff',
  },
  titleArea: {
    flex: 1,
    marginRight: 10,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 3,
  },
  addHrBtn: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    ...theme.shadows.sm,
  },
  addHrBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  hrManagerBtn: {
    backgroundColor: '#7c3aed',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
    ...theme.shadows.sm,
  },
  hrManagerBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  controlsBar: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 40,
    marginBottom: 10,
  },
  searchIcon: {
    fontSize: 14,
    marginRight: 6,
    color: '#64748b',
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    paddingVertical: 0,
  },
  clearBtn: {
    padding: 4,
  },
  clearBtnText: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  countPill: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  countText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563eb',
  },
  viewToggleGroup: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    padding: 2,
  },
  toggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  toggleBtnActive: {
    backgroundColor: '#ffffff',
    ...theme.shadows.sm,
  },
  toggleBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  toggleBtnTextActive: {
    color: '#0f172a',
    fontWeight: '700',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  emptySub: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 4,
  },

  /* TABLE VIEW STYLES */
  tableScrollVertical: {
    flex: 1,
  },
  tableScrollContent: {
    padding: 12,
    paddingBottom: 30,
  },
  tableCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
    ...theme.shadows.sm,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    paddingVertical: 12,
  },
  headerColText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingVertical: 14,
    alignItems: 'center',
  },
  rowEven: {
    backgroundColor: '#ffffff',
  },
  rowOdd: {
    backgroundColor: '#fafcff',
  },
  cell: {
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  colName: {
    width: 150,
  },
  colEmail: {
    width: 200,
  },
  colReferralCode: {
    width: 130,
  },
  colLinkClicks: {
    width: 110,
  },
  colCandidates: {
    width: 150,
  },
  colIncentives: {
    width: 140,
  },
  colStatus: {
    width: 100,
  },
  colActions: {
    width: 250,
  },
  nameText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  emailText: {
    fontSize: 13,
    color: '#475569',
  },
  referralCodeBadge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  referralCodeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#b45309',
    letterSpacing: 0.5,
  },
  linkClicksText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2563eb',
  },
  candidatesCountText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#10b981',
  },
  candidatesClosedText: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  incentivesText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#10b981',
  },
  statusBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803d',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  candidateIncentivesBtn: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  candidateIncentivesBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  iconBtnBlue: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: '#eff6ff',
  },
  iconBtnRed: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: '#fee2e2',
  },
  iconBtnText: {
    fontSize: 13,
  },

  /* CARD VIEW STYLES */
  cardScroll: {
    flex: 1,
  },
  cardListContent: {
    padding: 14,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...theme.shadows.sm,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#f59e0b',
    fontSize: 18,
    fontWeight: '800',
  },
  cardNameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardHrName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  cardHrEmail: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  cardReferralBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 8,
  },
  cardReferralLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  cardStatsGrid: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
  },
  statValBlue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2563eb',
    marginTop: 2,
  },
  statValGreen: {
    fontSize: 14,
    fontWeight: '700',
    color: '#10b981',
    marginTop: 2,
  },
  statSubText: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 1,
  },
  cardActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  cardIncentivesBtn: {
    flex: 1,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  cardIncentivesBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  cardShareBtn: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  cardShareBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  cardDeleteBtn: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 6,
  },
  cardDeleteBtnText: {
    fontSize: 12,
  },

  /* MODAL STYLES */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    width: '100%',
    maxHeight: '80%',
    overflow: 'hidden',
    ...theme.shadows.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  modalCloseBtn: {
    padding: 6,
  },
  modalCloseText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#64748b',
  },
  modalStatsRow: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  modalStatBox: {
    flex: 1,
    alignItems: 'center',
  },
  modalStatLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
  },
  modalStatValBlue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#2563eb',
    marginTop: 2,
  },
  modalStatValGreen: {
    fontSize: 15,
    fontWeight: '800',
    color: '#10b981',
    marginTop: 2,
  },
  modalList: {
    padding: 14,
  },
  emptyModalBox: {
    padding: 30,
    alignItems: 'center',
  },
  emptyModalText: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
  },
  candidateItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  candidateItemName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  candidateItemRole: {
    fontSize: 11,
    color: '#475569',
    marginTop: 2,
  },
  candidateItemDate: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 2,
  },
  candidateItemRight: {
    marginLeft: 10,
  },
  appStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  appStatusDefault: {
    backgroundColor: '#eff6ff',
  },
  appStatusDefaultText: {
    color: '#2563eb',
    fontSize: 10,
    fontWeight: '700',
  },
  appStatusSuccess: {
    backgroundColor: '#ecfdf5',
  },
  appStatusSuccessText: {
    color: '#059669',
    fontSize: 10,
    fontWeight: '700',
  },
});
