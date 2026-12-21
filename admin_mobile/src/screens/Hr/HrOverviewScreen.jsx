import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Linking,
  Share,
  Modal,
  ScrollView,
  Image,
} from 'react-native';
import StatusBadge from '../../components/common/StatusBadge';
import HrProfileSpotlightCarousel from '../../components/common/HrProfileSpotlightCarousel';
import HrAdvertisementBanner from '../../components/common/HrAdvertisementBanner';
import LastWeekTopPerformersCard from '../../components/common/LastWeekTopPerformersCard';
import QuickAttendanceBar from '../../components/common/QuickAttendanceBar';
import UpdateStatusModal from '../../components/modals/UpdateStatusModal';
import ScheduleInterviewModal from '../../components/modals/ScheduleInterviewModal';
import hrService from '../../services/hrService';
import jobService from '../../services/jobService';
import applicationService from '../../services/applicationService';
import apiClient from '../../services/api';
import {
  computeHrLeaderboardStats,
  LEADERBOARD_DATE_FILTERS,
  filterApplicationsByDate,
  filterSelectedApplicationsByDate,
  filterClosedApplicationsByDate,
  getRecentMonthOptions,
  getActiveDateRangeSubtext,
  computeBranchLeaderboardStats,
  filterApplicationsByProcess,
  isTrainingProcessApp,
  isApplicationSelected,
  isApplicationClosed,
} from '../../constants/leaderboardHelper';

const avatarGradients = [
  { bg: '#FF6B6B', cardBg: '#fff5f5' },
  { bg: '#4FACFE', cardBg: '#f0f9ff' },
  { bg: '#43E97B', cardBg: '#f0fdf4' },
  { bg: '#FA709A', cardBg: '#fdf2f8' },
  { bg: '#667EEA', cardBg: '#eef2ff' },
  { bg: '#F77062', cardBg: '#fff1f2' },
];

const getMonToSatWeekRange = (dateInput = new Date()) => {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return { label: '', shortLabel: '' };
  const day = d.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(d);
  mon.setDate(d.getDate() + diffToMon);
  const sat = new Date(mon);
  sat.setDate(mon.getDate() + 5);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmt = (dt) => `${String(dt.getDate()).padStart(2, '0')} ${months[dt.getMonth()]}`;
  const shortLabel = `${fmt(mon)} - ${fmt(sat)}`;
  return { label: `${shortLabel} ${sat.getFullYear()}`, shortLabel };
};

