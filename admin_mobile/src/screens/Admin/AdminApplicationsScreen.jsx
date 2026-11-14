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
} from 'react-native';
import StatusBadge from '../../components/common/StatusBadge';
import UpdateStatusModal from '../../components/modals/UpdateStatusModal';
import ChangeJobModal from '../../components/modals/ChangeJobModal';
import ScheduleInterviewModal from '../../components/modals/ScheduleInterviewModal';
import ManualApplicationModal from '../../components/modals/ManualApplicationModal';
import applicationService from '../../services/applicationService';
import hrService from '../../services/hrService';
import jobService from '../../services/jobService';
import apiClient from '../../services/api';

const STATUS_OPTIONS = [
  'All',
  'Applied',
  'Processing',
  'Under Review',
  'Shortlisted',
  'HR Screening',
  'Interview Scheduled',
  'Document Submission',
  'Selected',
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
  const [branchFilter, setBranchFilter] = useState('all'); // 'all' | 'krishnagiri' | 'bengaluru'

  // Modals
  const [statusPickerVisible, setStatusPickerVisible] = useState(false);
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
        applicationService.getAllApplications({ limit: 500 }),
        jobService.getJobs({ limit: 100 }).catch(() => ({ jobs: [] })),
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

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  // Valid applications
  const validApplications = useMemo(() => {
    return applications.filter(
      (app) => app.status !== 'Payment Pending' && app.status !== 'unpaid'
    );
  }, [applications]);

  // Date counts for quick tabs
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

  // Branch counts for location filter pills
  const branchCounts = useMemo(() => {
    let krishnagiri = 0;
    let bengaluru = 0;
    validApplications.forEach((app) => {
      const candLoc = String(app.candidateLocation || app.location || app.candidateDetails?.location || app.candidateDetails?.city || '').toLowerCase();
      const refCode = String(app.referredBy || '').toLowerCase();
      const hr = (hrs || []).find((h) => String(h.referralCode || '').toLowerCase() === refCode);
      const hrBranch = String(hr?.branch || '').toLowerCase();

      if (candLoc.includes('krishnagiri') || hrBranch.includes('krishnagiri')) krishnagiri++;
      if (candLoc.includes('bangalore') || candLoc.includes('bengaluru') || hrBranch.includes('bangalore') || hrBranch.includes('bengaluru')) bengaluru++;
    });
    return { all: validApplications.length, krishnagiri, bengaluru };
  }, [validApplications, hrs]);

  // Filtered applications
  const filteredApplications = useMemo(() => {
    return validApplications.filter((app) => {
      // 0. Branch / Location filter (Krishnagiri / Bengaluru / All)
      if (branchFilter === 'krishnagiri') {
        const candLoc = String(app.candidateLocation || app.location || app.candidateDetails?.location || app.candidateDetails?.city || '').toLowerCase();
        const refCode = String(app.referredBy || '').toLowerCase();
        const hr = (hrs || []).find((h) => String(h.referralCode || '').toLowerCase() === refCode);
        const hrBranch = String(hr?.branch || '').toLowerCase();
        if (!candLoc.includes('krishnagiri') && !hrBranch.includes('krishnagiri')) return false;
      } else if (branchFilter === 'bengaluru') {
        const candLoc = String(app.candidateLocation || app.location || app.candidateDetails?.location || app.candidateDetails?.city || '').toLowerCase();
        const refCode = String(app.referredBy || '').toLowerCase();
        const hr = (hrs || []).find((h) => String(h.referralCode || '').toLowerCase() === refCode);
        const hrBranch = String(hr?.branch || '').toLowerCase();
        if (!candLoc.includes('bangalore') && !candLoc.includes('bengaluru') && !hrBranch.includes('bangalore') && !hrBranch.includes('bengaluru')) return false;
      }

      // 1. Date filter
      if (dateFilter === 'today' && getDateCategory(app.appliedAt || app.createdAt) !== 'today') return false;
      if (dateFilter === 'yesterday' && getDateCategory(app.appliedAt || app.createdAt) !== 'yesterday') return false;
      if (dateFilter === 'last7') {
        const cat = getDateCategory(app.appliedAt || app.createdAt);
        if (cat !== 'today' && cat !== 'yesterday' && cat !== 'last7') return false;
      }

      // 2. Status filter (matching Web categorization exactly)
      if (statusFilter && statusFilter.toLowerCase() !== 'all') {
        const s = String(app.status || '').toLowerCase().trim();
        const f = statusFilter.toLowerCase().trim();
        if (f === 'processing') {
          const procStatuses = ['applied', 'shortlisted', 'follow up', 'under review', 'hr screening', 'processing', 'pending'];
          if (!procStatuses.includes(s) || s.includes('interview') || s.includes('document')) return false;
        } else if (f === 'selected') {
          const selStatuses = ['selected', 'converted'];
          if (!selStatuses.includes(s)) return false;
        } else if (f === 'document submission' || f === 'document') {
          const TERMINAL = ['rejected', 'not interested', 'cancelled', 'selected', 'closed', 'joined', 'joined manipal', 'converted', 'hired', 'enrollment'];
          if (TERMINAL.includes(s) || s.includes('reject') || s.includes('select') || s.includes('close') || s.includes('join')) return false;
          const isDoc = ['document submission', 'document submitted', 'documents submitted', 'documents submission', 'document verification'].includes(s) || s.includes('document');
          if (!isDoc) return false;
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
  }, [validApplications, dateFilter, statusFilter, hrFilter, searchTerm]);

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
            style={styles.addBtn}
            onPress={() => setManualModalVisible(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.addBtnIcon}>➕</Text>
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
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
    const isPartner = Boolean(agObj || app.isPartnerReferral || app.partnerName);
    const displayLabel = !app.referredBy || app.referredBy === 'Direct' ? '' : (isPartner ? 'Partner: ' : 'HR: ');
    const hrName = hrObj ? hrObj.name : (agObj ? agObj.name : (app.partnerName || app.referringHrName || app.hrName || app.referredBy || 'Direct'));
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

          <View style={styles.cardStatusBadge}>
            <Text style={styles.cardStatusBadgeDot}>●</Text>
            <Text style={styles.cardStatusBadgeText}>{app.status || 'Applied'}</Text>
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
            style={styles.hrRefWrap}
            onPress={() => handleOpenReassignModal(app)}
            activeOpacity={0.7}
          >
            <Text style={styles.hrRefLabel}>{displayLabel}</Text>
            <Text style={styles.hrRefName}>{hrName}</Text>
            <Text style={styles.hrRefEditIcon}> ✎</Text>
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

      {/* Location / Branch Filter Pills (All, Krishnagiri, Bengaluru) */}
      <View style={styles.branchTabsRow}>
        <TouchableOpacity
          style={[styles.branchTab, branchFilter === 'all' && styles.branchTabActiveAll]}
          onPress={() => setBranchFilter('all')}
          activeOpacity={0.7}
        >
          <Text style={[styles.branchTabText, branchFilter === 'all' && styles.branchTabTextActive]}>
            All ({branchCounts.all})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.branchTab, branchFilter === 'krishnagiri' && styles.branchTabActiveKrishnagiri]}
          onPress={() => setBranchFilter('krishnagiri')}
          activeOpacity={0.7}
        >
          <Text style={[styles.branchTabText, branchFilter === 'krishnagiri' && styles.branchTabTextActive]}>
            📍 Krishnagiri ({branchCounts.krishnagiri})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.branchTab, branchFilter === 'bengaluru' && styles.branchTabActiveBengaluru]}
          onPress={() => setBranchFilter('bengaluru')}
          activeOpacity={0.7}
        >
          <Text style={[styles.branchTabText, branchFilter === 'bengaluru' && styles.branchTabTextActive]}>
            📍 Bengaluru ({branchCounts.bengaluru})
          </Text>
        </TouchableOpacity>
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
              Try changing the date filter, status, or search query.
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

  // Location / Branch Filter Pills
  branchTabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
    flexWrap: 'wrap',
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
  branchTabActiveKrishnagiri: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  branchTabActiveBengaluru: {
    backgroundColor: '#7c3aed',
    borderColor: '#7c3aed',
  },
  branchTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  branchTabTextActive: {
    color: '#ffffff',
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
});
