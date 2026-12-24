import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Linking,
  TextInput,
  ScrollView,
  Modal,
} from 'react-native';
import UpdateStatusModal from '../../components/modals/UpdateStatusModal';
import ScheduleInterviewModal from '../../components/modals/ScheduleInterviewModal';
import hrService from '../../services/hrService';
import applicationService from '../../services/applicationService';
import { extractOffer } from '../OffersTargets/OfferLettersScreen';
import FicClosedSeal, { isCandidateSelected } from '../../components/common/FicClosedSeal';
import {
  isApplicationSelected,
  isApplicationClosed,
  DOCUMENT_STAGE_STATUSES,
  matchesDocumentStage,
  isApplicationDocumentSubmitted,
} from '../../constants/leaderboardHelper';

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
  axis: { bg: '#701a75' },
  kotak: { bg: '#002d62' },
  aditya: { bg: '#b91c1c' },
  birla: { bg: '#b91c1c' },
  bandhan: { bg: '#0284c7' },
  idfc: { bg: '#881337' },
  mahindra: { bg: '#be123c' },
  yes: { bg: '#0369a1' },
  hdfc: { bg: '#1d4ed8' },
  tata: { bg: '#1e3a8a' },
  suryoday: { bg: '#1e293b' },
  hero: { bg: '#b91c1c' },
  icici: { bg: '#c2410c' },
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
  return 'older';
};

const isPaid1499App = (app) => {
  if (!app) return false;
  if (Number(app.paymentAmount || 0) >= 1499) return true;
  if (app.isFicFlow === true) return true;
  const comp = String(app.companyName || '').toLowerCase();
  const title = String(app.jobTitle || '').toLowerCase();
  if (
    comp.includes('fic it') ||
    comp.includes('fic training') ||
    comp.includes('fic banking') ||
    title.includes('fic training') ||
    title.includes('100% placement')
  ) {
    return true;
  }
  return false;
};