export default function HrOverviewScreen({
  currentUser,
  onNavigateTab,
  isSalaryHr: propIsSalaryHr = false,
  hrCallRequests: propCallRequests = null,
  onResolveCallRequest = null,
  onRefreshCallRequests = null,
}) {
  const [stats, setStats] = useState(null);
  const [jobsList, setJobsList] = useState([]);
  const [leaderboardHrs, setLeaderboardHrs] = useState([]);
  const [branchManagers, setBranchManagers] = useState([]);
  const [leaderboardAgents, setLeaderboardAgents] = useState([]);
  const [allApps, setAllApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [localCallRequests, setLocalCallRequests] = useState([]);
  const [resolvingCallReqId, setResolvingCallReqId] = useState('');
  const [showTlHistory, setShowTlHistory] = useState(false);
  const [showTlHistoryModal, setShowTlHistoryModal] = useState(false);
  const [tlHistoryBranchFilter, setTlHistoryBranchFilter] = useState('all');
  const [globalTlHistory, setGlobalTlHistory] = useState([]);

  // Modals for HR Actions
  const [selectedApp, setSelectedApp] = useState(null);
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [interviewModalVisible, setInterviewModalVisible] = useState(false);

  const referralCode = currentUser?.referralCode || stats?.referralCode || 'HR-27394';
  const mobileReferralUrl =
    stats?.mobileReferralUrl ||
    currentUser?.mobileReferralUrl ||
    `https://jobs.forgeindiaconnect.in?m.ref=${referralCode}`;
  const webReferralUrl =
    stats?.webReferralUrl ||
    currentUser?.webReferralUrl ||
    `https://jobs.forgeindiaconnect.in?ref=${referralCode}`;

  const loadLeaderboard = useCallback(async () => {
    try {
      if (currentUser?.role === 'agent') {
        const [agentsRes, appsRes] = await Promise.all([
          apiClient.get('/api/users/agents/all').catch(() => ({ data: [] })),
          applicationService.getApplications ? applicationService.getApplications() : Promise.resolve([])
        ]);
        const agentsList = Array.isArray(agentsRes.data) ? agentsRes.data : (Array.isArray(agentsRes) ? agentsRes : []);
        setLeaderboardAgents(agentsList);
        setAllApps(Array.isArray(appsRes) ? appsRes : (appsRes?.data || []));
      } else {
        const wfhMode = currentUser?.role === 'wfh_hr';
        const [hrRes, appsRes, tlHistRes, bmRes] = await Promise.all([
          hrService.getHrs ? hrService.getHrs() : Promise.resolve([]),
          applicationService.getApplications ? applicationService.getApplications() : Promise.resolve([]),
          wfhMode ? Promise.resolve({ data: [] }) : apiClient.get('/api/users/tl-history').catch(() => ({ data: [] })),
          wfhMode ? Promise.resolve({ data: [] }) : apiClient.get('/api/users/branch-managers').catch(() => ({ data: [] }))
        ]);
        const rawHrs = Array.isArray(hrRes) ? hrRes : (hrRes?.data || []);
        const scopedHrs = wfhMode ? rawHrs.filter(h => h.role === 'wfh_hr') : rawHrs;
        setLeaderboardHrs(scopedHrs);
        const rawApps = Array.isArray(appsRes) ? appsRes : (appsRes?.data || []);
        if (wfhMode) {
          const wfhCodes = new Set(
            [...scopedHrs, currentUser]
              .map(u => String(u?.referralCode || '').toLowerCase().trim())
              .filter(Boolean)
          );
          setAllApps(rawApps.filter(app => wfhCodes.has(String(app?.referredBy || '').toLowerCase().trim())));
        } else {
          setAllApps(rawApps);
        }
        const tlHistArr = Array.isArray(tlHistRes?.data) ? tlHistRes.data : (Array.isArray(tlHistRes) ? tlHistRes : []);
        if (!wfhMode && tlHistArr.length > 0) setGlobalTlHistory(tlHistArr);
        const bmArr = Array.isArray(bmRes?.data) ? bmRes.data : (Array.isArray(bmRes) ? bmRes : []);
        setBranchManagers(wfhMode ? [] : bmArr);
      }
    } catch (e) {
      console.log('Leaderboard load:', e.message);
    }
  }, [currentUser]);

  const effectiveCallRequests = useMemo(
    () => (Array.isArray(propCallRequests) ? propCallRequests : localCallRequests),
    [propCallRequests, localCallRequests]
  );

  const pendingCallRequests = useMemo(
    () => effectiveCallRequests.filter((r) => r.status === 'Pending'),
    [effectiveCallRequests]
  );

  const fetchCallRequestsLocal = useCallback(async () => {
    if (onRefreshCallRequests) {
      onRefreshCallRequests();
    }
    if (!currentUser?.id && !currentUser?.referralCode) return;
    try {
      const qs = new URLSearchParams();
      if (currentUser?.id || currentUser?._id) qs.set('hrId', currentUser.id || currentUser._id);
      if (currentUser?.referralCode) qs.set('referralCode', currentUser.referralCode);
      const res = await apiClient.get(`/api/applications/call-requests?${qs.toString()}`);
      const list = Array.isArray(res?.data?.callRequests) ? res.data.callRequests : [];
      setLocalCallRequests(list);
    } catch {}
  }, [currentUser, onRefreshCallRequests]);

  const handleResolveCallReq = async (reqId) => {
    if (!reqId) return;
    setResolvingCallReqId(reqId);
    try {
      if (onResolveCallRequest) {
        await onResolveCallRequest(reqId);
      } else {
        const res = await apiClient.put(`/api/applications/call-requests/${encodeURIComponent(reqId)}/resolve`, {
          resolvedBy: currentUser?.name || currentUser?.referralCode || 'HR',
        });
        const updated = res?.data?.callRequest || { status: 'Called' };
        setLocalCallRequests((prev) =>
          prev.map((item) => (item.id === reqId ? { ...item, ...updated } : item))
        );
      }
    } catch {} finally {
      setResolvingCallReqId('');
    }
  };

  const loadData = useCallback(async () => {
    loadLeaderboard();
    fetchCallRequestsLocal();
    try {
      const [dashData, jobsData] = await Promise.all([
        referralCode ? hrService.getHrDashboard(referralCode) : Promise.resolve(null),
        jobService.getJobs().catch(() => []),
      ]);
      if (dashData) setStats(dashData);
      if (Array.isArray(jobsData)) setJobsList(jobsData);
    } catch (err) {
      console.error('Error fetching HR overview data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [referralCode, fetchCallRequestsLocal]);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, [loadData]);

  const isPartner = currentUser?.role === 'agent';
  const isWfhUser = currentUser?.role === 'wfh_hr';
  const isSalaryHr = !isPartner && (propIsSalaryHr || (stats?.hrPayType || currentUser?.hrPayType) === 'salary');

  // Leaderboard Date Filter State
  const [leaderboardDateFilter, setLeaderboardDateFilter] = useState('today');
  const [leaderboardProcessFilter, setLeaderboardProcessFilter] = useState('all'); // 'all' | 'regular' | 'training'
  const [leaderboardCustomMonth, setLeaderboardCustomMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  const dateFilteredLeaderboardApps = useMemo(() => {
    return filterApplicationsByDate(allApps, leaderboardDateFilter, leaderboardCustomMonth);
  }, [allApps, leaderboardDateFilter, leaderboardCustomMonth]);

  const dateValidApps = useMemo(() => {
    return dateFilteredLeaderboardApps.filter((a) => {
      const s = String(a?.status || '').toLowerCase().trim();
      return s !== 'payment pending' && s !== 'unpaid' && s !== 'enquiry' && !a?.isEnquiry;
    });
  }, [dateFilteredLeaderboardApps]);

  const lbRegularCount = useMemo(() => {
    return dateValidApps.filter((a) => !isTrainingProcessApp(a)).length;
  }, [dateValidApps]);

  const lbTrainingCount = useMemo(() => {
    return dateValidApps.filter((a) => isTrainingProcessApp(a)).length;
  }, [dateValidApps]);

  const filteredLeaderboardApps = useMemo(() => {
    return filterApplicationsByProcess(dateFilteredLeaderboardApps, leaderboardProcessFilter);
  }, [dateFilteredLeaderboardApps, leaderboardProcessFilter]);

  const filteredSelectedApps = useMemo(() => {
    const byDate = filterSelectedApplicationsByDate(allApps, leaderboardDateFilter, leaderboardCustomMonth);
    return filterApplicationsByProcess(byDate, leaderboardProcessFilter);
  }, [allApps, leaderboardDateFilter, leaderboardCustomMonth, leaderboardProcessFilter]);

  const filteredClosedApps = useMemo(() => {
    const byDate = filterClosedApplicationsByDate(allApps, leaderboardDateFilter, leaderboardCustomMonth);
    return filterApplicationsByProcess(byDate, leaderboardProcessFilter);
  }, [allApps, leaderboardDateFilter, leaderboardCustomMonth, leaderboardProcessFilter]);

  const hrStatsList = useMemo(() => {
    if (isPartner) return []; // Partners don't need HR leaderboard data
    const list = leaderboardHrs.length > 0 ? leaderboardHrs : (currentUser ? [currentUser] : []);
    const cleanList = list.filter(h => h.name !== '__FOLLOW_UP_HR_MARKER__' && !String(h.email || '').startsWith('fu_'));
    const base = computeHrLeaderboardStats(cleanList, filteredLeaderboardApps, filteredClosedApps);
    const selStats = computeHrLeaderboardStats(cleanList, filteredLeaderboardApps, filteredSelectedApps);
    const selMap = new Map(selStats.map((s) => [s.id || s.referralCode, s.totalSelected || 0]));
    return base.map((b) => ({ ...b, totalSelected: selMap.get(b.id || b.referralCode) ?? 0 }));
  }, [leaderboardHrs, filteredLeaderboardApps, filteredClosedApps, filteredSelectedApps, currentUser, isPartner]);

  const hrTopSourcers = useMemo(() => {
    return [...hrStatsList].sort((a, b) => b.totalSourced - a.totalSourced);
  }, [hrStatsList]);

  const hrTopSelected = useMemo(() => {
    return [...hrStatsList].sort((a, b) => b.totalSelected - a.totalSelected);
  }, [hrStatsList]);

  const hrTopClosers = useMemo(() => {
    return [...hrStatsList].sort((a, b) => b.totalClosed - a.totalClosed);
  }, [hrStatsList]);

  const branchLeaderboardStats = useMemo(() => {
    const rawStats = computeBranchLeaderboardStats(leaderboardHrs, filteredLeaderboardApps, isWfhUser ? [] : branchManagers, filteredClosedApps);
    return isWfhUser ? rawStats.filter(b => b.hrCount > 0 || b.totalSourced > 0) : rawStats;
  }, [leaderboardHrs, filteredLeaderboardApps, branchManagers, filteredClosedApps, isWfhUser]);

  const tlLeaderboardStats = useMemo(() => {
    const tlMap = {};
    (hrStatsList || []).forEach(h => {
      if (!h.teamLeaderId && !h.teamLeaderName) return;
      const tlKey = h.teamLeaderId || h.teamLeaderName;
      const rawBranch = String(h.teamLeaderBranch || h.branch || '').trim();
      const normBranch = /bangalore|bengaluru/i.test(rawBranch)
        ? 'Bengaluru'
        : (/krishnagiri/i.test(rawBranch) ? 'Krishnagiri' : (rawBranch || 'Branch'));
      if (!tlMap[tlKey]) {
        const tn = String(h.teamLeaderName || '').toLowerCase().trim();
        const matchedHrForPhoto = tn ? (hrStatsList || []).find(x => {
          const xn = String(x.name || '').toLowerCase().trim();
          return x.profilePhoto && (xn === tn || xn.startsWith(tn + ' ') || tn.startsWith(xn + ' '));
        }) : null;
        tlMap[tlKey] = {
          id: tlKey,
          name: h.teamLeaderName || 'Team Leader',
          branch: normBranch,
          photo: h.teamLeaderPhoto || matchedHrForPhoto?.profilePhoto || '',
          showTlBadge: h.teamLeaderShowBadge !== false,
          showTopPerformerBadge: Boolean(h.teamLeaderTopPerformer),
          hrCount: 0,
          totalSourced: 0,
          totalClosed: 0,
          isMyTl: String(h.teamLeaderId || '') === String(currentUser?.teamLeaderId || '')
        };
      }
      if (String(h.referralCode || '').toLowerCase() === String(currentUser?.referralCode || '').toLowerCase()) {
        tlMap[tlKey].isMyTl = true;
      }
      tlMap[tlKey].hrCount += 1;
      tlMap[tlKey].totalSourced += Number(h.totalSourced || 0);
      tlMap[tlKey].totalClosed += Number(h.totalClosed || 0);
    });
    return Object.values(tlMap).sort((a, b) => b.totalSourced - a.totalSourced || b.hrCount - a.hrCount);
  }, [hrStatsList, currentUser]);

  const activeRangeSubtext = useMemo(() => {
    return getActiveDateRangeSubtext(leaderboardDateFilter, leaderboardCustomMonth);
  }, [leaderboardDateFilter, leaderboardCustomMonth]);

  const monthOptions = useMemo(() => getRecentMonthOptions(12), []);

  const partnerStatsList = useMemo(() => {
    if (!isPartner) return [];
    const validApps = (filteredLeaderboardApps || []).filter(app => {
      const s = String(app.status || '').toLowerCase().trim();
      return s !== 'payment pending' && s !== 'unpaid';
    });
    const validSelectedApps = (filteredSelectedApps || []).filter(app => {
      const s = String(app.status || '').toLowerCase().trim();
      return s !== 'payment pending' && s !== 'unpaid';
    });
    const validClosedApps = (filteredClosedApps || []).filter(app => {
      const s = String(app.status || '').toLowerCase().trim();
      return s !== 'payment pending' && s !== 'unpaid';
    });
    const list = leaderboardAgents.length > 0 ? leaderboardAgents : (currentUser ? [currentUser] : []);
    return list.map(agent => {
      const code = String(agent.referralCode || '').toLowerCase().trim();
      const agentApps = validApps.filter(app => {
        const ref = String(app.referredBy || '').toLowerCase().trim();
        const candRef = String(app.candidateDetails?.referredBy || '').toLowerCase().trim();
        return code && (ref === code || candRef === code);
      });
      const agentSelectedApps = validSelectedApps.filter(app => {
        const ref = String(app.referredBy || '').toLowerCase().trim();
        const candRef = String(app.candidateDetails?.referredBy || '').toLowerCase().trim();
        return code && (ref === code || candRef === code);
      });
      const agentClosedApps = validClosedApps.filter(app => {
        const ref = String(app.referredBy || '').toLowerCase().trim();
        const candRef = String(app.candidateDetails?.referredBy || '').toLowerCase().trim();
        return code && (ref === code || candRef === code);
      });
      const selectedApps = agentSelectedApps.filter(isApplicationSelected);
      const closedApps = agentClosedApps.filter(isApplicationClosed);
      return {
        ...agent,
        name: agent.name || 'Partner Executive',
        totalSourced: agentApps.length,
        totalSelected: selectedApps.length,
        totalClosed: closedApps.length
      };
    });
  }, [isPartner, leaderboardAgents, filteredLeaderboardApps, filteredSelectedApps, filteredClosedApps, currentUser]);

  const partnerTopSourcers = useMemo(() => {
    return [...partnerStatsList].sort((a, b) => b.totalSourced - a.totalSourced);
  }, [partnerStatsList]);

  const partnerTopSelected = useMemo(() => {
    return [...partnerStatsList].sort((a, b) => b.totalSelected - a.totalSelected);
  }, [partnerStatsList]);

  const partnerTopClosers = useMemo(() => {
    return [...partnerStatsList].sort((a, b) => b.totalClosed - a.totalClosed);
  }, [partnerStatsList]);

  const activeTopSourcers = isPartner ? partnerTopSourcers : hrTopSourcers;
  const activeTopSelected = isPartner ? partnerTopSelected : hrTopSelected;
  const activeTopClosers = isPartner ? partnerTopClosers : hrTopClosers;
  const entityLabel = isPartner ? 'Partners' : isWfhUser ? 'WFH HRs' : 'HRs';

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const applications = useMemo(() => stats?.applications || [], [stats]);

  // Share handlers using mobileReferralUrl (?m.ref=)
  const handleCopyLink = () => {
    Share.share({
      message: `Join Forge India Connect job portal via my referral link: ${mobileReferralUrl}`,
    });
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleShareWhatsApp = () => {
    const text = `Hey! Check out these amazing job openings at Forge India Connect: ${mobileReferralUrl}`;
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`).catch(() => {
      Share.share({ message: text });
    });
  };

  const handleUpdateStatusSuccess = async (appId, newStatus, adminNotes, extra) => {
    await applicationService.updateApplicationStatus(appId, newStatus, adminNotes, null, extra);
    loadData();
  };

  // 8 Metric calculations matching website
  const linkClicks = stats?.linkClicks || 0;
  const candidatesApplied = stats?.totalApplications || applications.length || 0;

  const processingCount = useMemo(
    () =>
      applications.filter(
        (a) => !a.status || ['Applied', 'Shortlisted', 'Follow up'].includes(a.status)
      ).length,
    [applications]
  );

  const interviewsCount = useMemo(
    () => applications.filter((a) => a.status === 'Interview Scheduled').length,
    [applications]
  );

  const selectedCount = useMemo(
    () => applications.filter(isApplicationSelected).length,
    [applications]
  );

  const closedCount = useMemo(
    () => applications.filter(isApplicationClosed).length,
    [applications]
  );

  const rejectedCount = useMemo(
    () =>
      applications.filter((a) =>
        ['Rejected', 'Not Interested'].includes(a.status)
      ).length,
    [applications]
  );

  // Incentive calculation logic matching website bundle DA
  const { totalIncentiveAmount, upcomingIncentiveAmount, upcomingCount } = useMemo(() => {
    if (isSalaryHr) {
      return { totalIncentiveAmount: 0, upcomingIncentiveAmount: 0, upcomingCount: 0 };
    }
    let totalIncentive = 0;
    let upcomingIncentive = 0;
    let upCount = 0;

    if (applications.length > 0) {
      applications.forEach((app) => {
        let incentive =
          currentUser?.role === 'agent' ? app.agentIncentiveAmount : app.incentiveAmount;
        if (!Number(incentive) && jobsList.length > 0) {
          let job = jobsList.find((j) => j.id === app.jobId);
          if (!job) {
            job = jobsList.find(
              (j) =>
                (j.title || '').trim().toLowerCase() === (app.jobTitle || '').trim().toLowerCase() &&
                (j.companyName || '').trim().toLowerCase() === (app.companyName || '').trim().toLowerCase()
            );
          }
          if (job) {
            const isPaid = Number(app.paymentAmount) >= 1499 || job.isFicFlow;
            incentive = isPaid
              ? Number(job.hrIncentivePaid) || 0
              : Number(job.hrIncentiveFree) || 0;
          }
        }
        const val = Number(incentive) || 0;
        const isSelected = ['Selected', 'Converted', 'Hired'].includes(app.status);
        const isRejected = ['Rejected', 'Not Interested'].includes(app.status);

        if (isSelected) {
          totalIncentive += val;
        } else if (!isRejected) {
          upcomingIncentive += val;
          upCount += 1;
        }
      });
    }
    return {
      totalIncentiveAmount: totalIncentive,
      upcomingIncentiveAmount: upcomingIncentive,
      upcomingCount: upCount,
    };
  }, [applications, jobsList, currentUser?.role, isSalaryHr]);

  // Recent 5 applicants (reversed order of creation)
  const recentApplicants = useMemo(
    () => [...applications].reverse().slice(0, 5),
    [applications]
  );

  // Recent notifications for the bell
  const recentNotifications = useMemo(() => {
    return applications.slice(0, 5).map((app) => ({
      id: app.id || app._id,
      text: `${app.candidateName} applied for ${app.jobTitle}!`,
      company: app.companyName,
      time: app.appliedAt
        ? new Date(app.appliedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : 'Just now',
    }));
  }, [applications]);

  return (
    <View style={styles.container}>
      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0f172a" />
          <Text style={styles.loadingText}>Loading HR Dashboard...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollContainer}
          contentContainerStyle={styles.contentContainer}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          showsVerticalScrollIndicator={false}
        >
          {/* 1. Welcome Header (Matching Website Screenshot) */}
          <View style={styles.welcomeRow}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.welcomeTitle}>
                Welcome, {currentUser?.name || 'Priyadharshini'}!
              </Text>
              <Text style={styles.welcomeSub}>{isPartner ? 'Here is your personal Partner Dashboard.' : 'Here is your personal HR Dashboard.'}</Text>
            </View>

            {/* Notification Bell with Red Badge */}
            <TouchableOpacity
              style={styles.bellBtn}
              onPress={() => setShowNotifications(true)}
              activeOpacity={0.7}
            >
              <Text style={styles.bellIcon}>🔔</Text>
              {(pendingCallRequests.length > 0 || recentNotifications.length > 0) && (
                <View style={styles.bellBadge}>
                  <Text style={styles.bellBadgeText}>
                    {Math.min(pendingCallRequests.length > 0 ? pendingCallRequests.length : recentNotifications.length, 99)}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Pending Candidate Call Requests Alert Card */}
          {pendingCallRequests.length > 0 && (
            <View
              style={{
                backgroundColor: '#fef2f2',
                borderWidth: 1.5,
                borderColor: '#fca5a5',
                borderRadius: 14,
                padding: 12,
                marginBottom: 12,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 }}>
                <Text style={{ fontSize: 18 }}>📞</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#991b1b' }}>
                    Candidate Call Requests ({pendingCallRequests.length} Pending)
                  </Text>
                  <Text style={{ fontSize: 11, color: '#b91c1c' }}>
                    Tap Call Now to speak with candidate & mark Called
                  </Text>
                </View>
              </View>

              {pendingCallRequests.map((req) => (
                <View
                  key={req.id}
                  style={{
                    backgroundColor: '#ffffff',
                    borderWidth: 1,
                    borderColor: '#fecaca',
                    borderRadius: 10,
                    padding: 10,
                    marginBottom: 8,
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#0f172a' }}>
                    {req.candidateName} {req.applicationNumber ? `(${req.applicationNumber})` : ''}
                  </Text>
                  <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                    {req.jobTitle}{req.companyName ? ` • ${req.companyName}` : ''}
                  </Text>
                  <Text style={{ fontSize: 11, color: '#64748b', marginTop: 2, marginBottom: 8 }}>
                    📱 {req.candidateMobile || 'N/A'} • {req.createdAt ? new Date(req.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {req.candidateMobile ? (
                      <TouchableOpacity
                        onPress={() => Linking.openURL(`tel:${req.candidateMobile}`)}
                        style={{ flex: 1, backgroundColor: '#2563eb', paddingVertical: 7, borderRadius: 8, alignItems: 'center' }}
                      >
                        <Text style={{ color: '#fff', fontSize: 11.5, fontWeight: '800' }}>📞 Call Now</Text>
                      </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity
                      onPress={() => handleResolveCallReq(req.id)}
                      disabled={resolvingCallReqId === req.id}
                      style={{
                        flex: 1,
                        backgroundColor: resolvingCallReqId === req.id ? '#94a3b8' : '#10b981',
                        paddingVertical: 7,
                        borderRadius: 8,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ color: '#fff', fontSize: 11.5, fontWeight: '800' }}>
                        {resolvingCallReqId === req.id ? 'Saving...' : '✅ Mark Called'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* 1.5 Quick Check-In / Check-Out / Break / Lunch Bar (Always Right at Top) */}
          {!isPartner && (
            <QuickAttendanceBar
              currentUser={currentUser}
              onOpenFullAttendance={() => onNavigateTab && onNavigateTab('attendance')}
            />
          )}

          {/* 1.6 Per-HR Branch Spotlight Carousel (Own Profile First, Then Branch Teammates) */}
          {!isPartner && (
            <>
              <HrAdvertisementBanner currentUser={currentUser} />
              <TouchableOpacity
                style={{
                  backgroundColor: '#0f172a',
                  borderRadius: 14,
                  paddingHorizontal: 14,
                  paddingVertical: 11,
                  marginBottom: 12,
                  borderWidth: 1,
                  borderColor: 'rgba(250, 204, 21, 0.4)',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
                onPress={() => onNavigateTab && onNavigateTab('this_month_target')}
                activeOpacity={0.85}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 }}>
                  <Text style={{ fontSize: 20 }}>🎯</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#fde047' }}>
                      This Month Target
                    </Text>
                    <Text style={{ fontSize: 11, color: '#cbd5e1', marginTop: 1 }} numberOfLines={1}>
                      Bank-wise, 24 Jobs &amp; Per-HR Monthly Targets
                    </Text>
                  </View>
                </View>
                <View style={{ backgroundColor: '#ea580c', paddingHorizontal: 11, paddingVertical: 7, borderRadius: 9 }}>
                  <Text style={{ color: '#fff', fontSize: 11.5, fontWeight: '800' }}>View →</Text>
                </View>
              </TouchableOpacity>
              <HrProfileSpotlightCarousel hrs={leaderboardHrs} allApplications={allApps} currentUser={currentUser} />
            </>
          )}

          {/* This Week's Team Leader (Mon - Sat) Card - HR Only */}
          {!isPartner && (() => {
            const myHr = leaderboardHrs.find(h =>
              (currentUser?.id && h.id === currentUser.id) ||
              (currentUser?.referralCode && String(h.referralCode || '').toLowerCase() === String(currentUser.referralCode || '').toLowerCase())
            );
            const tlName = stats?.teamLeader?.name || myHr?.teamLeaderName || '';
            if (isWfhUser && !tlName) return null;
            const tlBranch = stats?.teamLeader?.branch || myHr?.teamLeaderBranch || myHr?.branch || currentUser?.branch || '';
            const tlMobile = stats?.teamLeader?.mobile || myHr?.teamLeaderMobile || '';
            const tlHistory = (Array.isArray(stats?.tlHistory) && stats.tlHistory.length > 0)
              ? stats.tlHistory
              : (Array.isArray(myHr?.tlHistory) ? myHr.tlHistory : []);
            const weekInfo = getMonToSatWeekRange(new Date());

            return (
              <View style={styles.tlCard}>
                <View style={styles.tlCardTopRow}>
                  <View style={styles.tlAvatarBox}>
                    <Text style={{ fontSize: 22 }}>👑</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tlCardHeaderLabel}>THIS WEEK'S TEAM LEADER (MON – SAT)</Text>
                    <View style={styles.tlBadgesRow}>
                      {tlBranch ? (
                        <View style={styles.tlBranchPill}>
                          <Text style={styles.tlBranchPillText}>📍 {tlBranch} Team</Text>
                        </View>
                      ) : null}
                      <View style={styles.tlWeekPill}>
                        <Text style={styles.tlWeekPillText}>📅 {weekInfo.label}</Text>
                      </View>
                    </View>
                    <Text style={styles.tlNameText}>{tlName || 'Not Assigned Yet'}</Text>
                  </View>
                </View>

                <View style={styles.tlActionsRow}>
                  {tlMobile ? (
                    <TouchableOpacity
                      style={styles.tlCallBtn}
                      onPress={() => Linking.openURL(`tel:${tlMobile}`)}
                    >
                      <Text style={styles.tlCallBtnText}>📞 {tlMobile}</Text>
                    </TouchableOpacity>
                  ) : null}
                  {tlHistory.length > 0 ? (
                    <TouchableOpacity
                      style={styles.tlHistoryBtn}
                      onPress={() => setShowTlHistory(prev => !prev)}
                    >
                      <Text style={styles.tlHistoryBtnText}>
                        🕒 {showTlHistory ? 'Hide' : 'Past'} Weekly TLs ({tlHistory.length})
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {showTlHistory && tlHistory.length > 0 && (
                  <View style={styles.tlHistoryBox}>
                    {tlHistory.slice(0, 6).map((item, idx) => (
                      <View key={idx} style={styles.tlHistoryItem}>
                        <Text style={styles.tlHistoryItemName}>👑 {item.teamLeaderName}</Text>
                        <Text style={styles.tlHistoryItemDate}>
                          📅 {item.weekRange || getMonToSatWeekRange(item.fromDate).label}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            );
          })()}

          {/* 2. Your Unique Referral Link Card (Matching Website Screenshot) */}
          <View style={styles.referralCard}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={styles.referralTitle}>Candidate Mobile Referral Link</Text>
              <View style={styles.codeBadge}>
                <Text style={styles.codeBadgeText}>{referralCode}</Text>
              </View>
            </View>
            <Text style={styles.referralSub}>
              Share this mobile link with candidates. Sourced candidates will automatically open or install the Candidate Mobile App and track under your account.
            </Text>

            {/* Read-only URL box displaying mobileReferralUrl (?m.ref=) */}
            <View style={styles.referralInputBox}>
              <Text style={styles.referralInputText} numberOfLines={1}>
                {mobileReferralUrl}
              </Text>
            </View>

            {/* Copy and WhatsApp Buttons */}
            <View style={styles.referralBtnRow}>
              <TouchableOpacity
                style={[styles.refBtn, { backgroundColor: copied ? '#059669' : '#10b981' }]}
                onPress={handleCopyLink}
                activeOpacity={0.8}
              >
                <Text style={styles.refBtnText}>{copied ? '✓ Copied' : '📋 Copy Mobile Link'}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.refBtn, { backgroundColor: '#25D366' }]}
                onPress={handleShareWhatsApp}
                activeOpacity={0.8}
              >
                <Text style={styles.refBtnText}>💬 WhatsApp Share</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Offers & Targets Banner (Matching Website, HR only) */}
          {!isPartner && (
            <TouchableOpacity
              style={styles.offersTargetsBanner}
              onPress={() => onNavigateTab && onNavigateTab('offers_targets')}
              activeOpacity={0.88}
            >
              <View style={styles.offersTargetsBannerLeft}>
                <View style={styles.offersTargetsIconCircle}>
                  <Text style={{ fontSize: 22 }}>🎯</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={styles.offersTargetsTitle}>Offers and Targets</Text>
                    <View style={styles.activeBonusPill}>
                      <Text style={styles.activeBonusText}>Active Bonus 🔥</Text>
                    </View>
                  </View>
                  <Text style={styles.offersTargetsSubtext} numberOfLines={2}>
                    Free & Paid Drives: Team Target (20 Hires = ₹30k Team Bonus) + Individual Cash Bonuses up to ₹25,000!
                  </Text>
                </View>
              </View>
              <View style={styles.viewTargetsBtn}>
                <Text style={styles.viewTargetsBtnText}>View →</Text>
              </View>
            </TouchableOpacity>
          )}

          {/* ================= 3 LEADERSHIP BOARDS (Dynamic: HRs for HR, Partners for Partner + Branches) ================= */}
          {/* 📌 Process Filter Toggle Bar (All | Regular Process | Training Process) */}
          <View style={[styles.leaderboardFilterWrap, { marginBottom: 8 }]}>
            <View style={styles.leaderboardFilterHeader}>
              <Text style={styles.leaderboardFilterTitle}>📌 Process Type</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.leaderboardChipsContainer}
            >
              {[
                { id: 'all', label: `All (${dateValidApps.length})`, activeBg: '#1e293b' },
                { id: 'regular', label: `💼 Regular Process (${lbRegularCount})`, activeBg: '#2563eb' },
                { id: 'training', label: `🎓 Training Process (${lbTrainingCount})`, activeBg: '#831843' },
              ].map((tab) => {
                const active = leaderboardProcessFilter === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    style={[
                      styles.leaderboardChip,
                      active && { backgroundColor: tab.activeBg, borderColor: tab.activeBg },
                    ]}
                    onPress={() => setLeaderboardProcessFilter(tab.id)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.leaderboardChipText, active && { color: '#ffffff' }]}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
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

          {/* Separate Team Leaders Card (This Week: Mon - Sat) */}
          {!isPartner && (!isWfhUser || tlLeaderboardStats.length > 0) && (
            <View style={styles.webBoardCard}>
              <View style={styles.webBoardHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  <Text style={styles.webBoardTitle}>
                    👑 Team Leaders{' '}
                    <Text style={styles.webBoardCountPill}>({tlLeaderboardStats.length} Active)</Text>
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <View style={{ backgroundColor: '#fef3c7', borderWidth: 1, borderColor: '#fcd34d', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 }}>
                      <Text style={{ fontSize: 10, fontWeight: '800', color: '#92400e' }}>
                        📅 {getMonToSatWeekRange(new Date()).shortLabel} (Mon–Sat)
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setShowTlHistoryModal(true)}
                      style={{ backgroundColor: '#1e3a8a', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 3 }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '800', color: '#ffffff' }}>
                        🕒 TL History →
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <Text style={styles.webBoardSub}>Active Team Leaders by Branch • {activeRangeSubtext}</Text>
              </View>

              {tlLeaderboardStats.length === 0 ? (
                <Text style={{ textAlign: 'center', color: '#94a3b8', fontSize: 12, paddingVertical: 14 }}>
                  No Team Leaders assigned for this week yet.
                </Text>
              ) : (
                tlLeaderboardStats.map((tl, idx) => {
                  const rowBg = idx === 0 ? '#2563eb' : idx === 1 ? '#7c3aed' : idx === 2 ? '#059669' : '#1e293b';
                  return (
                    <View
                      key={tl.id || idx}
                      style={[
                        styles.webBoardRow,
                        {
                          backgroundColor: rowBg,
                          borderColor: tl.isMyTl ? '#facc15' : 'rgba(255, 255, 255, 0.25)',
                          borderWidth: tl.isMyTl ? 2 : 1,
                          borderRadius: 16,
                          shadowColor: rowBg,
                          shadowOffset: { width: 0, height: 4 },
                          shadowOpacity: 0.25,
                          shadowRadius: 8,
                          elevation: 4,
                        }
                      ]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                        <View style={[styles.webAvatarCircle, { backgroundColor: '#ffffff', borderColor: '#facc15', marginRight: 12, overflow: 'hidden' }]}>
                          {tl.photo ? (
                            <Image source={{ uri: tl.photo }} style={{ width: '100%', height: '100%', borderRadius: 22 }} />
                          ) : (
                            <Text style={[styles.webAvatarText, { color: rowBg }]}>
                              {(tl.name || 'TL').substring(0, 2).toUpperCase()}
                            </Text>
                          )}
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <Text style={[styles.webHrName, { color: '#ffffff', fontWeight: '800' }]}>{tl.name}</Text>
                            {tl.showTlBadge !== false && (
                              <View style={{ backgroundColor: '#facc15', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1 }}>
                                <Text style={{ color: '#0f172a', fontSize: 9, fontWeight: '900' }}>👑 TL</Text>
                              </View>
                            )}
                            {tl.showTopPerformerBadge && (
                              <View style={{ backgroundColor: '#f59e0b', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1, borderWidth: 1, borderColor: '#fef08a' }}>
                                <Text style={{ color: '#451a03', fontSize: 9, fontWeight: '900' }}>🌟 Top Performer</Text>
                              </View>
                            )}
                            {tl.isMyTl && (
                              <View style={{ backgroundColor: '#10b981', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1 }}>
                                <Text style={{ color: '#ffffff', fontSize: 9, fontWeight: '900' }}>★ Your TL</Text>
                              </View>
                            )}
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                            <View style={{
                              backgroundColor: 'rgba(255, 255, 255, 0.22)',
                              borderColor: 'rgba(255, 255, 255, 0.35)',
                              borderWidth: 1,
                              borderRadius: 6,
                              paddingHorizontal: 6,
                              paddingVertical: 1
                            }}>
                              <Text style={{ fontSize: 9.5, fontWeight: '700', color: '#ffffff' }}>
                                📍 {tl.branch}
                              </Text>
                            </View>
                            <Text style={{ fontSize: 10, color: 'rgba(255, 255, 255, 0.95)', fontWeight: '700' }}>
                              👥 {tl.hrCount} HRs • 🏆 {tl.totalClosed} Closed
                            </Text>
                          </View>
                        </View>
                      </View>
                      <View style={[styles.webScoreBox, { backgroundColor: 'rgba(255, 255, 255, 0.22)', borderColor: 'rgba(255, 255, 255, 0.35)', borderWidth: 1 }]}>
                        <Text style={[styles.webScoreVal, { color: '#ffffff', fontWeight: '900' }]}>{tl.totalSourced}</Text>
                        <Text style={[styles.webScoreLbl, { color: 'rgba(255, 255, 255, 0.95)' }]}>Applied</Text>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          )}


          {/* Last Week Top Performers (1 per branch, chosen by Admin) */}
          {!isPartner && (
            <LastWeekTopPerformersCard
              hrs={leaderboardHrs}
              currentUser={currentUser}
              isAdmin={false}
              processFilter={leaderboardProcessFilter}
            />
          )}

          {/* 1. 🏢 Branch Top Applications Received */}
          {(!isWfhUser || branchLeaderboardStats.length > 0) && (
            <View style={styles.webBoardCard}>
              <View style={styles.webBoardHeader}>
                <Text style={styles.webBoardTitle}>
                  🏢 Branch Top Applications{' '}
                  <Text style={styles.webBoardCountPill}>({branchLeaderboardStats.length} Branches)</Text>
                </Text>
                <Text style={styles.webBoardSub}>{activeRangeSubtext} • Ranked by applications received across branches</Text>
              </View>

              {branchLeaderboardStats.map((branch, idx) => {
                const isScored = Number(branch.totalSourced || 0) > 0;
                const borderCol = idx === 0 ? '#d946ef' : idx === 1 ? '#6366f1' : '#8b5cf6';
                const avatarBg = idx === 0 ? '#f5d0fe' : idx === 1 ? '#e0e7ff' : '#ede9fe';

                return (
                  <View key={branch.branch || idx} style={[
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
                  ]}>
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
                          <Text style={{ fontSize: 10, color: "rgba(255, 255, 255, 0.9)", fontWeight: "600" }}>👥 {branch.hrCount} {isWfhUser ? 'WFH HRs' : 'HRs'}</Text>
                          <Text style={{ fontSize: 10, color: "#ffffff", fontWeight: "800" }}>• 🏆 {branch.totalClosed} Closed</Text>
                        </View>
                      </View>
                    </View>

                    <View style={[styles.webScoreBox, { backgroundColor: "rgba(255, 255, 255, 0.22)", borderColor: "rgba(255, 255, 255, 0.35)", borderWidth: 1 }]}>
                      <Text style={[styles.webScoreVal, { color: "#ffffff", fontWeight: "900" }]}>{branch.totalSourced}</Text>
                      <Text style={[styles.webScoreLbl, { color: "rgba(255, 255, 255, 0.9)" }]}>Applied</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* 3. 8 KPI Cards in 2-Column Grid (Matching Website Screenshot) */}
          <View style={styles.kpiGridSection}>
            {/* Row 1: Link Clicks & Candidates Applied */}
            <View style={styles.kpiRow}>
              <View style={[styles.kpiCard, { borderLeftColor: '#6366f1', backgroundColor: '#eef2ff' }]}>
                <View style={[styles.kpiIconCircle, { backgroundColor: '#c7d2fe' }]}>
                  <Text style={{ fontSize: 18 }}>👆</Text>
                </View>
                <View style={styles.kpiTextContainer}>
                  <Text style={styles.kpiVal}>{linkClicks}</Text>
                  <Text style={styles.kpiLabel}>Total Link Clicks</Text>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.kpiCard, { borderLeftColor: '#10b981', backgroundColor: '#ecfdf5' }]}
                onPress={() => onNavigateTab && onNavigateTab('applied', 'All')}
                activeOpacity={0.7}
              >
                <View style={[styles.kpiIconCircle, { backgroundColor: '#a7f3d0' }]}>
                  <Text style={{ fontSize: 18 }}>👥</Text>
                </View>
                <View style={styles.kpiTextContainer}>
                  <Text style={styles.kpiVal}>{candidatesApplied}</Text>
                  <Text style={styles.kpiLabel}>Candidates Applied</Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Row 2: Processing & Interview Scheduled */}
            <View style={styles.kpiRow}>
              <TouchableOpacity
                style={[styles.kpiCard, { borderLeftColor: '#3b82f6', backgroundColor: '#eff6ff' }]}
                onPress={() => onNavigateTab && onNavigateTab('applied', 'Processing')}
                activeOpacity={0.7}
              >
                <View style={[styles.kpiIconCircle, { backgroundColor: '#bfdbfe' }]}>
                  <Text style={{ fontSize: 18 }}>💼</Text>
                </View>
                <View style={styles.kpiTextContainer}>
                  <Text style={styles.kpiVal}>{processingCount}</Text>
                  <Text style={styles.kpiLabel}>Processing</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.kpiCard, { borderLeftColor: '#f59e0b', backgroundColor: '#fffbeb' }]}
                onPress={() => onNavigateTab && onNavigateTab('applied', 'Interview Scheduled')}
                activeOpacity={0.7}
              >
                <View style={[styles.kpiIconCircle, { backgroundColor: '#fde68a' }]}>
                  <Text style={{ fontSize: 18 }}>📅</Text>
                </View>
                <View style={styles.kpiTextContainer}>
                  <Text style={styles.kpiVal}>{interviewsCount}</Text>
                  <Text style={styles.kpiLabel}>Interview Scheduled</Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Row 3: Selected & Closed */}
            <View style={styles.kpiRow}>
              <TouchableOpacity
                style={[styles.kpiCard, { borderLeftColor: '#059669', backgroundColor: '#ecfdf5' }]}
                onPress={() => onNavigateTab && onNavigateTab('applied', 'Selected')}
                activeOpacity={0.7}
              >
                <View style={[styles.kpiIconCircle, { backgroundColor: '#a7f3d0' }]}>
                  <Text style={{ fontSize: 17, color: '#047857', fontWeight: '900' }}>✓</Text>
                </View>
                <View style={styles.kpiTextContainer}>
                  <Text style={styles.kpiVal}>{selectedCount}</Text>
                  <Text style={styles.kpiLabel}>Selected</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.kpiCard, { borderLeftColor: '#4f46e5', backgroundColor: '#eef2ff' }]}
                onPress={() => onNavigateTab && onNavigateTab('applied', 'Closed')}
                activeOpacity={0.7}
              >
                <View style={[styles.kpiIconCircle, { backgroundColor: '#e0e7ff' }]}>
                  <Text style={{ fontSize: 17 }}>🤝</Text>
                </View>
                <View style={styles.kpiTextContainer}>
                  <Text style={styles.kpiVal}>{closedCount}</Text>
                  <Text style={styles.kpiLabel}>Closed</Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Row 3b: Joined in Manipal Training & Joined in Cracket Training */}
            <View style={styles.kpiRow}>
              <TouchableOpacity
                style={[styles.kpiCard, { borderLeftColor: '#2563eb', backgroundColor: '#eff6ff' }]}
                onPress={() => onNavigateTab && onNavigateTab('applied', 'Joined in Manipal Training')}
                activeOpacity={0.7}
              >
                <View style={[styles.kpiIconCircle, { backgroundColor: '#dbeafe' }]}>
                  <Text style={{ fontSize: 17 }}>🎓</Text>
                </View>
                <View style={styles.kpiTextContainer}>
                  <Text style={styles.kpiVal}>
                    {applications.filter((a) => String(a.status || '').toLowerCase().trim() === 'joined in manipal training').length}
                  </Text>
                  <Text style={styles.kpiLabel} numberOfLines={2}>Joined in Manipal Training</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.kpiCard, { borderLeftColor: '#7c3aed', backgroundColor: '#f5f3ff' }]}
                onPress={() => onNavigateTab && onNavigateTab('applied', 'Joined in Cracket Training')}
                activeOpacity={0.7}
              >
                <View style={[styles.kpiIconCircle, { backgroundColor: '#ede9fe' }]}>
                  <Text style={{ fontSize: 17 }}>⚡</Text>
                </View>
                <View style={styles.kpiTextContainer}>
                  <Text style={styles.kpiVal}>
                    {applications.filter((a) => ['joined in cracket training', 'joined in cracked training'].includes(String(a.status || '').toLowerCase().trim())).length}
                  </Text>
                  <Text style={styles.kpiLabel} numberOfLines={2}>Joined in Cracket Training</Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Row 3c: Loan Process Finished & Loan Process Dropped */}
            <View style={styles.kpiRow}>
              <TouchableOpacity
                style={[styles.kpiCard, { borderLeftColor: '#059669', backgroundColor: '#ecfdf5' }]}
                onPress={() => onNavigateTab && onNavigateTab('applied', 'Loan Process Finished')}
                activeOpacity={0.7}
              >
                <View style={[styles.kpiIconCircle, { backgroundColor: '#d1fae5' }]}>
                  <Text style={{ fontSize: 17 }}>✅</Text>
                </View>
                <View style={styles.kpiTextContainer}>
                  <Text style={styles.kpiVal}>
                    {applications.filter((a) => String(a.status || '').toLowerCase().trim() === 'loan process finished').length}
                  </Text>
                  <Text style={styles.kpiLabel} numberOfLines={2}>Loan Process Finished</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.kpiCard, { borderLeftColor: '#ea580c', backgroundColor: '#fff7ed' }]}
                onPress={() => onNavigateTab && onNavigateTab('applied', 'Loan Process Dropped')}
                activeOpacity={0.7}
              >
                <View style={[styles.kpiIconCircle, { backgroundColor: '#ffedd5' }]}>
                  <Text style={{ fontSize: 17 }}>⚠️</Text>
                </View>
                <View style={styles.kpiTextContainer}>
                  <Text style={styles.kpiVal}>
                    {applications.filter((a) => String(a.status || '').toLowerCase().trim() === 'loan process dropped').length}
                  </Text>
                  <Text style={styles.kpiLabel} numberOfLines={2}>Loan Process Dropped</Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Row 3d: Training Dropped & Rejected */}
            <View style={styles.kpiRow}>
              <TouchableOpacity
                style={[styles.kpiCard, { borderLeftColor: '#d97706', backgroundColor: '#fffbeb' }]}
                onPress={() => onNavigateTab && onNavigateTab('applied', 'Training Dropped')}
                activeOpacity={0.7}
              >
                <View style={[styles.kpiIconCircle, { backgroundColor: '#fef3c7' }]}>
                  <Text style={{ fontSize: 17 }}>🚫</Text>
                </View>
                <View style={styles.kpiTextContainer}>
                  <Text style={styles.kpiVal}>
                    {applications.filter((a) => String(a.status || '').toLowerCase().trim() === 'training dropped').length}
                  </Text>
                  <Text style={styles.kpiLabel} numberOfLines={2}>Training Dropped</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.kpiCard, { borderLeftColor: '#ef4444', backgroundColor: '#fef2f2' }]}
                onPress={() => onNavigateTab && onNavigateTab('applied', 'Rejected')}
                activeOpacity={0.7}
              >
                <View style={[styles.kpiIconCircle, { backgroundColor: '#fecaca' }]}>
                  <Text style={{ fontSize: 17, color: '#b91c1c', fontWeight: '900' }}>✕</Text>
                </View>
                <View style={styles.kpiTextContainer}>
                  <Text style={styles.kpiVal}>{rejectedCount}</Text>
                  <Text style={styles.kpiLabel}>Rejected</Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Row 4: Total Incentive & Upcoming Incentives (Hidden for Salary HRs) */}
            {!isSalaryHr ? (
              <View style={styles.kpiRow}>
                <TouchableOpacity
                  style={[styles.kpiCard, { borderLeftColor: '#8b5cf6', backgroundColor: '#f5f3ff' }]}
                  onPress={() => onNavigateTab && onNavigateTab('incentives')}
                  activeOpacity={0.7}
                >
                  <View style={[styles.kpiIconCircle, { backgroundColor: '#ddd6fe' }]}>
                    <Text style={{ fontSize: 18 }}>🎁</Text>
                  </View>
                  <View style={styles.kpiTextContainer}>
                    <Text style={styles.kpiVal}>₹{totalIncentiveAmount.toLocaleString('en-IN')}</Text>
                    <Text style={styles.kpiLabel}>Total Incentive</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.kpiCard, { borderLeftColor: '#f97316', backgroundColor: '#fff7ed' }]}
                  onPress={() => onNavigateTab && onNavigateTab('applied', 'Processing')}
                  activeOpacity={0.7}
                >
                  <View style={[styles.kpiIconCircle, { backgroundColor: '#ffedd5' }]}>
                    <Text style={{ fontSize: 18 }}>📈</Text>
                  </View>
                  <View style={styles.kpiTextContainer}>
                    <Text style={styles.kpiVal}>₹{upcomingIncentiveAmount.toLocaleString('en-IN')}</Text>
                    <Text style={styles.kpiLabel} numberOfLines={2}>
                      Upcoming ({upcomingCount} Candidates) Incentives
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>

          {/* 2. 🚀 Top Applications Received */}
          <View style={styles.webBoardCard}>
            <View style={styles.webBoardHeader}>
              <Text style={styles.webBoardTitle}>
                🚀 Top Applications Received{' '}
                <Text style={styles.webBoardCountPill}>({activeTopSourcers.length} {entityLabel})</Text>
              </Text>
              <Text style={styles.webBoardSub}>{activeRangeSubtext} • Ranked by total applications sourced</Text>
            </View>

            <ScrollView style={{ maxHeight: 335 }} nestedScrollEnabled={true} showsVerticalScrollIndicator={true}>
              {activeTopSourcers.map((item, idx) => {
                const isScored = Number(item.totalSourced || 0) > 0;
                const initial = (item.name || (isPartner ? 'Partner' : 'HR')).substring(0, 2).toUpperCase();
                const avatarBg = idx === 0 ? '#fef08a' : idx === 1 ? '#e2e8f0' : idx === 2 ? '#fed7aa' : '#f1f5f9';
                const avatarColor = idx === 0 ? '#a16207' : idx === 1 ? '#475569' : idx === 2 ? '#9a3412' : '#64748b';
                const borderCol = idx === 0 ? '#eab308' : idx === 1 ? '#94a3b8' : idx === 2 ? '#f97316' : '#e2e8f0';

                return (
                  <View key={item.id || item._id || idx} style={styles.webBoardRow}>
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
                          <Text style={styles.webHrName}>{item.name}</Text>
                          {idx === 0 && <Text style={{ fontSize: 13 }}>👑</Text>}
                        </View>
                        <View style={styles.webCodeBox}>
                          <Text style={styles.webCodeText}>{item.referralCode || 'N/A'}</Text>
                        </View>
                      </View>
                    </View>
                    <View style={styles.webScoreBox}>
                      <Text style={styles.webScoreVal}>{item.totalSourced}</Text>
                      <Text style={styles.webScoreLbl}>Applied</Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </View>

          {/* 2. 🏆 Top Selected (Selected Only) */}
          <View style={styles.webBoardCard}>
            <View style={styles.webBoardHeader}>
              <Text style={styles.webBoardTitle}>
                🏆 Top Selected{' '}
                <Text style={styles.webBoardCountPill}>({activeTopSelected.length} {entityLabel} - Selected Only)</Text>
              </Text>
              <Text style={styles.webBoardSub}>{activeRangeSubtext} • Ranked by Selected candidates only</Text>
            </View>

            <ScrollView style={{ maxHeight: 335 }} nestedScrollEnabled={true} showsVerticalScrollIndicator={true}>
              {activeTopSelected.map((item, idx) => {
                const isScored = Number(item.totalSelected || 0) > 0;
                const initial = (item.name || (isPartner ? 'Partner' : 'HR')).substring(0, 2).toUpperCase();
                return (
                  <View key={`sel-${item.id || item._id || idx}`} style={styles.webBoardRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                      <View style={[styles.webAvatarCircle, { backgroundColor: isScored ? '#dbeafe' : '#f1f5f9', borderColor: isScored ? '#93c5fd' : '#e2e8f0', marginRight: 12 }]}>
                        <Text style={[styles.webAvatarText, { color: isScored ? '#1d4ed8' : '#64748b' }]}>{initial}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.webHrName}>{item.name}</Text>
                        <View style={styles.webCodeBox}>
                          <Text style={styles.webCodeText}>{item.referralCode || 'N/A'}</Text>
                        </View>
                      </View>
                    </View>
                    <View style={[styles.webScoreBox, { backgroundColor: isScored ? '#dbeafe' : '#f1f5f9' }]}>
                      <Text style={[styles.webScoreVal, { color: isScored ? '#1d4ed8' : '#94a3b8' }]}>{item.totalSelected || 0}</Text>
                      <Text style={[styles.webScoreLbl, { color: isScored ? '#1e40af' : '#64748b' }]}>Selected</Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </View>

          {/* 3. 🤝 Top Closers (Joined & Closed Only) */}
          <View style={styles.webBoardCard}>
            <View style={styles.webBoardHeader}>
              <Text style={styles.webBoardTitle}>
                🤝 Top Closers{' '}
                <Text style={styles.webBoardCountPill}>({activeTopClosers.length} {entityLabel} - Joined & Closed)</Text>
              </Text>
              <Text style={styles.webBoardSub}>{activeRangeSubtext} • Ranked by Joined / Closed candidates</Text>
            </View>

            <ScrollView style={{ maxHeight: 335 }} nestedScrollEnabled={true} showsVerticalScrollIndicator={true}>
              {activeTopClosers.map((item, idx) => {
                const isScored = Number(item.totalClosed || 0) > 0;
                const initial = (item.name || (isPartner ? 'Partner' : 'HR')).substring(0, 2).toUpperCase();
                const avatarBg = idx === 0 ? '#fef08a' : idx === 1 ? '#e2e8f0' : idx === 2 ? '#fed7aa' : '#f1f5f9';
                const avatarColor = idx === 0 ? '#a16207' : idx === 1 ? '#475569' : idx === 2 ? '#9a3412' : '#64748b';
                const borderCol = idx === 0 ? '#eab308' : idx === 1 ? '#94a3b8' : idx === 2 ? '#f97316' : '#e2e8f0';

                return (
                  <View key={item.id || item._id || idx} style={styles.webBoardRow}>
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
                          <Text style={styles.webHrName}>{item.name}</Text>
                          {isScored && idx === 0 && <Text style={{ fontSize: 13 }}>⭐</Text>}
                        </View>
                        <View style={styles.webCodeBox}>
                          <Text style={styles.webCodeText}>{item.referralCode || 'N/A'}</Text>
                        </View>
                        {!isPartner && Number(item.agentClosed || 0) > 0 && (
                          <Text style={{ fontSize: 10, fontWeight: '700', color: '#7c3aed', marginTop: 2 }}>
                            🤝 Direct: {item.directClosed || 0} • Agent: {item.agentClosed} • Total: {item.totalClosed}
                          </Text>
                        )}
                      </View>
                    </View>
                    <View style={[styles.webScoreBox, { backgroundColor: isScored ? '#dcfce7' : '#f1f5f9' }]}>
                      <Text style={[styles.webScoreVal, { color: isScored ? '#15803d' : '#94a3b8' }]}>{item.totalClosed}</Text>
                      <Text style={[styles.webScoreLbl, { color: isScored ? '#166534' : '#64748b' }]}>Closed</Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </View>

          {/* 4. Recent Applicants Section (Matching Website Screenshot) */}
          <View style={styles.recentSectionCard}>
            <View style={styles.recentHeaderRow}>
              <View style={styles.recentTitleBox}>
                <Text style={{ fontSize: 16 }}>👥</Text>
                <Text style={styles.recentTitle}>Recent Applicants</Text>
              </View>

              <TouchableOpacity
                style={styles.viewAllBtn}
                onPress={() => onNavigateTab && onNavigateTab('applied', 'All')}
                activeOpacity={0.8}
              >
                <Text style={styles.viewAllText}>View All →</Text>
              </TouchableOpacity>
            </View>

            {/* List of Recent Candidates */}
            {recentApplicants.length === 0 ? (
              <View style={styles.emptyRecentBox}>
                <Text style={styles.emptyRecentText}>No recent applicants yet</Text>
                <Text style={styles.emptyRecentSub}>
                  Share your referral link with candidates to start receiving applications!
                </Text>
              </View>
            ) : (
              recentApplicants.map((app, idx) => {
                const grad = avatarGradients[idx % avatarGradients.length];
                const initial = app.candidateName
                  ? app.candidateName.charAt(0).toUpperCase()
                  : '?';

                return (
                  <TouchableOpacity
                    key={app.id || app._id || idx}
                    style={[styles.applicantRowCard, { backgroundColor: grad.cardBg }]}
                    onPress={() => {
                      setSelectedApp(app);
                      setStatusModalVisible(true);
                    }}
                    activeOpacity={0.7}
                  >
                    {/* Colorful Gradient Circle Avatar */}
                    <View style={[styles.avatarCircle, { backgroundColor: grad.bg }]}>
                      <Text style={styles.avatarInitial}>{initial}</Text>
                    </View>

                    {/* Candidate Name & Role */}
                    <View style={styles.applicantInfo}>
                      <Text style={styles.applicantName} numberOfLines={1}>
                        {app.candidateName}
                      </Text>
                      <Text style={styles.applicantJob} numberOfLines={2}>
                        {app.jobTitle}{app.companyName ? ` • ${app.companyName}` : ''}
                      </Text>
                    </View>

                    {/* Status Badge */}
                    <View style={styles.badgeContainer}>
                      <StatusBadge status={app.status} size="small" app={app} />
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        </ScrollView>
      )}

      {/* Weekly TL History Modal */}
      <Modal
        visible={showTlHistoryModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowTlHistoryModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.65)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#ffffff', borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '85%', padding: 18 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={{ fontSize: 16, fontWeight: '900', color: '#0f172a' }}>🕒 Team Leaders History (Mon–Sat)</Text>
                <Text style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>Last week & past weekly Team Leaders</Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowTlHistoryModal(false)}
                style={{ backgroundColor: '#f1f5f9', width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ fontWeight: '800', color: '#475569' }}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Branch Filter */}
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
              {[
                { id: 'all', label: '🌐 All' },
                { id: 'Bengaluru', label: '📍 Bengaluru' },
                { id: 'Krishnagiri', label: '📍 Krishnagiri' }
              ].map(tab => (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => setTlHistoryBranchFilter(tab.id)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 16,
                    backgroundColor: tlHistoryBranchFilter === tab.id ? '#1e3a8a' : '#f1f5f9',
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: tlHistoryBranchFilter === tab.id ? '#ffffff' : '#334155' }}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {(() => {
                const lastWeekDate = new Date();
                lastWeekDate.setDate(lastWeekDate.getDate() - 7);
                const lastWeekInfo = getMonToSatWeekRange(lastWeekDate);
                const thisWeekInfo = getMonToSatWeekRange(new Date());

                const fallbackLastWeek = [
                  {
                    id: 'tlh_lastweek_blr_dhanush',
                    teamLeaderName: 'Dhanush',
                    branch: 'Bengaluru',
                    photo: 'https://res.cloudinary.com/giteeaam/image/upload/v1794899566/offer_letters/xqc64ozix6oj7gcfhxhl.jpg',
                    weekRange: lastWeekInfo.label
                  },
                  {
                    id: 'tlh_lastweek_kg_priya',
                    teamLeaderName: 'Priyadharshini',
                    branch: 'Krishnagiri',
                    photo: 'https://res.cloudinary.com/giteeaam/image/upload/v1791957544/ykmcj9ctroy3lou4qb2n.jpg',
                    weekRange: lastWeekInfo.label
                  }
                ];

                const rawHist = globalTlHistory.length > 0 ? globalTlHistory : fallbackLastWeek;
                const filteredHist = rawHist.filter(item => {
                  if (tlHistoryBranchFilter === 'all') return true;
                  return String(item.branch || '').toLowerCase().includes(tlHistoryBranchFilter.toLowerCase());
                });
                const lastWeekItems = filteredHist.filter(item => item.weekRange === lastWeekInfo.label);
                const olderItems = filteredHist.filter(item => item.weekRange !== lastWeekInfo.label);

                const curItems = tlLeaderboardStats
                  .filter(t => tlHistoryBranchFilter === 'all' || String(t.branch || '').toLowerCase().includes(tlHistoryBranchFilter.toLowerCase()))
                  .map(t => ({
                    teamLeaderName: t.name,
                    branch: t.branch,
                    photo: t.photo,
                    weekRange: thisWeekInfo.label
                  }));

                const renderMobHistRow = (item, idx, isCurrent) => {
                  const isBlr = /bengaluru|bangalore/i.test(item.branch || '');
                  const bg = isCurrent ? '#2563eb' : (isBlr ? '#7c3aed' : '#059669');
                  return (
                    <View key={item.id || idx} style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      backgroundColor: bg,
                      borderRadius: 14,
                      padding: 10,
                      marginBottom: 8
                    }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 }}>
                        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#ffffff', borderWidth: 1.5, borderColor: '#facc15', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                          {item.photo ? (
                            <Image source={{ uri: item.photo }} style={{ width: '100%', height: '100%' }} />
                          ) : (
                            <Text style={{ fontWeight: '900', color: bg }}>{(item.teamLeaderName || 'TL').charAt(0).toUpperCase()}</Text>
                          )}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#ffffff' }}>👑 {item.teamLeaderName}</Text>
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#fef08a', marginTop: 2 }}>
                            📍 {item.branch} • 📅 {item.weekRange}
                          </Text>
                        </View>
                      </View>
                      <View style={{ backgroundColor: isCurrent ? '#facc15' : 'rgba(255,255,255,0.22)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 }}>
                        <Text style={{ fontSize: 9, fontWeight: '900', color: isCurrent ? '#0f172a' : '#ffffff' }}>
                          {isCurrent ? 'ACTIVE' : 'PAST'}
                        </Text>
                      </View>
                    </View>
                  );
                };

                return (
                  <View style={{ paddingBottom: 20 }}>
                    {curItems.length > 0 && (
                      <View style={{ marginBottom: 12 }}>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#1d4ed8', marginBottom: 6 }}>
                          ⚡ THIS WEEK ({thisWeekInfo.label})
                        </Text>
                        {curItems.map((it, i) => renderMobHistRow(it, i, true))}
                      </View>
                    )}

                    <View style={{ marginBottom: 12 }}>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#7c3aed', marginBottom: 6 }}>
                        🔥 LAST WEEK TEAM LEADERS ({lastWeekInfo.label})
                      </Text>
                      {lastWeekItems.length > 0 ? (
                        lastWeekItems.map((it, i) => renderMobHistRow(it, i, false))
                      ) : (
                        <Text style={{ fontSize: 12, color: '#64748b', textAlign: 'center', paddingVertical: 10 }}>
                          No records for Last Week in this branch.
                        </Text>
                      )}
                    </View>

                    {olderItems.length > 0 && (
                      <View>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#475569', marginBottom: 6 }}>
                          📜 EARLIER WEEKS HISTORY
                        </Text>
                        {olderItems.map((it, i) => renderMobHistRow(it, i, false))}
                      </View>
                    )}
                  </View>
                );
              })()}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Notifications Modal */}
      <Modal
        visible={showNotifications}
        transparent
        animationType="fade"
        onRequestClose={() => setShowNotifications(false)}
      >
        <View style={styles.notifBackdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setShowNotifications(false)}
          />
          <View style={styles.notifPanel}>
            <View style={styles.notifHeader}>
              <Text style={styles.notifHeaderTitle}>Recent Activity</Text>
              <TouchableOpacity onPress={() => setShowNotifications(false)}>
                <Text style={styles.notifClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 380 }}>
              {pendingCallRequests.length > 0 && (
                <View style={{ marginBottom: 10 }}>
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#dc2626', marginBottom: 6 }}>
                    📞 PENDING CALL REQUESTS ({pendingCallRequests.length})
                  </Text>
                  {pendingCallRequests.map((req) => (
                    <View
                      key={req.id}
                      style={{
                        backgroundColor: '#fef2f2',
                        borderWidth: 1,
                        borderColor: '#fecaca',
                        borderRadius: 10,
                        padding: 10,
                        marginBottom: 8,
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#0f172a' }}>
                        {req.candidateName} {req.applicationNumber ? `(${req.applicationNumber})` : ''}
                      </Text>
                      <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                        {req.jobTitle} • 📱 {req.candidateMobile || 'N/A'}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                        {req.candidateMobile ? (
                          <TouchableOpacity
                            onPress={() => Linking.openURL(`tel:${req.candidateMobile}`)}
                            style={{ flex: 1, backgroundColor: '#2563eb', paddingVertical: 6, borderRadius: 7, alignItems: 'center' }}
                          >
                            <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>📞 Call</Text>
                          </TouchableOpacity>
                        ) : null}
                        <TouchableOpacity
                          onPress={() => handleResolveCallReq(req.id)}
                          disabled={resolvingCallReqId === req.id}
                          style={{ flex: 1, backgroundColor: '#10b981', paddingVertical: 6, borderRadius: 7, alignItems: 'center' }}
                        >
                          <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>
                            {resolvingCallReqId === req.id ? 'Saving...' : '✅ Called'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {recentNotifications.length === 0 && pendingCallRequests.length === 0 ? (
                <View style={{ padding: 20, alignItems: 'center' }}>
                  <Text style={{ color: '#94a3b8' }}>No recent activity</Text>
                </View>
              ) : (
                recentNotifications.map((notif, idx) => (
                  <View key={idx} style={styles.notifItem}>
                    <View style={styles.notifIconBox}>
                      <Text style={{ fontSize: 16 }}>👤</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.notifText}>{notif.text}</Text>
                      <Text style={styles.notifTime}>{notif.time}</Text>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Status Modal */}
      <UpdateStatusModal
        visible={statusModalVisible}
        onClose={() => setStatusModalVisible(false)}
        application={selectedApp}
        onUpdateStatus={handleUpdateStatusSuccess}
      />

      {/* Schedule Interview Modal */}
      <ScheduleInterviewModal
        visible={interviewModalVisible}
        onClose={() => setInterviewModalVisible(false)}
        application={selectedApp}
        onScheduledSuccess={() => {
          loadData();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContainer: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },

  // 1. Welcome Row
  welcomeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  welcomeTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  welcomeSub: {
    fontSize: 12.5,
    color: '#64748b',
    marginTop: 3,
  },
  bellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  bellIcon: {
    fontSize: 17,
  },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: '#ef4444',
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  bellBadgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
  },

  // Offers & Targets Banner (Matching Website)
  offersTargetsBanner: {
    backgroundColor: '#c2410c',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#c2410c',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  offersTargetsBannerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  offersTargetsIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fff7ed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  offersTargetsTitle: {
    color: '#ffffff',
    fontSize: 14.5,
    fontWeight: '800',
  },
  activeBonusPill: {
    backgroundColor: '#fef08a',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  activeBonusText: {
    color: '#854d0e',
    fontSize: 10,
    fontWeight: '800',
  },
  offersTargetsSubtext: {
    color: '#ffedd5',
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  viewTargetsBtn: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    marginLeft: 10,
  },
  viewTargetsBtnText: {
    color: '#c2410c',
    fontSize: 12,
    fontWeight: '800',
  },

  // 2. Referral Card (Matching vibrant Indigo/Purple from screenshot)
  referralCard: {
    backgroundColor: '#4338ca',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#4338ca',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  referralTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 4,
  },
  codeBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  codeBadgeText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  referralSub: {
    fontSize: 11.5,
    color: '#e0e7ff',
    lineHeight: 16,
    marginBottom: 12,
  },
  referralInputBox: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  referralInputText: {
    color: '#0f172a',
    fontSize: 12,
    fontWeight: '700',
  },
  referralBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  refBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refBtnText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '800',
  },

  // 3. 8 KPI Cards Grid (2 columns x 4 rows)
  kpiGridSection: {
    gap: 10,
    marginBottom: 14,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderLeftWidth: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.04)',
    minHeight: 64,
  },
  kpiIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiTextContainer: {
    flex: 1,
  },
  kpiVal: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  kpiLabel: {
    fontSize: 10.5,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 1,
  },

  // 4. Recent Applicants Section
  recentSectionCard: {
    backgroundColor: 'rgba(238, 242, 255, 0.65)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(199, 210, 254, 0.8)',
    padding: 14,
    marginBottom: 16,
  },
  recentHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  recentTitleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  recentTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  viewAllBtn: {
    backgroundColor: '#4f46e5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2,
  },
  viewAllText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '700',
  },
  applicantRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ffffff',
    marginBottom: 8,
    gap: 10,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  avatarInitial: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  applicantInfo: {
    flex: 1,
  },
  applicantName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  applicantJob: {
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 1,
  },
  badgeContainer: {
    alignItems: 'flex-end',
  },
  emptyRecentBox: {
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyRecentText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748b',
  },
  emptyRecentSub: {
    fontSize: 11,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 4,
  },

  // Notification Modal
  notifBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  notifPanel: {
    width: '90%',
    maxWidth: 360,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 8,
  },
  notifHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#f8fafc',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  notifHeaderTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  notifClose: {
    fontSize: 16,
    color: '#64748b',
    fontWeight: '700',
    padding: 4,
  },
  notifItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  notifIconBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifText: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '500',
  },
  notifTime: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 2,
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
  tlCard: {
    backgroundColor: '#1e3a8a',
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    shadowColor: '#1e3a8a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  tlCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tlAvatarBox: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1.5,
    borderColor: 'rgba(250, 204, 21, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tlCardHeaderLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#bfdbfe',
    letterSpacing: 0.5,
  },
  tlBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  tlBranchPill: {
    backgroundColor: 'rgba(16, 185, 129, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.5)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  tlBranchPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#a7f3d0',
  },
  tlWeekPill: {
    backgroundColor: 'rgba(250, 204, 21, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.45)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  tlWeekPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#fef08a',
  },
  tlNameText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#ffffff',
    marginTop: 4,
  },
  tlActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  tlCallBtn: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  tlCallBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f172a',
  },
  tlHistoryBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  tlHistoryBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  tlHistoryBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.18)',
    gap: 6,
  },
  tlHistoryItem: {
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tlHistoryItemName: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#fef08a',
  },
  tlHistoryItemDate: {
    fontSize: 10,
    fontWeight: '600',
    color: '#cbd5e1',
  },
  branchTlPill: {
    marginTop: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(254, 240, 138, 0.4)',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    alignSelf: 'flex-start',
  },
  branchTlPillText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#fef08a',
  },
  hrTlBadge: {
    backgroundColor: '#fef3c7',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  hrTlBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#92400e',
  },
});