export default function HrAppliedScreen({ currentUser, initialFilter = 'All', paidOnly = false, regularOnly = false, isSalaryHr: propIsSalaryHr = false }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const searchInputRef = useRef(null);
  const [statusFilter, setStatusFilter] = useState(
    initialFilter && String(initialFilter).toLowerCase() === 'all' ? 'All' : (initialFilter || 'All')
  );
  const [dateFilter, setDateFilter] = useState('all');
  const [statusPickerVisible, setStatusPickerVisible] = useState(false);

  // Modals for Actions
  const [selectedApp, setSelectedApp] = useState(null);
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [interviewModalVisible, setInterviewModalVisible] = useState(false);

  const referralCode = currentUser?.referralCode || 'HR-27394';

  const loadData = useCallback(async () => {
    try {
      if (referralCode) {
        const data = await hrService.getHrDashboard(referralCode);
        setStats(data);
      }
    } catch (err) {
      console.error('Error fetching HR applications:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [referralCode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (initialFilter) {
      setStatusFilter(String(initialFilter).toLowerCase() === 'all' ? 'All' : initialFilter);
    }
  }, [initialFilter]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const applications = useMemo(() => stats?.applications || [], [stats]);

  // Valid applications
  const validApplications = useMemo(() => {
    return applications.filter((app) => {
      if (app.status === 'Payment Pending' || app.status === 'unpaid' || String(app.status || '').toLowerCase() === 'enquiry' || app.isEnquiry) {
        return false;
      }
      if (paidOnly) return isPaid1499App(app);
      if (regularOnly) return !isPaid1499App(app);
      return true;
    });
  }, [applications, paidOnly, regularOnly]);

  // Quick Date Counts
  const dateCounts = useMemo(() => {
    const counts = { all: validApplications.length, today: 0, yesterday: 0, last7: 0 };
    validApplications.forEach((app) => {
      const cat = getDateCategory(app.appliedAt || app.createdAt);
      if (cat === 'today') counts.today++;
      if (cat === 'yesterday') counts.yesterday++;
      if (cat === 'last7' || cat === 'today' || cat === 'yesterday') counts.last7++;
    });
    return counts;
  }, [validApplications]);

  // Filtered applications
  const filteredApplications = useMemo(() => {
    return validApplications.filter((app) => {
      // 1. Date filter
      if (dateFilter === 'today' && getDateCategory(app.appliedAt || app.createdAt) !== 'today') return false;
      if (dateFilter === 'yesterday' && getDateCategory(app.appliedAt || app.createdAt) !== 'yesterday') return false;
      if (dateFilter === 'last7') {
        const cat = getDateCategory(app.appliedAt || app.createdAt);
        if (cat !== 'today' && cat !== 'yesterday' && cat !== 'last7') return false;
      }

      // 2. Status filter
      if (statusFilter && statusFilter.toLowerCase() !== 'all') {
        const s = String(app.status || '').toLowerCase().trim();
        const f = statusFilter.toLowerCase().trim();
        if (f === 'selected') {
          if (!isApplicationSelected(app)) return false;
        } else if (f === 'closed') {
          if (!isApplicationClosed(app)) return false;
        } else if (f === 'document submission' || f === 'document submitted' || f === 'document') {
          if (!isApplicationDocumentSubmitted(app)) return false;
        } else if (DOCUMENT_STAGE_STATUSES.some((st) => st.toLowerCase() === f)) {
          if (!matchesDocumentStage(app.status, f)) return false;
        } else if (s !== f && !s.includes(f)) {
          return false;
        }
      }

      // 3. Search query
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase().trim();
        const candidateName = String(app.candidateName || app.candidateDetails?.name || '').toLowerCase();
        const mobile = String(app.candidateMobile || app.candidateDetails?.mobile || app.candidateDetails?.phone || '').toLowerCase();
        const email = String(app.candidateEmail || app.candidateDetails?.email || '').toLowerCase();
        const appId = String(app.applicationNumber || app.id || app._id || '').toLowerCase();
        const jobTitle = String(app.jobTitle || '').toLowerCase();
        const company = String(app.companyName || '').toLowerCase();

        return (
          candidateName.includes(q) ||
          mobile.includes(q) ||
          email.includes(q) ||
          appId.includes(q) ||
          jobTitle.includes(q) ||
          company.includes(q)
        );
      }

      return true;
    });
  }, [validApplications, dateFilter, statusFilter, searchTerm]);

  // Render Header
  const renderListHeader = () => (
    <View style={styles.headerWrapper}>
      {/* 1. Header Title & Count */}
      <View style={styles.topHeader}>
        <View style={styles.titleRow}>
          <Text style={styles.screenTitle}>
            {paidOnly ? '💳 Paid Applied (₹1,499)' : 'My Candidate Applications'}
          </Text>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{filteredApplications.length}</Text>
          </View>
        </View>
      </View>

      {/* 2. Quick Date Tabs (All, Today, Yesterday, Last 7D) */}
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
      </ScrollView>

      {/* 3. Search Bar moved outside FlatList to prevent keyboard dismissal */}

      {/* 4. Dropdown Filter: Status */}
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
    </View>
  );

  // Render Candidate Application Card
  const renderItem = ({ item: app }) => {
    const cardBg = getBankCardBg(app.companyName);
    const bankName = getNormalizedBankName(app.companyName);
    const candidateName = app.candidateName || app.candidateDetails?.name || 'Candidate';
    const appNumber = app.applicationNumber || `#APP-${String(app.id || app._id).slice(-6)}`;
    const candidateMobile = app.candidateMobile || app.candidateDetails?.mobile || app.candidateDetails?.phone;
    const candidateEmail = app.candidateEmail || app.candidateDetails?.email;
    const candidateDob = app.candidateDOB || app.candidateDob || app.dob || app.candidateDetails?.dob || app.candidateDetails?.qualification || app.candidateQualification;
    const candidateLocation = app.candidateLocation || app.candidateDetails?.location || app.candidateDetails?.city;
    const candidateExp = app.candidateExperience || app.candidateDetails?.experience || 'Fresher';
    const paymentAmt = Number(app.paymentAmount) || 49;
    const isSalaryHrMode = currentUser?.role !== 'agent' && (propIsSalaryHr || (stats?.hrPayType || currentUser?.hrPayType) === 'salary');
    const incentiveAmt = isSalaryHrMode ? 0 : (Number(currentUser?.role === 'agent' ? app.agentIncentiveAmount : app.incentiveAmount) || 0);
    const isSelfReferral =
      String(app.referredBy || '').toLowerCase() === String(referralCode || '').toLowerCase();
    const isPartnerApp = Boolean(!isSelfReferral && (app.partnerName || (app.referredBy && String(app.referredBy).toUpperCase().startsWith('AG-'))));
    const referrerLabel = isSelfReferral
      ? (currentUser?.name || 'You')
      : (app.partnerName || app.referringHrName || `Partner (${app.referredBy || '-'})`);

    const formattedDate = app.appliedAt
      ? new Date(app.appliedAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
      : 'Recent';

    const formattedTime = app.appliedAt
      ? new Date(app.appliedAt).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })
      : '';

    return (
      <View style={[styles.candidateCard, { backgroundColor: cardBg }]}>
        <View style={styles.cardGlowCircle} />

        {/* 1. Top Row: Candidate Name + Bank Badge + Status Badge */}
        <View style={styles.cardHeaderRow}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={styles.cardCandidateName}>{candidateName}</Text>
            <View style={styles.cardRoleRow}>
              <Text style={styles.cardJobTitle} numberOfLines={2}>
                {app.jobTitle || 'Role'}
              </Text>
              <View style={styles.cardBankBadge}>
                <Text style={styles.cardBankBadgeText}>🏛️ {bankName}</Text>
              </View>
              {app.programTitle ? (
                <View style={styles.cardBankBadge}>
                  <Text style={styles.cardBankBadgeText}>🎓 {app.programTitle}</Text>
                </View>
              ) : null}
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
            {(app.followUpAssignedName || app.followUpStatus) && (
              <View style={[styles.cardBankBadge, { marginTop: 4, backgroundColor: 'rgba(59, 130, 246, 0.25)' }]}>
                <Text style={[styles.cardBankBadgeText, { fontSize: 10 }]}>🎧 {app.followUpAssignedName || 'Follow-up'}: {app.followUpStatus || 'Assigned'}</Text>
              </View>
            )}
            {app.hasMultipleHrApplications && (() => {
              const amIOwner = app.isOwnerHr !== undefined
                ? Boolean(app.isOwnerHr)
                : (String(app.ownerHrId || '') === String(currentUser?.id || '') || (app.ownerHrCode && String(app.ownerHrCode).toLowerCase() === String(referralCode || '').toLowerCase()));
              return (
                <View
                  style={[
                    styles.cardBankBadge,
                    {
                      marginTop: 4,
                      backgroundColor: amIOwner ? '#ecfdf5' : '#fef3c7',
                      borderWidth: 1,
                      borderColor: amIOwner ? '#6ee7b7' : '#fcd34d',
                    },
                  ]}
                >
                  <Text style={[styles.cardBankBadgeText, { fontSize: 10, color: amIOwner ? '#047857' : '#92400e', fontWeight: '800' }]}>
                    {amIOwner ? '👑 This Candidate Owner is You' : `🔒 Owner: ${app.ownerHrName || app.ownerHrCode}`}
                  </Text>
                </View>
              );
            })()}
          </View>
        </View>

        {/* 2. Meta Line */}
        <View style={styles.cardMetaRow}>
          <Text style={styles.cardJobNumber}>#{appNumber}</Text>
          <Text style={styles.cardDateTime}>
            {formattedDate} {formattedTime ? `• 🕒 ${formattedTime}` : ''}
          </Text>
        </View>

        {/* 3. Detail Tag Grid */}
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

        {/* 4. HR + Fee & Incentive Bar (same as Admin) */}
        <View style={styles.cardHrFeeBar}>
          <View style={[styles.feeWrap, { flexShrink: 1 }]}>
            <Text style={styles.feeLabel}>{isPartnerApp ? 'Partner: ' : 'HR: '}</Text>
            <Text style={styles.hrNameText} numberOfLines={1}>{referrerLabel}</Text>
          </View>
          <View style={styles.feeWrap}>
            <Text style={styles.feeLabel}>Fee: </Text>
            <Text style={styles.feeValue}>₹{paymentAmt}</Text>
            {!isSalaryHrMode && incentiveAmt > 0 ? (
              <Text style={styles.feeIncentive}>  (Inc: ₹{incentiveAmt})</Text>
            ) : null}
          </View>
        </View>

        {/* 5. Action Buttons */}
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

          {(() => {
            const candOffer = extractOffer(app);
            if (!candOffer || !candOffer.url) return null;
            return (
              <TouchableOpacity
                style={[styles.updateStatusBtn, { backgroundColor: '#ecfdf5', borderColor: '#86efac', borderWidth: 1 }]}
                onPress={() => Linking.openURL(candOffer.url)}
                activeOpacity={0.8}
              >
                <Text style={[styles.updateStatusBtnText, { color: '#047857', fontWeight: '800' }]}>📄 Offer Letter ✓</Text>
              </TouchableOpacity>
            );
          })()}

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
        </View>
      </View>
    );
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
      {/* Fixed Search Bar outside FlatList so keyboard never dismisses on re-render */}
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
        data={filteredApplications}
        renderItem={renderItem}
        keyExtractor={(item) => String(item.id || item._id)}
        ListHeaderComponent={renderListHeader}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📂</Text>
            <Text style={styles.emptyTitle}>No Applications Found</Text>
            <Text style={styles.emptySub}>
              Applications referred by you will appear here live.
            </Text>
          </View>
        }
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews={true}
      />

      {/* Status Picker Modal */}
      <Modal visible={statusPickerVisible} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setStatusPickerVisible(false)}
        >
          <View style={styles.pickerModalContent}>
            <Text style={styles.pickerTitle}>Filter by Status</Text>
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
    fontSize: 20,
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

  // Dropdown Button
  dropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dropdownBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  dropdownChevron: {
    fontSize: 12,
    color: '#64748b',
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

  // Fee Bar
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
    fontSize: 12,
    fontWeight: '800',
    color: '#bbf7d0',
  },
  hrNameText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
    flexShrink: 1,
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

  // Modal Overlay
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
});
