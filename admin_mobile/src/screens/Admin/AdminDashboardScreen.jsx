import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Linking,
  TextInput,
  Modal,
} from 'react-native';
import StatusBadge from '../../components/common/StatusBadge';
import TeamLeadersCard from '../../components/common/TeamLeadersCard';
import LastWeekTopPerformersCard from '../../components/common/LastWeekTopPerformersCard';
import HrProfileSpotlightCarousel from '../../components/common/HrProfileSpotlightCarousel';
import UnlockPendingBanner from '../../components/common/UnlockPendingBanner';
import UpdateStatusModal from '../../components/modals/UpdateStatusModal';
import ScheduleInterviewModal from '../../components/modals/ScheduleInterviewModal';
import reportService from '../../services/reportService';
import applicationService from '../../services/applicationService';
import jobService from '../../services/jobService';
import hrService from '../../services/hrService';
import interviewService from '../../services/interviewService';
import apiClient from '../../services/api';
import {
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
  DOCUMENT_STAGE_STATUSES,
  matchesDocumentStage,
  isApplicationDocumentSubmitted,
} from '../../constants/leaderboardHelper';
import AdminTlReportsScreen from './AdminTlReportsScreen';
import AdminWfhScreen from './AdminWfhScreen';

const CLOSED_STATUSES = ['selected', 'closed', 'joined', 'joined manipal', 'converted', 'hired'];

// Bank Logos mapping
const BANK_LOGOS = {
  kotak: require('../../assets/images/logos/kotak_bank.png'),
  hdfc: require('../../assets/images/logos/Hdfc.jpg'),
  axis: require('../../assets/images/logos/axis_bank.png'),
  bandhan: require('../../assets/images/logos/bandhan_bank.png'),
  idfc: require('../../assets/images/logos/idfc_first_bank.png'),
  aditya: require('../../assets/images/logos/aditya_birla.jpg'),
  mahindra: require('../../assets/images/logos/mahindra_finance.png'),
  tata: require('../../assets/images/logos/tata_aig.png'),
  yes: require('../../assets/images/logos/Yes_Bank_Logo.jpg'),
  suryoday: require('../../assets/images/logos/suryoday.webp'),
  hero: require('../../assets/images/logos/hero_housing_finance.webp'),
};

const getBankLogo = (bankName) => {
  const n = String(bankName || '').toLowerCase().trim();
  if (n.includes('kotak')) return BANK_LOGOS.kotak;
  if (n.includes('hdfc')) return BANK_LOGOS.hdfc;
  if (n.includes('axis')) return BANK_LOGOS.axis;
  if (n.includes('bandhan')) return BANK_LOGOS.bandhan;
  if (n.includes('idfc')) return BANK_LOGOS.idfc;
  if (n.includes('aditya') || n.includes('birla')) return BANK_LOGOS.aditya;
  if (n.includes('mahindra')) return BANK_LOGOS.mahindra;
  if (n.includes('tata')) return BANK_LOGOS.tata;
  if (n.includes('yes')) return BANK_LOGOS.yes;
  if (n.includes('suryoday')) return BANK_LOGOS.suryoday;
  if (n.includes('hero')) return BANK_LOGOS.hero;
  return require('../../assets/images/logo.png');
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
  return rawName || 'Banking Partner';
};

const BANK_BRAND_STYLES = {
  'aditya birla capital': { bg: '#b91c1c', border: 'rgba(255,255,255,0.25)', shadow: 'rgba(185, 28, 28, 0.45)' },
  'bandhan bank': { bg: '#0284c7', border: 'rgba(255,255,255,0.25)', shadow: 'rgba(2, 132, 199, 0.45)' },
  'kotak mahindra bank': { bg: '#002d62', border: 'rgba(255,255,255,0.25)', shadow: 'rgba(0, 45, 98, 0.45)' },
  'idfc first bank': { bg: '#881337', border: 'rgba(255,255,255,0.25)', shadow: 'rgba(136, 19, 55, 0.45)' },
  'axis bank': { bg: '#701a75', border: 'rgba(255,255,255,0.25)', shadow: 'rgba(112, 26, 117, 0.45)' },
  'mahindra finance': { bg: '#be123c', border: 'rgba(255,255,255,0.25)', shadow: 'rgba(190, 18, 60, 0.45)' },
  'yes bank': { bg: '#0369a1', border: 'rgba(255,255,255,0.25)', shadow: 'rgba(3, 105, 161, 0.45)' },
  'hdfc life': { bg: '#1d4ed8', border: 'rgba(255,255,255,0.25)', shadow: 'rgba(29, 78, 216, 0.45)' },
  'hdfc bank': { bg: '#1d4ed8', border: 'rgba(255,255,255,0.25)', shadow: 'rgba(29, 78, 216, 0.45)' },
  'tata aig': { bg: '#1e3a8a', border: 'rgba(255,255,255,0.25)', shadow: 'rgba(30, 58, 138, 0.45)' },
  'suryoday small finance bank': { bg: '#1e293b', border: 'rgba(255,255,255,0.25)', shadow: 'rgba(30, 41, 59, 0.45)' },
  'hero housing finance': { bg: '#b91c1c', border: 'rgba(255,255,255,0.25)', shadow: 'rgba(185, 28, 28, 0.45)' },
};

const getBankBrandStyle = (bankName) => {
  const lower = String(bankName || '').toLowerCase().trim();
  for (const [key, val] of Object.entries(BANK_BRAND_STYLES)) {
    if (lower.includes(key) || key.includes(lower)) return val;
  }
  return { bg: '#1e293b', border: 'rgba(255,255,255,0.25)', shadow: 'rgba(30, 41, 59, 0.45)' };
};

const getBankAppCategoryStatus = (app, interviewsList = []) => {
  if (!app) return 'processing';
  const s = String(app.status || '').toLowerCase().trim();

  // 1. Rejected
  if (['rejected', 'not interested'].includes(s)) return 'rejected';

  // 2. Closed
  if (CLOSED_STATUSES.includes(s)) return 'closed';

  // 3. Selected
  if (!s.includes('l1') && !s.includes('l2') && (['selected', 'final selected'].includes(s) || (s.includes('select') && !s.includes('l1') && !s.includes('l2')))) return 'selected';

  // 4. Document Submission / Verification (includes CRM Applied, CRM Not Applied, L1/L2 Finished, Enrollment Waiting)
  if (isApplicationDocumentSubmitted(app, interviewsList)) {
    return 'document';
  }

  // 5. Interviews
  const hasActiveInterview = (interviewsList || []).some((i) => {
    const match =
      (i.applicationId && (String(i.applicationId) === String(app.id) || String(i.applicationId) === String(app._id))) ||
      (i.candidateId && String(i.candidateId) === String(app.candidateId));
    if (!match) return false;
    const intStatus = String(i.status || '').toLowerCase().trim();
    if (['rejected', 'not interested', 'cancelled'].includes(intStatus)) return false;
    return true;
  });
  if (s.includes('l1') || s.includes('l2') || s.includes('interview') || hasActiveInterview) {
    return 'interview';
  }

  return 'processing';
};

export default function AdminDashboardScreen({ navigation, onNavigateTab, currentUser = { id: 'admin', role: 'admin' } }) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [kpis, setKpis] = useState(null);
  const [allApplications, setAllApplications] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [hrs, setHrs] = useState([]);
  const [allAgents, setAllAgents] = useState([]);
  const [clickStats, setClickStats] = useState(null);
  const [interviews, setInterviews] = useState([]);
  const [branchManagers, setBranchManagers] = useState([]);
  const [teamLeaders, setTeamLeaders] = useState([]);
  const [itProjects, setItProjects] = useState([]);

  // Sub-views
  const [viewUpcomingIncentives, setViewUpcomingIncentives] = useState(false);
  const [selectedHrForUpcoming, setSelectedHrForUpcoming] = useState(null);
  const [walletSummary, setWalletSummary] = useState({ totalPayable: 0, totalEarned: 0, totalPaid: 0, usersCount: 0, users: [] });
  const [viewIncentivePayouts, setViewIncentivePayouts] = useState(false);
  const [incentivePayoutSearch, setIncentivePayoutSearch] = useState('');
  const [expandedWalletUserId, setExpandedWalletUserId] = useState(null);
  const [selectedBankForDashboard, setSelectedBankForDashboard] = useState(null);
  const [selectedBankJobRole, setSelectedBankJobRole] = useState(null);
  const [dashboardBankStatusFilter, setDashboardBankStatusFilter] = useState('all');
  const [dashboardBankSearch, setDashboardBankSearch] = useState('');

  // Leaderboard Date Filter
  const [leaderboardDateFilter, setLeaderboardDateFilter] = useState('today');
  const [leaderboardProcessFilter, setLeaderboardProcessFilter] = useState('all'); // 'all' | 'regular' | 'training'
  const [leaderboardCustomMonth, setLeaderboardCustomMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  // Branch IT Projects Drilldown Modal State
  const [selectedBranchForProjects, setSelectedBranchForProjects] = useState(null);
  const [branchProjectsModalVisible, setBranchProjectsModalVisible] = useState(false);
  const [branchProjectsTab, setBranchProjectsTab] = useState('projects'); // 'projects' | 'employees'
  const [tlReportsModalVisible, setTlReportsModalVisible] = useState(false);
  const [wfhModalVisible, setWfhModalVisible] = useState(false);
  const [expandedProjectId, setExpandedProjectId] = useState(null);
  const [expandedMemberName, setExpandedMemberName] = useState(null);

  // Modals
  const [selectedApp, setSelectedApp] = useState(null);
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [scheduleModalVisible, setScheduleModalVisible] = useState(false);

  const fetchDashboardData = useCallback(async () => {
    try {
      // Load KPIs first so Home screen renders immediately without waiting for all 9 endpoints
      const fastKpi = reportService.getKpis().then((kData) => {
        setKpis(kData?.kpis ? kData : { kpis: kData || {} });
        setLoading(false);
      }).catch(() => { });

      const restPromise = Promise.allSettled([
        applicationService.getAllApplications({}, true).then((appsData) => {
          const appsList = Array.isArray(appsData) ? appsData : (appsData?.applications || []);
          setAllApplications(appsList);
        }),
        jobService.getJobs().then((jobsData) => {
          setJobs(Array.isArray(jobsData) ? jobsData : (jobsData?.jobs || []));
        }),
        hrService.getHrs().then((hrsData) => {
          setHrs(Array.isArray(hrsData) ? hrsData : (hrsData?.hrs || []));
        }),
        apiClient.get('/api/users/agents/all').then((res) => {
          setAllAgents(Array.isArray(res?.data) ? res.data : []);
        }).catch(() => { }),
        apiClient.get('/api/users/stats/clicks').then((res) => {
          if (res?.data) setClickStats(res.data);
        }).catch(() => { }),
        interviewService.getInterviews().then((intData) => {
          setInterviews(Array.isArray(intData) ? intData : (intData?.interviews || []));
        }),
        apiClient.get('/api/users/branch-managers').then((res) => {
          const bmsData = res?.data;
          setBranchManagers(Array.isArray(bmsData) ? bmsData : []);
        }),
        apiClient.get('/api/users/team-leaders').then((res) => {
          const tlsData = res?.data;
          setTeamLeaders(Array.isArray(tlsData) ? tlsData : []);
        }),
        apiClient.get('/api/branch-it-projects').then((res) => {
          const itData = res?.data;
          setItProjects(Array.isArray(itData) ? itData : []);
        }),
        apiClient.get('/api/wallet/admin/summary').then((res) => {
          const wsData = res?.data;
          if (wsData && typeof wsData.totalPayable === 'number') {
            setWalletSummary(wsData);
          }
        }),
      ]);

      await Promise.race([fastKpi, restPromise]);
      setLoading(false);
      await restPromise;
    } catch (err) {
      console.log('Error fetching admin dashboard data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchDashboardData();
  };

  // Valid applications (excluding Payment Pending)
  const validApplications = useMemo(() => {
    return allApplications.filter(
      (app) => app.status !== 'Payment Pending' && app.status !== 'unpaid'
    );
  }, [allApplications]);

  // Total Candidates
  const totalCandidates = useMemo(() => {
    if (kpis?.kpis?.totalCandidates) return kpis.kpis.totalCandidates;
    const uniqueCandidates = new Set();
    validApplications.forEach((a) => {
      const id = a.candidateId || a.candidateDetails?.mobile || a.candidateMobile || a.candidateEmail;
      if (id) uniqueCandidates.add(id);
    });
    return uniqueCandidates.size > 0 ? uniqueCandidates.size : validApplications.length;
  }, [kpis, validApplications]);

  // Processing Count (matching Web AdminDashboard)
  const processingCount = useMemo(() => {
    return validApplications.filter((a) => {
      const s = String(a.status || '').toLowerCase().trim();
      return (
        !['selected', 'converted', 'rejected', 'not interested', 'interview scheduled'].includes(s) &&
        !s.includes('interview') &&
        !isApplicationDocumentSubmitted(a, interviews)
      );
    }).length;
  }, [validApplications, interviews]);

  // Active Interviews
  const activeInterviews = useMemo(() => {
    return (interviews || []).filter((int) => {
      const intStatus = String(int.status || '').toLowerCase().trim();
      if (['rejected', 'not interested', 'cancelled'].includes(intStatus)) return false;
      if (['selected', 'hired', 'converted'].includes(intStatus)) return false;
      if (isApplicationDocumentSubmitted({ status: intStatus })) return false;

      const app = validApplications.find(
        (a) =>
          (int.applicationId && String(a.id) === String(int.applicationId)) ||
          (int.candidateId && String(a.candidateId) === String(int.candidateId))
      );

      if (app) {
        const appStatus = String(app.status || '').toLowerCase().trim();
        if (appStatus === 'payment pending' || appStatus === 'unpaid') return false;
        if (['rejected', 'not interested'].includes(appStatus)) return false;
        if (isApplicationDocumentSubmitted({ status: appStatus })) return false;
        if (CLOSED_STATUSES.includes(appStatus)) return false;
      }
      return true;
    });
  }, [interviews, validApplications]);

  // Document Submission Count (includes CRM Applied, CRM Not Applied, L1/L2 Finished, Enrollment Waiting)
  const docSubmissionCount = useMemo(() => {
    return validApplications.filter((a) => isApplicationDocumentSubmitted(a, interviews)).length;
  }, [validApplications, interviews]);

  const docStageCounts = useMemo(() => {
    const counts = {};
    DOCUMENT_STAGE_STATUSES.forEach((st) => { counts[st] = 0; });
    validApplications.forEach((a) => {
      DOCUMENT_STAGE_STATUSES.forEach((st) => {
        if (matchesDocumentStage(a.status, st)) counts[st] += 1;
      });
    });
    return counts;
  }, [validApplications]);

  // Selected Count
  const selectedCount = useMemo(() => {
    return validApplications.filter(isApplicationSelected).length;
  }, [validApplications]);

  // Rejected Count
  const rejectedCount = useMemo(() => {
    return validApplications.filter((a) => {
      const s = String(a.status || '').toLowerCase().trim();
      return ['rejected', 'not interested'].includes(s);
    }).length;
  }, [validApplications]);

  // Jobs metrics
  const totalJobs = jobs.length;
  const activeJobs = jobs.filter((j) => j.status === 'Active' || j.status === 'active').length;

  // Manipal Payout Candidates
  const manipalPayoutCandidates = useMemo(() => {
    return validApplications.filter((app) => {
      const s = String(app.status || '').toLowerCase().trim();
      const isJoinedManipal = s === 'joined manipal' || s.includes('joined manipal');
      const isExplicitlyPaid = String(app.manipalPayoutStatus || '').toLowerCase() === 'paid';
      return isJoinedManipal || isExplicitlyPaid;
    });
  }, [validApplications]);

  const manipalPaidCount = useMemo(() => {
    return manipalPayoutCandidates.filter(
      (a) => String(a.manipalPayoutStatus || '').toLowerCase() === 'paid'
    ).length;
  }, [manipalPayoutCandidates]);

  const manipalPendingCount = useMemo(() => {
    return manipalPayoutCandidates.filter(
      (a) => String(a.manipalPayoutStatus || 'pending').toLowerCase() !== 'paid'
    ).length;
  }, [manipalPayoutCandidates]);

  // Click Stats (matching Web AdminDashboard)
  const totalHrClicks = useMemo(() => {
    return hrs.reduce((sum, h) => sum + (Number(h.linkClicks) || 0), 0);
  }, [hrs]);

  const totalAgentClicks = useMemo(() => {
    return allAgents.reduce((sum, a) => sum + (Number(a.linkClicks) || 0), 0);
  }, [allAgents]);

  const directAppsCount = useMemo(() => {
    return validApplications.filter((a) => !a.referredBy || a.referredBy === 'DIRECT').length;
  }, [validApplications]);

  const recordedDirectClicks = clickStats?.directClicks ?? (kpis?.kpis?.directLinkClicks || 0);
  const effectiveDirectClicks = Math.max(recordedDirectClicks, directAppsCount);
  const grandTotalClicks = totalHrClicks + totalAgentClicks + effectiveDirectClicks;

  const isCandidateClosedForIncentive = (app) => {
    if (!app) return false;
    const s = String(app.status || '').toLowerCase().trim();
    if (['payment pending', 'unpaid', 'rejected', 'not interested', 'cancelled', 'selected', 'l1 selected', 'l2 selected'].includes(s) || s.includes('select')) return false;
    return ['closed', 'joined', 'joined manipal', 'converted', 'hired', 'enrollment'].includes(s) ||
      s.includes('closed') || s.includes('joined') || s.includes('hired');
  };

  // HR Upcoming Incentives Calculation (matching Web AdminDashboard)
  const upcomingIncentivesData = useMemo(() => {
    const allReferrers = [...(hrs || []), ...(allAgents || [])];
    const results = [];
    allReferrers.forEach((referrer) => {
      let upcomingAmount = 0;
      let upcomingCount = 0;
      const upcomingApps = [];

      const hrCode = String(referrer.referralCode || '').toLowerCase();
      const agentCodes = Array.isArray(referrer.agentCodes) ? referrer.agentCodes : [];
      const matchCodes = [hrCode, ...agentCodes].filter(Boolean);

      const hrApps = validApplications.filter((a) =>
        matchCodes.includes(String(a.referredBy || '').toLowerCase())
      );

      hrApps.forEach((app) => {
        const isClosed = isCandidateClosedForIncentive(app);
        const isRejected = ['rejected', 'not interested'].includes(String(app.status || '').toLowerCase().trim());
        if (isClosed || isRejected) return;

        let amt = (referrer.role === 'agent' || referrer.role === 'franchise')
          ? app.agentIncentiveAmount
          : app.incentiveAmount;

        if (!Number(amt)) {
          let job = jobs.find((j) => String(j.id) === String(app.jobId));
          if (!job) {
            job = jobs.find(
              (j) =>
                (j.title || '').trim().toLowerCase() === (app.jobTitle || '').trim().toLowerCase() &&
                (j.companyName || '').trim().toLowerCase() === (app.companyName || '').trim().toLowerCase()
            );
          }
          if (job) {
            const isPaid = Number(app.paymentAmount) >= 1499 || job.isFicFlow;
            if (referrer.role === 'agent' || referrer.role === 'franchise') {
              amt = isPaid ? (Number(job.partnerIncentivePaid) || 0) : (Number(job.partnerIncentiveFree) || 0);
            } else {
              amt = isPaid ? (Number(job.hrIncentivePaid) || 0) : (Number(job.hrIncentiveFree) || 0);
            }
          }
        }

        const amount = Number(amt) || 0;
        upcomingCount++;
        upcomingAmount += amount;
        upcomingApps.push(app);
      });

      if (upcomingCount > 0) {
        results.push({
          hr: referrer,
          hrName: referrer.name || 'HR Partner',
          upcomingCount,
          upcomingAmount,
          applications: upcomingApps,
        });
      }
    });

    return results.sort((a, b) => b.upcomingAmount - a.upcomingAmount);
  }, [hrs, allAgents, validApplications, jobs]);

  const upcomingIncentives = useMemo(() => {
    return upcomingIncentivesData.reduce((sum, item) => sum + item.upcomingAmount, 0);
  }, [upcomingIncentivesData]);

  // Dynamic Date & Process Filtered Applications for Leaderboards
  const dateFilteredLeaderboardApps = useMemo(() => {
    return filterApplicationsByDate(validApplications, leaderboardDateFilter, leaderboardCustomMonth);
  }, [validApplications, leaderboardDateFilter, leaderboardCustomMonth]);

  const lbRegularCount = useMemo(() => {
    return dateFilteredLeaderboardApps.filter((a) => !isTrainingProcessApp(a)).length;
  }, [dateFilteredLeaderboardApps]);

  const lbTrainingCount = useMemo(() => {
    return dateFilteredLeaderboardApps.filter((a) => isTrainingProcessApp(a)).length;
  }, [dateFilteredLeaderboardApps]);

  const filteredLeaderboardApps = useMemo(() => {
    return filterApplicationsByProcess(dateFilteredLeaderboardApps, leaderboardProcessFilter);
  }, [dateFilteredLeaderboardApps, leaderboardProcessFilter]);

  const filteredSelectedApps = useMemo(() => {
    const byDate = filterSelectedApplicationsByDate(validApplications, leaderboardDateFilter, leaderboardCustomMonth);
    return filterApplicationsByProcess(byDate, leaderboardProcessFilter);
  }, [validApplications, leaderboardDateFilter, leaderboardCustomMonth, leaderboardProcessFilter]);

  const filteredClosedApps = useMemo(() => {
    const byDate = filterClosedApplicationsByDate(validApplications, leaderboardDateFilter, leaderboardCustomMonth);
    return filterApplicationsByProcess(byDate, leaderboardProcessFilter);
  }, [validApplications, leaderboardDateFilter, leaderboardCustomMonth, leaderboardProcessFilter]);

  // Leaderboard Stats: Top Sourced, Top Selected & Top Closers per HR
  const hrLeaderboardStats = useMemo(() => {
    return hrs
      .filter((hr) => hr.name !== '__FOLLOW_UP_HR_MARKER__' && !String(hr.email || '').startsWith('fu_'))
      .filter((hr) => {
        if (leaderboardProcessFilter === 'all') return true;
        return (hr.processType || 'regular') === leaderboardProcessFilter;
      })
      .map((hr) => {
        const hrCode = String(hr.referralCode || '').toLowerCase().trim();
        const hrId = String(hr.id || hr._id || '').trim();
        const fromHrAgents = Array.isArray(hr.agentCodes) ? hr.agentCodes.map((c) => String(c).toLowerCase().trim()) : [];
        const fromAllAgents = (allAgents || [])
          .filter((ag) => hrId && String(ag.parentHrId || '').trim() === hrId && ag.referralCode)
          .map((ag) => String(ag.referralCode).toLowerCase().trim());
        const agentCodeSet = new Set([...fromHrAgents, ...fromAllAgents].filter((c) => c && c !== hrCode));

        const hrApps = filteredLeaderboardApps.filter((a) => {
          const ref = String(a.referredBy || '').toLowerCase().trim();
          return ref === hrCode || agentCodeSet.has(ref);
        });

        const directSelApps = filteredSelectedApps.filter(
          (a) => String(a.referredBy || '').toLowerCase().trim() === hrCode && isApplicationSelected(a)
        );
        const agentSelApps = filteredSelectedApps.filter(
          (a) => agentCodeSet.has(String(a.referredBy || '').toLowerCase().trim()) && isApplicationSelected(a)
        );
        const selectedApps = [...directSelApps, ...agentSelApps];

        const directCloApps = filteredClosedApps.filter(
          (a) => String(a.referredBy || '').toLowerCase().trim() === hrCode && isApplicationClosed(a)
        );
        const agentCloApps = filteredClosedApps.filter(
          (a) => agentCodeSet.has(String(a.referredBy || '').toLowerCase().trim()) && isApplicationClosed(a)
        );
        const closedApps = [...directCloApps, ...agentCloApps];

        return {
          ...hr,
          totalSourced: hrApps.length,
          directSelected: directSelApps.length,
          agentSelected: agentSelApps.length,
          totalSelected: selectedApps.length,
          directClosed: directCloApps.length,
          agentClosed: agentCloApps.length,
          totalClosed: closedApps.length,
        };
      });
  }, [hrs, allAgents, filteredLeaderboardApps, filteredSelectedApps, filteredClosedApps, leaderboardProcessFilter]);

  // Branch Leaderboard Stats
  const branchLeaderboardStats = useMemo(() => {
    return computeBranchLeaderboardStats(hrs, filteredLeaderboardApps, branchManagers, filteredClosedApps);
  }, [hrs, filteredLeaderboardApps, branchManagers, filteredClosedApps]);

  const activeRangeSubtext = useMemo(() => {
    return getActiveDateRangeSubtext(leaderboardDateFilter, leaderboardCustomMonth);
  }, [leaderboardDateFilter, leaderboardCustomMonth]);

  const monthOptions = useMemo(() => getRecentMonthOptions(12), []);

  // Dynamic Branch Operations Calculation (Matching HR Manager & Web)
  const branchSummaries = useMemo(() => {
    return branchManagers.map((b) => {
      const bLower = (b.branch || '').toLowerCase().trim();
      const bTls = teamLeaders.filter(
        (t) => t.branchManagerId === b.id || (t.branch && t.branch.toLowerCase().trim() === bLower)
      );
      const bTlIds = new Set(bTls.map((t) => t.id));

      const allBranchHrs = hrs.filter(
        (h) =>
          bTlIds.has(h.teamLeaderId) ||
          h.branchManagerId === b.id ||
          (h.branch && h.branch.toLowerCase().trim() === bLower)
      );

      const bHrCodes = new Set();
      allBranchHrs.forEach((h) => {
        if (h.referralCode) bHrCodes.add(h.referralCode.toLowerCase().trim());
        if (Array.isArray(h.agentCodes)) {
          h.agentCodes.forEach((ac) => bHrCodes.add(String(ac).toLowerCase().trim()));
        }
      });

      const bApps = validApplications.filter((a) => {
        const code = String(a.referredBy || '').toLowerCase().trim();
        const directBranch = String(a.branch || a.branchName || '').toLowerCase().trim();
        return bHrCodes.has(code) || (bLower && directBranch === bLower);
      });

      const selected = bApps.filter((a) => {
        const s = String(a.status || '').toLowerCase().trim();
        return ['selected', 'converted', 'hired', 'joined', 'joined manipal'].includes(s) || s.includes('select');
      });

      // Filter IT Projects belonging to this branch
      const bProjects = (itProjects || []).filter((p) => {
        const pBranch = String(p.branch || '').toLowerCase().trim();
        return (
          p.branchManagerId === b.id ||
          (bLower && (pBranch === bLower || pBranch.includes(bLower) || bLower.includes(pBranch)))
        );
      });

      // Group projects by projectName
      const projectMap = new Map();
      bProjects.forEach((p) => {
        const pName = (p.projectName || 'General Project').trim();
        const key = pName.toLowerCase();
        if (!projectMap.has(key)) {
          projectMap.set(key, {
            id: p.id || key,
            name: pName,
            branch: p.branch,
            description: p.description || '',
            deadline: p.deadline || '',
            status: p.status || 'In Progress',
            members: [],
          });
        }
        const proj = projectMap.get(key);
        proj.members.push({
          id: p.id,
          name: p.memberName,
          role: p.memberRole || 'Developer',
          status: p.status || 'In Progress',
          deadline: p.deadline || '',
          description: p.description || '',
          emailProofUrl: p.emailProofUrl || '',
        });
        if (p.status === 'Completed' && proj.status !== 'In Progress') {
          proj.status = 'Completed';
        }
        if (p.status === 'In Progress') {
          proj.status = 'In Progress';
        }
      });
      const groupedProjects = Array.from(projectMap.values());

      // Group by Employee / Member
      const memberMap = new Map();
      bProjects.forEach((p) => {
        const mName = (p.memberName || '').trim();
        if (!mName) return;
        const key = mName.toLowerCase();
        if (!memberMap.has(key)) {
          memberMap.set(key, {
            name: mName,
            role: p.memberRole || 'Developer',
            branch: p.branch,
            projects: [],
          });
        }
        memberMap.get(key).projects.push({
          id: p.id,
          name: p.projectName,
          role: p.memberRole || 'Developer',
          status: p.status || 'In Progress',
          deadline: p.deadline || '',
          projectLink: p.projectLink || '',
        });
      });
      const groupedMembers = Array.from(memberMap.values());

      return {
        branchId: b.id,
        branchName: b.branch || 'Branch',
        managerName: b.name || 'Branch Manager',
        location: b.location || b.branch || 'Branch Office',
        totalTls: bTls.length,
        totalHrs: allBranchHrs.length,
        totalApplications: bApps.length,
        selectedCandidates: selected.length,
        itProjectsCount: groupedProjects.length,
        itMembersCount: groupedMembers.length,
        groupedProjects,
        groupedMembers,
      };
    });
  }, [branchManagers, teamLeaders, hrs, validApplications, itProjects]);

  const topApplicationsReceived = useMemo(() => {
    return [...hrLeaderboardStats]
      .sort((a, b) => {
        if (b.totalSourced !== a.totalSourced) {
          return b.totalSourced - a.totalSourced;
        }
        return (a.earliestSourcedTime || Infinity) - (b.earliestSourcedTime || Infinity);
      });
  }, [hrLeaderboardStats]);

  const topSelected = useMemo(() => {
    return [...hrLeaderboardStats]
      .sort((a, b) => {
        if (b.totalSelected !== a.totalSelected) {
          return b.totalSelected - a.totalSelected;
        }
        return (a.earliestSelectedTime || Infinity) - (b.earliestSelectedTime || Infinity);
      });
  }, [hrLeaderboardStats]);

  const topClosers = useMemo(() => {
    return [...hrLeaderboardStats]
      .sort((a, b) => {
        if (b.totalClosed !== a.totalClosed) {
          return b.totalClosed - a.totalClosed;
        }
        return (a.earliestClosedTime || Infinity) - (b.earliestClosedTime || Infinity);
      });
  }, [hrLeaderboardStats]);

  // Rank badge and avatar styling for leaderboards
  const getRankBadgeStyle = (index) => {
    if (index === 0) {
      return {
        avatarBg: '#fef08a',
        avatarBorder: '#eab308',
        avatarText: '#a16207',
        badgeBg: '#eab308',
      };
    }
    if (index === 1) {
      return {
        avatarBg: '#e2e8f0',
        avatarBorder: '#94a3b8',
        avatarText: '#475569',
        badgeBg: '#64748b',
      };
    }
    if (index === 2) {
      return {
        avatarBg: '#fed7aa',
        avatarBorder: '#f97316',
        avatarText: '#9a3412',
        badgeBg: '#ea580c',
      };
    }
    return {
      avatarBg: '#f1f5f9',
      avatarBorder: '#e2e8f0',
      avatarText: '#64748b',
      badgeBg: '#64748b',
    };
  };

  // 10 Banks Grouping (Matching Website AdminDashboard)
  const adminBankGroups = useMemo(() => {
    const knownBanks = [
      'Aditya Birla Capital',
      'Bandhan Bank',
      'Kotak Mahindra Bank',
      'IDFC First Bank',
      'Axis Bank',
      'Mahindra Finance',
      'YES Bank',
      'HDFC Life',
      'TATA AIG',
      'Suryoday Small Finance Bank',
      'Hero Housing Finance',
    ];

    const map = {};
    knownBanks.forEach((name) => {
      map[name] = {
        bankName: name,
        logo: getBankLogo(name),
        totalCount: 0,
        processing: 0,
        interview: 0,
        document: 0,
        selected: 0,
        closed: 0,
        rejected: 0,
        applications: [],
      };
    });

    validApplications.forEach((app) => {
      const bName = getNormalizedBankName(app.companyName);
      if (!map[bName]) {
        map[bName] = {
          bankName: bName,
          logo: getBankLogo(bName),
          totalCount: 0,
          processing: 0,
          interview: 0,
          document: 0,
          selected: 0,
          closed: 0,
          rejected: 0,
          applications: [],
        };
      }

      map[bName].totalCount++;
      map[bName].applications.push(app);

      const cat = getBankAppCategoryStatus(app, interviews);
      if (cat === 'selected') map[bName].selected++;
      else if (cat === 'closed') map[bName].closed++;
      else if (cat === 'rejected') map[bName].rejected++;
      else if (cat === 'interview') map[bName].interview++;
      else if (cat === 'document') map[bName].document++;
      else map[bName].processing++;
    });

    return Object.values(map).sort((a, b) => b.totalCount - a.totalCount || a.bankName.localeCompare(b.bankName));
  }, [validApplications, interviews]);

  // Selected Bank Object & its Candidates
  const selectedAdminBankObj = useMemo(() => {
    if (!selectedBankForDashboard) return null;
    return (
      adminBankGroups.find(
        (b) => b.bankName.toLowerCase() === selectedBankForDashboard.toLowerCase()
      ) || {
        bankName: selectedBankForDashboard,
        logo: getBankLogo(selectedBankForDashboard),
        totalCount: 0,
        processing: 0,
        interview: 0,
        document: 0,
        selected: 0,
        closed: 0,
        rejected: 0,
        applications: [],
      }
    );
  }, [adminBankGroups, selectedBankForDashboard]);

  // Filter candidates for the selected bank
  const filteredDashboardBankCandidates = useMemo(() => {
    if (!selectedBankForDashboard) return [];

    let list = validApplications.filter((app) => {
      const appBank = getNormalizedBankName(app.companyName);
      return appBank.toLowerCase() === selectedBankForDashboard.toLowerCase();
    });

    // Filter by specific job role if selected
    if (selectedBankJobRole && selectedBankJobRole !== 'all') {
      const targetRole = selectedBankJobRole.trim().toLowerCase();
      list = list.filter((app) => {
        const appJob = String(app.jobTitle || app.title || '').trim().toLowerCase();
        return appJob === targetRole;
      });
    }

    // Status Filter
    if (dashboardBankStatusFilter !== 'all') {
      list = list.filter((app) => {
        const cat = getBankAppCategoryStatus(app, interviews);
        return cat === dashboardBankStatusFilter;
      });
    }

    // Search query
    if (dashboardBankSearch.trim()) {
      const q = dashboardBankSearch.toLowerCase().trim();
      list = list.filter((app) => {
        const name = String(app.candidateName || app.candidateDetails?.name || '').toLowerCase();
        const mobile = String(app.candidateMobile || app.candidateDetails?.mobile || '').toLowerCase();
        const email = String(app.candidateEmail || app.candidateDetails?.email || '').toLowerCase();
        const role = String(app.jobTitle || '').toLowerCase();
        const ref = String(app.referredBy || '').toLowerCase();
        return name.includes(q) || mobile.includes(q) || email.includes(q) || role.includes(q) || ref.includes(q);
      });
    }

    return list;
  }, [validApplications, selectedBankForDashboard, selectedBankJobRole, dashboardBankStatusFilter, dashboardBankSearch, interviews]);

  // Group active jobs under the selected bank
  const selectedBankJobGroups = useMemo(() => {
    if (!selectedBankForDashboard) return [];

    const bankApps = validApplications.filter((app) => {
      const appBank = getNormalizedBankName(app.companyName);
      return appBank.toLowerCase() === selectedBankForDashboard.toLowerCase();
    });

    const jobMap = {};

    (jobs || []).forEach((j) => {
      const bName = getNormalizedBankName(j.companyName || '');
      if (bName.toLowerCase() === selectedBankForDashboard.toLowerCase()) {
        const title = String(j.title || '').trim();
        if (title && !jobMap[title.toLowerCase()]) {
          jobMap[title.toLowerCase()] = {
            jobTitle: title,
            jobId: j.id || j._id,
            totalCount: 0,
            processing: 0,
            interview: 0,
            document: 0,
            selected: 0,
            closed: 0,
            rejected: 0,
            applications: [],
          };
        }
      }
    });

    bankApps.forEach((app) => {
      const rawTitle = String(app.jobTitle || app.title || 'Banking Executive').trim();
      const key = rawTitle.toLowerCase();
      if (!jobMap[key]) {
        jobMap[key] = {
          jobTitle: rawTitle,
          jobId: app.jobId || null,
          totalCount: 0,
          processing: 0,
          interview: 0,
          document: 0,
          selected: 0,
          closed: 0,
          rejected: 0,
          applications: [],
        };
      }

      jobMap[key].totalCount++;
      jobMap[key].applications.push(app);

      const cat = getBankAppCategoryStatus(app, interviews);
      if (cat === 'selected') jobMap[key].selected++;
      else if (cat === 'closed') jobMap[key].closed++;
      else if (cat === 'rejected') jobMap[key].rejected++;
      else if (cat === 'interview') jobMap[key].interview++;
      else if (cat === 'document') jobMap[key].document++;
      else jobMap[key].processing++;
    });

    return Object.values(jobMap).sort((a, b) => b.totalCount - a.totalCount);
  }, [validApplications, jobs, selectedBankForDashboard, interviews]);

  // Active Job Detail Object
  const activeBankJobObj = useMemo(() => {
    if (!selectedBankJobRole) return null;
    if (selectedBankJobRole === 'all') {
      return {
        jobTitle: 'All Roles Combined',
        totalCount: selectedAdminBankObj?.totalCount || 0,
        processing: selectedAdminBankObj?.processing || 0,
        interview: selectedAdminBankObj?.interview || 0,
        selected: selectedAdminBankObj?.selected || 0,
        closed: selectedAdminBankObj?.closed || 0,
        rejected: selectedAdminBankObj?.rejected || 0,
      };
    }
    return (
      selectedBankJobGroups.find(
        (j) => j.jobTitle.trim().toLowerCase() === selectedBankJobRole.trim().toLowerCase()
      ) || {
        jobTitle: selectedBankJobRole,
        totalCount: filteredDashboardBankCandidates.length,
        processing: 0,
        interview: 0,
        selected: 0,
        closed: 0,
        rejected: 0,
      }
    );
  }, [selectedBankJobRole, selectedBankJobGroups, selectedAdminBankObj, filteredDashboardBankCandidates.length]);

  // 11 KPI Cards matching Web Layout & Styling
  const kpiCards = [
    {
      id: 'applications',
      iconText: '📋',
      value: validApplications.length,
      label: 'Applications Received',
      bg: '#fffbeb',
      border: '#fcd34d',
      iconBg: '#fef3c7',
      valueColor: '#78350f',
      labelColor: '#78350f',
      onPress: () => onNavigateTab && onNavigateTab('applications'),
    },
    {
      id: 'candidates',
      iconText: '👥',
      value: totalCandidates,
      label: 'Total Candidates',
      bg: '#f0fdfa',
      border: '#5eead4',
      iconBg: '#ccfbf1',
      valueColor: '#134e4a',
      labelColor: '#134e4a',
      onPress: () => onNavigateTab && onNavigateTab('applications'),
    },
    {
      id: 'processing',
      iconText: '⏱️',
      value: processingCount < 10 ? `0${processingCount}` : processingCount,
      label: 'Processing',
      bg: '#e0e7ff',
      border: '#a5b4fc',
      iconBg: '#c7d2fe',
      valueColor: '#312e81',
      labelColor: '#312e81',
      onPress: () => onNavigateTab && onNavigateTab('applications', 'Processing'),
    },
    {
      id: 'interviews',
      iconText: '📅',
      value: activeInterviews.length,
      label: 'Interviews Scheduled',
      bg: '#fdf4ff',
      border: '#f0abfc',
      iconBg: '#fae8ff',
      valueColor: '#701a75',
      labelColor: '#701a75',
      onPress: () => onNavigateTab && onNavigateTab('interviews'),
    },
    {
      id: 'document',
      iconText: '📄',
      value: docSubmissionCount,
      label: 'Document Submitted',
      bg: '#ecfeff',
      border: '#67e8f9',
      iconBg: '#cffafe',
      valueColor: '#164e63',
      labelColor: '#164e63',
      onPress: () => onNavigateTab && onNavigateTab('applications', 'Document Submission'),
    },
    {
      id: 'enrollment',
      iconText: '📝',
      value: validApplications.filter(a => String(a.status || '').toLowerCase().trim() === 'enrollment').length,
      label: 'Enrollment',
      bg: '#eef2ff',
      border: '#a5b4fc',
      iconBg: '#e0e7ff',
      valueColor: '#312e81',
      labelColor: '#312e81',
      onPress: () => onNavigateTab && onNavigateTab('applications', 'Enrollment'),
    },
    {
      id: 'selected',
      iconText: '🎯',
      value: selectedCount,
      label: 'Selected',
      bg: '#ecfdf5',
      border: '#a7f3d0',
      iconBg: '#d1fae5',
      valueColor: '#064e3b',
      labelColor: '#064e3b',
      onPress: () => onNavigateTab && onNavigateTab('applications', 'Selected'),
    },
    {
      id: 'closed',
      iconText: '🤝',
      value: validApplications.filter(isApplicationClosed).length,
      label: 'Closed',
      bg: '#eef2ff',
      border: '#a5b4fc',
      iconBg: '#e0e7ff',
      valueColor: '#312e81',
      labelColor: '#312e81',
      onPress: () => onNavigateTab && onNavigateTab('applications', 'Closed'),
    },
    {
      id: 'rejected',
      iconText: '❌',
      value: rejectedCount,
      label: 'Rejected',
      bg: '#fef2f2',
      border: '#fca5a5',
      iconBg: '#fee2e2',
      valueColor: '#7f1d1d',
      labelColor: '#7f1d1d',
      onPress: () => onNavigateTab && onNavigateTab('applications', 'Rejected'),
    },
    {
      id: 'joined_manipal_training',
      iconText: '🎓',
      value: validApplications.filter(a => String(a.status || '').toLowerCase().trim() === 'joined in manipal training').length,
      label: 'Joined in Manipal Training',
      bg: '#eff6ff',
      border: '#93c5fd',
      iconBg: '#dbeafe',
      valueColor: '#1e3a8a',
      labelColor: '#1e3a8a',
      onPress: () => onNavigateTab && onNavigateTab('applications', 'Joined in Manipal Training'),
    },
    {
      id: 'joined_cracket_training',
      iconText: '⚡',
      value: validApplications.filter(a => ['joined in cracket training', 'joined in cracked training'].includes(String(a.status || '').toLowerCase().trim())).length,
      label: 'Joined in Cracket Training',
      bg: '#f5f3ff',
      border: '#c4b5fd',
      iconBg: '#ede9fe',
      valueColor: '#4c1d95',
      labelColor: '#4c1d95',
      onPress: () => onNavigateTab && onNavigateTab('applications', 'Joined in Cracket Training'),
    },
    {
      id: 'loan_finished',
      iconText: '✅',
      value: validApplications.filter(a => String(a.status || '').toLowerCase().trim() === 'loan process finished').length,
      label: 'Loan Process Finished',
      bg: '#ecfdf5',
      border: '#6ee7b7',
      iconBg: '#d1fae5',
      valueColor: '#065f46',
      labelColor: '#065f46',
      onPress: () => onNavigateTab && onNavigateTab('applications', 'Loan Process Finished'),
    },
    {
      id: 'loan_dropped',
      iconText: '⚠️',
      value: validApplications.filter(a => String(a.status || '').toLowerCase().trim() === 'loan process dropped').length,
      label: 'Loan Process Dropped',
      bg: '#fff7ed',
      border: '#fdba74',
      iconBg: '#ffedd5',
      valueColor: '#9a3412',
      labelColor: '#9a3412',
      onPress: () => onNavigateTab && onNavigateTab('applications', 'Loan Process Dropped'),
    },
    {
      id: 'training_dropped',
      iconText: '🚫',
      value: validApplications.filter(a => String(a.status || '').toLowerCase().trim() === 'training dropped').length,
      label: 'Training Dropped',
      bg: '#fffbeb',
      border: '#fcd34d',
      iconBg: '#fef3c7',
      valueColor: '#92400e',
      labelColor: '#92400e',
      onPress: () => onNavigateTab && onNavigateTab('applications', 'Training Dropped'),
    },
    {
      id: 'jobs',
      iconText: '💼',
      value: totalJobs,
      label: `Total Jobs (${activeJobs} Active)`,
      bg: '#eff6ff',
      border: '#93c5fd',
      iconBg: '#dbeafe',
      valueColor: '#1e3a8a',
      labelColor: '#1e3a8a',
      onPress: () => onNavigateTab && onNavigateTab('jobs'),
    },
    {
      id: 'incentives',
      iconText: '💰',
      value: `₹${upcomingIncentives.toLocaleString('en-IN')}`,
      label: 'HR Upcoming Incentives',
      bg: '#fef3c7',
      border: '#fde68a',
      iconBg: '#fde68a',
      valueColor: '#92400e',
      labelColor: '#92400e',
      onPress: () => {
        setSelectedHrForUpcoming(null);
        setViewUpcomingIncentives(true);
      },
    },
    {
      id: 'clicks',
      iconText: '🖱️',
      value: grandTotalClicks.toLocaleString('en-IN'),
      label: 'Total Link Clicks',
      subText: `HRs: ${totalHrClicks + totalAgentClicks} • Direct: ${effectiveDirectClicks}`,
      bg: '#eef2ff',
      border: '#c7d2fe',
      iconBg: '#e0e7ff',
      valueColor: '#312e81',
      labelColor: '#312e81',
      onPress: () => onNavigateTab && onNavigateTab('reports'),
    },
    {
      id: 'manipal',
      iconText: '🏦',
      value: manipalPayoutCandidates.length,
      label: 'Manipal Payout Status',
      subText: `✓ Paid: ${manipalPaidCount}  ⏳ Pending: ${manipalPendingCount}`,
      bg: '#f0fdf4',
      border: '#a7f3d0',
      iconBg: '#d1fae5',
      valueColor: '#065f46',
      labelColor: '#065f46',
      onPress: () => onNavigateTab && onNavigateTab('applications'),
    },
    {
      id: 'incentive_payouts',
      iconText: '💸',
      value: `₹${(walletSummary.totalPayable || 0).toLocaleString('en-IN')}`,
      label: 'Incentive Payouts',
      subText: `👥 ${walletSummary.usersCount || 0} HRs • Paid: ₹${(walletSummary.totalPaid || 0).toLocaleString('en-IN')}`,
      bg: '#fff7ed',
      border: '#fed7aa',
      iconBg: '#ffedd5',
      valueColor: '#7c2d12',
      labelColor: '#7c2d12',
      onPress: () => {
        setExpandedWalletUserId(null);
        setIncentivePayoutSearch('');
        setViewIncentivePayouts(true);
      },
    },
    {
      id: 'ads',
      iconText: '📢',
      value: 'Ads & Leads',
      label: 'Digital Ad Campaigns',
      subText: 'Spend, Leads, Apps & CPL',
      bg: '#eff6ff',
      border: '#bfdbfe',
      iconBg: '#dbeafe',
      valueColor: '#1e40af',
      labelColor: '#1e40af',
      onPress: () => onNavigateTab && onNavigateTab('ads'),
    },
  ];

  // Chunk KPI Cards into 2-column rows
  const kpiRows = [];
  for (let i = 0; i < kpiCards.length; i += 2) {
    kpiRows.push(kpiCards.slice(i, i + 2));
  }

  // -------------------------------------------------------------
  // VIEW: INCENTIVE PAYOUTS BREAKDOWN SCREEN
  // -------------------------------------------------------------
  if (viewIncentivePayouts) {
    const filteredWalletUsers = (walletSummary.users || []).filter((u) => {
      const q = incentivePayoutSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        (u.name || '').toLowerCase().includes(q) ||
        (u.referralCode || '').toLowerCase().includes(q) ||
        (u.credits || []).some((c) => (c.candidateName || '').toLowerCase().includes(q))
      );
    });

    return (
      <View style={styles.container}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <View style={styles.headerBanner}>
            <View style={styles.headerTitleWrap}>
              <Text style={styles.bannerTitle}>Incentive Payouts ({walletSummary.usersCount || 0})</Text>
              <Text style={styles.bannerSub}>
                To Pay: ₹{(walletSummary.totalPayable || 0).toLocaleString('en-IN')} • Earned: ₹{(walletSummary.totalEarned || 0).toLocaleString('en-IN')} • Paid: ₹{(walletSummary.totalPaid || 0).toLocaleString('en-IN')}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.upcomingBackBtn}
              onPress={() => setViewIncentivePayouts(false)}
              activeOpacity={0.7}
            >
              <Text style={styles.upcomingBackBtnText}>← Back to Dashboard</Text>
            </TouchableOpacity>
          </View>

          <View style={{ backgroundColor: '#ffffff', borderRadius: 12, padding: 10, marginBottom: 12, borderWidth: 1, borderColor: '#e2e8f0' }}>
            <TextInput
              value={incentivePayoutSearch}
              onChangeText={setIncentivePayoutSearch}
              placeholder="Search HR / Partner name, code, or candidate..."
              placeholderTextColor="#94a3b8"
              style={{ fontSize: 13, color: '#0f172a', paddingVertical: 4, paddingHorizontal: 6 }}
            />
          </View>

          <View style={styles.upcomingCardContainer}>
            <View style={styles.upcomingTableHeader}>
              <Text style={[styles.upcomingThText, { flex: 1.4 }]}>HR / Partner</Text>
              <Text style={[styles.upcomingThText, { flex: 1, textAlign: 'right' }]}>Wallet (To Pay)</Text>
            </View>
            {filteredWalletUsers.length === 0 ? (
              <View style={styles.upcomingEmptyBox}>
                <Text style={styles.upcomingEmptyText}>No incentive payout records found.</Text>
              </View>
            ) : (
              filteredWalletUsers.map((u) => {
                const isExpanded = expandedWalletUserId === u.userId;
                return (
                  <View key={u.userId} style={{ borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}>
                    <TouchableOpacity
                      style={styles.upcomingHrRow}
                      onPress={() => setExpandedWalletUserId(isExpanded ? null : u.userId)}
                      activeOpacity={0.7}
                    >
                      <View style={{ flex: 1.4, paddingRight: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                          <Text style={styles.upcomingHrName}>{u.name}</Text>
                          <View style={styles.upcomingRoleBadge}>
                            <Text style={styles.upcomingRoleText}>{String(u.role || 'HR').toUpperCase()}</Text>
                          </View>
                        </View>
                        <Text style={styles.upcomingHrCode}>{u.referralCode || 'N/A'}</Text>
                        <Text style={{ fontSize: 11, color: '#2563eb', fontWeight: '600', marginTop: 2 }}>
                          {u.creditCount || 0} Selected {u.creditCount === 1 ? 'Candidate' : 'Candidates'} {isExpanded ? '▲' : '▼'}
                        </Text>
                      </View>
                      <View style={{ flex: 1, alignItems: 'flex-end', justifyContent: 'center' }}>
                        <Text style={[styles.upcomingAmountText, { color: '#c2410c' }]}>₹{(u.walletBalance || 0).toLocaleString('en-IN')}</Text>
                        <Text style={styles.upcomingCountText}>Paid: ₹{(u.totalWithdrawn || 0).toLocaleString('en-IN')}</Text>
                      </View>
                    </TouchableOpacity>
                    {isExpanded && (
                      <View style={{ backgroundColor: '#fffbeb', padding: 10, paddingHorizontal: 14 }}>
                        {(u.credits || []).map((c) => {
                          const closedLabel = c.closedDate
                            ? new Date(c.closedDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                            : '';
                          return (
                            <View
                              key={c.id}
                              style={{
                                flexDirection: 'row',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                paddingVertical: 7,
                                borderBottomWidth: 1,
                                borderBottomColor: '#fde68a',
                              }}
                            >
                              <View style={{ flex: 1, paddingRight: 8 }}>
                                <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#0f172a' }}>
                                  {c.candidateName || 'Candidate'}
                                </Text>
                                <Text style={{ fontSize: 11, color: '#1d4ed8', fontWeight: '600', marginTop: 2 }}>
                                  {c.bankName ? `🏦 ${c.bankName}` : '🏦 Bank N/A'}{c.jobTitle ? `  •  💼 ${c.jobTitle}` : ''}
                                </Text>
                                {closedLabel ? (
                                  <Text style={{ fontSize: 10.5, color: '#64748b', marginTop: 1 }}>
                                    📅 Closed: {closedLabel}
                                  </Text>
                                ) : null}
                              </View>
                              <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#059669' }}>
                                +₹{(c.amount || 0).toLocaleString('en-IN')}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
      </View>
    );
  }

  // -------------------------------------------------------------
  // VIEW: HR UPCOMING INCENTIVES SCREEN
  // -------------------------------------------------------------
  if (viewUpcomingIncentives) {
    return (
      <View style={styles.container}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {/* Header */}
          <View style={styles.headerBanner}>
            <View style={styles.headerTitleWrap}>
              <Text style={styles.bannerTitle}>HR Upcoming Incentives</Text>
              <Text style={styles.bannerSub}>
                Track candidate applications that are currently in process and their expected incentives.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.upcomingBackBtn}
              onPress={() => {
                if (selectedHrForUpcoming) {
                  setSelectedHrForUpcoming(null);
                } else {
                  setViewUpcomingIncentives(false);
                }
              }}
              activeOpacity={0.7}
            >
              <Text style={styles.upcomingBackBtnText}>
                {selectedHrForUpcoming ? '← Back to HR List' : '← Back to Dashboard'}
              </Text>
            </TouchableOpacity>
          </View>

          {!selectedHrForUpcoming ? (
            <View style={styles.upcomingCardContainer}>
              <View style={styles.upcomingTableHeader}>
                <Text style={[styles.upcomingThText, { flex: 1.4 }]}>HR Details</Text>
                <Text style={[styles.upcomingThText, { flex: 1, textAlign: 'right' }]}>Upcoming & Action</Text>
              </View>
              {upcomingIncentivesData.length === 0 ? (
                <View style={styles.upcomingEmptyBox}>
                  <Text style={styles.upcomingEmptyText}>No upcoming incentives found.</Text>
                </View>
              ) : (
                upcomingIncentivesData.map((item, idx) => (
                  <View key={item.hr?.id || idx} style={styles.upcomingHrRow}>
                    <View style={{ flex: 1.4, paddingRight: 8 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                        <Text style={styles.upcomingHrName}>{item.hrName}</Text>
                        <View style={styles.upcomingRoleBadge}>
                          <Text style={styles.upcomingRoleText}>{String(item.hr?.role || 'HR').toUpperCase()}</Text>
                        </View>
                      </View>
                      <Text style={styles.upcomingHrCode}>{item.hr?.referralCode || 'N/A'}</Text>
                      <Text style={styles.upcomingHrEmail}>{item.hr?.email || 'N/A'}</Text>
                    </View>
                    <View style={{ flex: 1, alignItems: 'flex-end', justifyContent: 'center' }}>
                      <Text style={styles.upcomingAmountText}>₹{item.upcomingAmount.toLocaleString('en-IN')}</Text>
                      <Text style={styles.upcomingCountText}>{item.upcomingCount} in process</Text>
                      <TouchableOpacity
                        style={styles.viewCandidatesBtn}
                        onPress={() => setSelectedHrForUpcoming(item)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.viewCandidatesBtnText}>View Candidates →</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </View>
          ) : (
            <View style={{ paddingHorizontal: 16 }}>
              <View style={styles.upcomingDetailHeaderCard}>
                <Text style={styles.upcomingDetailTitle}>Upcoming Candidates for {selectedHrForUpcoming.hrName}</Text>
                <Text style={styles.upcomingDetailSub}>
                  Total Pipeline Value:{' '}
                  <Text style={{ fontWeight: '800', color: '#b45309' }}>
                    ₹{selectedHrForUpcoming.upcomingAmount.toLocaleString('en-IN')}
                  </Text>{' '}
                  ({selectedHrForUpcoming.upcomingCount} candidates)
                </Text>
              </View>

              {selectedHrForUpcoming.applications.map((app) => (
                <View key={app.id || app._id} style={styles.appCard}>
                  <View style={styles.cardTopRow}>
                    <Text style={styles.appNumberText}>{app.applicationNumber || `#APP-${String(app.id || app._id).slice(-6)}`}</Text>
                    <StatusBadge status={app.status || 'Applied'} size="small" app={app} />
                  </View>
                  <Text style={styles.candidateName}>{app.candidateName || app.candidateDetails?.name || 'Candidate'}</Text>
                  <Text style={styles.jobTitle}>{app.jobTitle || 'Role'}</Text>
                  <Text style={styles.companyName}>{app.companyName || 'Corporate Partner'}</Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </View>
    );
  }

  // -------------------------------------------------------------
  // VIEW: BANK CANDIDATES PIPELINE (When Bank Card is tapped)
  // -------------------------------------------------------------
  if (selectedBankForDashboard && selectedAdminBankObj) {
    const bankStyle = getBankBrandStyle(selectedBankForDashboard);

    return (
      <View style={styles.container}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {/* Back Navigation Bar */}
          <View style={styles.bankTopNav}>
            {selectedBankJobRole ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                <TouchableOpacity
                  style={styles.bankBackBtn}
                  onPress={() => setSelectedBankJobRole(null)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.bankBackBtnText}>← Back to ${selectedBankForDashboard} Job Roles</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.bankBackBtn, { backgroundColor: '#f1f5f9' }]}
                  onPress={() => {
                    setSelectedBankForDashboard(null);
                    setSelectedBankJobRole(null);
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.bankBackBtnText, { color: '#475569' }]}>All Banks</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.bankBackBtn}
                onPress={() => {
                  setSelectedBankForDashboard(null);
                  setSelectedBankJobRole(null);
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.bankBackBtnText}>← Back to Dashboard Overview</Text>
              </TouchableOpacity>
            )}
          </View>

          {!selectedBankJobRole ? (
            /* STAGE 1: Job Roles KPI Cards for selected bank */
            <View>
              {/* Hero Banner with Bank Branding */}
              <View style={[styles.bankHeroBanner, { backgroundColor: bankStyle.bg }]}>
                <View style={styles.bankHeroTopRow}>
                  <View style={styles.bankHeroLogoBox}>
                    <Image
                      source={selectedAdminBankObj.logo}
                      style={styles.bankHeroLogo}
                      resizeMode="contain"
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.bankHeroTitle}>{selectedAdminBankObj.bankName}</Text>
                    <Text style={styles.bankHeroSub}>Banking Partner • Select a Job Role Below</Text>
                  </View>
                  <View style={styles.bankHeroBadge}>
                    <Text style={styles.bankHeroBadgeText}>
                      {selectedAdminBankObj.totalCount} Applied
                    </Text>
                  </View>
                </View>

                {/* Status Pills */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bankFilterScroll}>
                  <View style={styles.bankFilterPill}>
                    <Text style={styles.bankFilterPillText}>Total: {selectedAdminBankObj.totalCount}</Text>
                  </View>
                  <View style={styles.bankFilterPill}>
                    <Text style={styles.bankFilterPillText}>⏳ Processing: {selectedAdminBankObj.processing}</Text>
                  </View>
                  <View style={styles.bankFilterPill}>
                    <Text style={styles.bankFilterPillText}>📅 Interview: {selectedAdminBankObj.interview}</Text>
                  </View>
                  <View style={styles.bankFilterPill}>
                    <Text style={styles.bankFilterPillText}>✓ Selected: {selectedAdminBankObj.selected}</Text>
                  </View>
                  <View style={styles.bankFilterPill}>
                    <Text style={styles.bankFilterPillText}>🔒 Closed: {selectedAdminBankObj.closed}</Text>
                  </View>
                </ScrollView>
              </View>

              {/* Section Header */}
              <View style={{ marginHorizontal: 16, marginTop: 16, marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a' }}>
                    💼 Select a Job Role ({selectedBankJobGroups.length} Roles)
                  </Text>
                  <Text style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                    Tap any job role to view candidates for that position.
                  </Text>
                </View>
                {selectedAdminBankObj.totalCount > 0 && (
                  <TouchableOpacity
                    onPress={() => setSelectedBankJobRole('all')}
                    style={{ backgroundColor: '#f1f5f9', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#334155' }}>View All</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Job Role Cards */}
              <View style={{ paddingHorizontal: 16 }}>
                {selectedBankJobGroups.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyIcon}>💼</Text>
                    <Text style={styles.emptyText}>No Job Roles Found</Text>
                    <Text style={styles.emptySubText}>No active jobs found for this bank.</Text>
                  </View>
                ) : (
                  selectedBankJobGroups.map((job) => (
                    <TouchableOpacity
                      key={job.jobTitle}
                      style={{
                        backgroundColor: bankStyle.bg,
                        borderRadius: 18,
                        padding: 16,
                        marginBottom: 14,
                        borderWidth: 1.5,
                        borderColor: 'rgba(255, 255, 255, 0.22)',
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: 4 },
                        shadowOpacity: 0.2,
                        shadowRadius: 8,
                        elevation: 4
                      }}
                      onPress={() => {
                        setSelectedBankJobRole(job.jobTitle);
                        setDashboardBankStatusFilter('all');
                        setDashboardBankSearch('');
                      }}
                      activeOpacity={0.85}
                    >
                      {/* Top Row: Icon + Subtitle + Applied Badge */}
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center', marginRight: 10 }}>
                            <Text style={{ fontSize: 18 }}>💼</Text>
                          </View>
                          <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.85)', fontWeight: '600' }}>
                            {selectedBankForDashboard} • Banking Role
                          </Text>
                        </View>
                        <View style={{ backgroundColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)' }}>
                          <Text style={{ fontSize: 12, fontWeight: '800', color: '#ffffff' }}>
                            {job.totalCount} Applied
                          </Text>
                        </View>
                      </View>

                      {/* Job Title - Full width with clean wrap without collision */}
                      <Text style={{ fontSize: 16, fontWeight: '800', color: '#ffffff', lineHeight: 22, marginBottom: 12 }}>
                        {job.jobTitle}
                      </Text>

                      {/* Status Pills (Colorful Translucent Badges matching Web Image 4) */}
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                        <View style={{ backgroundColor: 'rgba(254, 240, 138, 0.25)', borderColor: 'rgba(254, 240, 138, 0.45)', borderWidth: 1, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
                          <Text style={{ color: '#fef08a', fontSize: 11, fontWeight: '700' }}>⏳ Processing: {job.processing}</Text>
                        </View>
                        <View style={{ backgroundColor: 'rgba(233, 213, 255, 0.25)', borderColor: 'rgba(233, 213, 255, 0.45)', borderWidth: 1, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
                          <Text style={{ color: '#e9d5ff', fontSize: 11, fontWeight: '700' }}>📅 Interview: {job.interview}</Text>
                        </View>
                        <View style={{ backgroundColor: 'rgba(187, 247, 208, 0.25)', borderColor: 'rgba(187, 247, 208, 0.45)', borderWidth: 1, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
                          <Text style={{ color: '#bbf7d0', fontSize: 11, fontWeight: '800' }}>✓ Selected: {job.selected}</Text>
                        </View>
                        <View style={{ backgroundColor: 'rgba(134, 239, 172, 0.25)', borderColor: 'rgba(134, 239, 172, 0.45)', borderWidth: 1, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
                          <Text style={{ color: '#86efac', fontSize: 11, fontWeight: '800' }}>🔒 Closed: {job.closed || 0}</Text>
                        </View>
                        {job.rejected > 0 && (
                          <View style={{ backgroundColor: 'rgba(254, 202, 202, 0.25)', borderColor: 'rgba(254, 202, 202, 0.45)', borderWidth: 1, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
                            <Text style={{ color: '#fecaca', fontSize: 11, fontWeight: '700' }}>✕ Rejected: {job.rejected}</Text>
                          </View>
                        )}
                      </View>

                      {/* Footer CTA Row */}
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.2)', paddingTop: 10 }}>
                        <Text style={{ color: '#ffffff', fontSize: 13, fontWeight: '700' }}>View Candidates & Status</Text>
                        <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={{ color: '#ffffff', fontSize: 14, fontWeight: '800' }}>›</Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  ))
                )}
              </View>
            </View>
          ) : (
            /* STAGE 2: Candidate Cards for Selected Job Role */
            <View>

              {/* Hero Banner with Bank Branding */}
              <View style={[styles.bankHeroBanner, { backgroundColor: bankStyle.bg }]}>
                <View style={styles.bankHeroTopRow}>
                  <View style={styles.bankHeroLogoBox}>
                    <Image
                      source={selectedAdminBankObj.logo}
                      style={styles.bankHeroLogo}
                      resizeMode="contain"
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.bankHeroTitle}>{selectedAdminBankObj.bankName}</Text>
                    <Text style={styles.bankHeroSub}>Banking Partner • Candidate Pipeline</Text>
                  </View>
                  <View style={styles.bankHeroBadge}>
                    <Text style={styles.bankHeroBadgeText}>
                      {selectedAdminBankObj.totalCount} Applied
                    </Text>
                  </View>
                </View>

                {/* Filter Pills on Banner */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bankFilterScroll}>
                  <TouchableOpacity
                    style={[
                      styles.bankFilterPill,
                      dashboardBankStatusFilter === 'all' && styles.bankFilterPillActive,
                    ]}
                    onPress={() => setDashboardBankStatusFilter('all')}
                  >
                    <Text
                      style={[
                        styles.bankFilterPillText,
                        dashboardBankStatusFilter === 'all' && styles.bankFilterPillTextActive,
                      ]}
                    >
                      All ({selectedAdminBankObj.totalCount})
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.bankFilterPill,
                      dashboardBankStatusFilter === 'processing' && styles.bankFilterPillActive,
                    ]}
                    onPress={() => setDashboardBankStatusFilter('processing')}
                  >
                    <Text
                      style={[
                        styles.bankFilterPillText,
                        dashboardBankStatusFilter === 'processing' && styles.bankFilterPillTextActive,
                      ]}
                    >
                      ⏳ Processing ({selectedAdminBankObj.processing})
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.bankFilterPill,
                      dashboardBankStatusFilter === 'interview' && styles.bankFilterPillActive,
                    ]}
                    onPress={() => setDashboardBankStatusFilter('interview')}
                  >
                    <Text
                      style={[
                        styles.bankFilterPillText,
                        dashboardBankStatusFilter === 'interview' && styles.bankFilterPillTextActive,
                      ]}
                    >
                      📅 Interview ({selectedAdminBankObj.interview})
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.bankFilterPill,
                      dashboardBankStatusFilter === 'selected' && styles.bankFilterPillActive,
                    ]}
                    onPress={() => setDashboardBankStatusFilter('selected')}
                  >
                    <Text
                      style={[
                        styles.bankFilterPillText,
                        dashboardBankStatusFilter === 'selected' && styles.bankFilterPillTextActive,
                      ]}
                    >
                      ✓ Selected ({selectedAdminBankObj.selected})
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.bankFilterPill,
                      dashboardBankStatusFilter === 'closed' && styles.bankFilterPillActive,
                    ]}
                    onPress={() => setDashboardBankStatusFilter('closed')}
                  >
                    <Text
                      style={[
                        styles.bankFilterPillText,
                        dashboardBankStatusFilter === 'closed' && styles.bankFilterPillTextActive,
                      ]}
                    >
                      🔒 Closed ({selectedAdminBankObj.closed})
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.bankFilterPill,
                      dashboardBankStatusFilter === 'rejected' && styles.bankFilterPillActive,
                    ]}
                    onPress={() => setDashboardBankStatusFilter('rejected')}
                  >
                    <Text
                      style={[
                        styles.bankFilterPillText,
                        dashboardBankStatusFilter === 'rejected' && styles.bankFilterPillTextActive,
                      ]}
                    >
                      ✕ Rejected ({selectedAdminBankObj.rejected})
                    </Text>
                  </TouchableOpacity>
                </ScrollView>
              </View>

              {/* Search Box */}
              <View style={styles.bankSearchWrap}>
                <TextInput
                  style={styles.bankSearchInput}
                  placeholder={`Search ${selectedAdminBankObj.bankName} candidates...`}
                  placeholderTextColor="#94a3b8"
                  value={dashboardBankSearch}
                  onChangeText={setDashboardBankSearch}
                />
                {dashboardBankSearch.length > 0 && (
                  <TouchableOpacity onPress={() => setDashboardBankSearch('')}>
                    <Text style={{ fontSize: 16, color: '#94a3b8', paddingHorizontal: 8 }}>✕</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Candidates List */}
              <View style={{ paddingHorizontal: 16 }}>
                {filteredDashboardBankCandidates.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyIcon}>📂</Text>
                    <Text style={styles.emptyText}>No candidates match this filter</Text>
                    <Text style={styles.emptySubText}>
                      Try selecting "All" or clearing the search bar.
                    </Text>
                  </View>
                ) : (
                  filteredDashboardBankCandidates.map((app) => {
                    const appNumber = app.applicationNumber || `#APP-${String(app.id || app._id).slice(-6)}`;
                    const candidateMobile = app.candidateMobile || app.candidateDetails?.mobile || app.candidateDetails?.phone;
                    const candidateEmail = app.candidateEmail || app.candidateDetails?.email;

                    return (
                      <View key={app.id || app._id} style={styles.appCard}>
                        <View style={styles.cardTopRow}>
                          <Text style={styles.appNumberText}>{appNumber}</Text>
                          <StatusBadge status={app.status || 'Applied'} size="small" app={app} />
                        </View>

                        <Text style={styles.candidateName}>
                          {app.candidateName || app.candidateDetails?.name || 'Anonymous Candidate'}
                        </Text>
                        <Text style={styles.jobTitle}>{app.jobTitle || 'Role'}</Text>
                        <Text style={styles.companyName}>
                          {app.companyName} • {app.candidateLocation || app.jobLocation || 'India'}
                        </Text>

                        {/* Contact Pills */}
                        <View style={styles.badgeGrid}>
                          {candidateMobile ? (
                            <TouchableOpacity
                              style={[styles.badgePill, { backgroundColor: '#d1fae5' }]}
                              onPress={() => Linking.openURL(`tel:${candidateMobile}`)}
                              activeOpacity={0.7}
                            >
                              <Text style={[styles.badgePillText, { color: '#047857' }]}>
                                📱 {candidateMobile}
                              </Text>
                            </TouchableOpacity>
                          ) : null}

                          {candidateEmail ? (
                            <TouchableOpacity
                              style={[styles.badgePill, { backgroundColor: '#dbeafe' }]}
                              onPress={() => Linking.openURL(`mailto:${candidateEmail}`)}
                              activeOpacity={0.7}
                            >
                              <Text style={[styles.badgePillText, { color: '#1d4ed8' }]} numberOfLines={1}>
                                ✉️ {candidateEmail}
                              </Text>
                            </TouchableOpacity>
                          ) : null}

                          {app.candidateExperience ? (
                            <View style={[styles.badgePill, { backgroundColor: '#fce7f3' }]}>
                              <Text style={[styles.badgePillText, { color: '#be185d' }]}>
                                💼 Exp: {app.candidateExperience}
                              </Text>
                            </View>
                          ) : null}

                          {app.referredBy ? (
                            <View style={[styles.badgePill, { backgroundColor: '#fef3c7' }]}>
                              <Text style={[styles.badgePillText, { color: '#b45309' }]}>
                                👤 Ref: {app.referredBy}
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        {/* Action Buttons */}
                        <View style={styles.cardActionRow}>
                          <TouchableOpacity
                            style={styles.actionBtnSecondary}
                            onPress={() => {
                              setSelectedApp(app);
                              setScheduleModalVisible(true);
                            }}
                            activeOpacity={0.7}
                          >
                            <Text style={styles.actionBtnSecondaryText}>📅 Schedule</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.actionBtnPrimary}
                            onPress={() => {
                              setSelectedApp(app);
                              setStatusModalVisible(true);
                            }}
                            activeOpacity={0.7}
                          >
                            <Text style={styles.actionBtnPrimaryText}>⚡ Update Status</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            </View>
          )}
        </ScrollView>

        {/* Modals */}
        <UpdateStatusModal
          visible={statusModalVisible}
          application={selectedApp}
          onUpdateStatus={async (appId, newStatus, adminNotes, extra) => {
            await applicationService.updateApplicationStatus(appId, newStatus, adminNotes, null, extra);
          }}
          onClose={() => {
            setStatusModalVisible(false);
            setSelectedApp(null);
          }}
          onSuccess={() => {
            setStatusModalVisible(false);
            setSelectedApp(null);
            fetchDashboardData();
          }}
        />

        <ScheduleInterviewModal
          visible={scheduleModalVisible}
          application={selectedApp}
          onClose={() => {
            setScheduleModalVisible(false);
            setSelectedApp(null);
          }}
          onSuccess={() => {
            setScheduleModalVisible(false);
            setSelectedApp(null);
            fetchDashboardData();
          }}
        />
      </View>
    );
  }

  // -------------------------------------------------------------
  // MAIN VIEW: 1-TO-1 WEBSITE DASHBOARD OVERVIEW
  // -------------------------------------------------------------
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Loading Recruitment Dashboard...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={{ flex: 1 }}
        nestedScrollEnabled={true}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Title Section Matching Web */}
        <View style={styles.headerBanner}>
          <View style={styles.headerTitleWrap}>
            <Text style={styles.bannerTitle}>Recruitment Dashboard Overview</Text>
            <Text style={styles.bannerSub}>
              Live candidate applications, job metrics, and interview tracking.
            </Text>
          </View>
          <TouchableOpacity style={styles.refreshBtn} onPress={onRefresh} activeOpacity={0.7}>
            <Text style={styles.refreshIcon}>🔄</Text>
            <Text style={styles.refreshBtnText}>Refresh Stats</Text>
          </TouchableOpacity>
        </View>

        {/* 4-Slide Hero Carousel (Last Month Close, Upcoming Closures, This Month, Today) */}
        <View style={{ paddingHorizontal: 16, paddingTop: 14 }}>
          <UnlockPendingBanner userRole="admin" currentUser={currentUser} />
          <HrProfileSpotlightCarousel hrs={hrs} allApplications={allApplications} currentUser={currentUser} showAllBranches={true} autoPlay={false} />
        </View>

        {/* 11 KPI Cards in 2-Column Mobile-Adaptive Grid */}
        <View style={styles.kpiGrid}>
          {kpiRows.map((row, rowIdx) => (
            <View key={rowIdx} style={styles.kpiRow}>
              {row.map((card) => (
                <TouchableOpacity
                  key={card.id}
                  style={[
                    styles.kpiCard,
                    {
                      backgroundColor: card.bg,
                      borderColor: card.border,
                    },
                  ]}
                  onPress={card.onPress}
                  activeOpacity={0.75}
                >
                  <View style={[styles.kpiIconBox, { backgroundColor: card.iconBg }]}>
                    <Text style={styles.kpiIconText}>{card.iconText}</Text>
                  </View>
                  <Text style={[styles.kpiVal, { color: card.valueColor }]}>{card.value}</Text>
                  <Text style={[styles.kpiLabel, { color: card.labelColor }]} numberOfLines={2}>
                    {card.label}
                  </Text>
                  {card.subText ? (
                    <Text style={[styles.kpiSubText, { color: card.labelColor }]} numberOfLines={1}>
                      {card.subText}
                    </Text>
                  ) : null}
                </TouchableOpacity>
              ))}
              {row.length === 1 && <View style={{ flex: 1 }} />}
            </View>
          ))}
        </View>

        {/* Hierarchical Document Submitted Stages Card (Mela Document Submitted -> Kela Sub-Statuses) */}
        <View style={styles.docStagesPanel}>
          <TouchableOpacity
            style={styles.docStagesHeader}
            onPress={() => onNavigateTab && onNavigateTab('applications', 'Document Submission')}
            activeOpacity={0.75}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={styles.docStagesIconBox}>
                <Text style={{ fontSize: 16 }}>📄</Text>
              </View>
              <View>
                <Text style={styles.docStagesHeaderTitle}>Document Submitted Statuses</Text>
                <Text style={styles.docStagesHeaderSub}>All stages stay inside Document Submitted</Text>
              </View>
            </View>
            <View style={styles.docStagesTotalPill}>
              <Text style={styles.docStagesTotalText}>{docSubmissionCount}</Text>
            </View>
          </TouchableOpacity>
          <View style={styles.docStagesChipWrap}>
            {DOCUMENT_STAGE_STATUSES.map((st) => (
              <TouchableOpacity
                key={st}
                style={styles.docStagePill}
                onPress={() => onNavigateTab && onNavigateTab('applications', st)}
                activeOpacity={0.75}
              >
                <Text style={styles.docStagePillText}>{st}</Text>
                <View style={styles.docStageCountBadge}>
                  <Text style={styles.docStageCountText}>{docStageCounts[st] || 0}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* 🏢 Branch Operations & Squad Performance (Matching Screenshot & HR Manager View) */}
        {branchSummaries.length > 0 && (
          <View style={{ marginBottom: 16 }}>
            <View style={{ marginBottom: 10, paddingHorizontal: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                <Text style={{ fontSize: 16, fontWeight: '900', color: '#0f172a' }}>
                  🏢 Branch Operations & Squad Performance
                </Text>
                <Text style={{ fontSize: 11, color: '#64748b', fontWeight: '600' }}>
                  Click any branch to view its full pipeline
                </Text>
              </View>
            </View>

            {branchSummaries.map((b, idx) => (
              <View key={b.branchId || idx} style={styles.branchCard}>
                <View style={styles.branchHeaderRow}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.branchBadgeTag}>
                      <Text style={styles.branchBadgeTagText}>BRANCH</Text>
                    </View>
                    <Text style={styles.branchCardTitle}>{b.branchName}</Text>
                    <Text style={styles.branchCardManager}>
                      Manager: <Text style={{ fontWeight: '700', color: '#0f172a' }}>{b.managerName}</Text>
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.branchAppCountBig}>{b.totalApplications}</Text>
                    <Text style={styles.branchAppCountLabel}>Applications</Text>
                  </View>
                </View>

                {/* 3-Column Stats Box */}
                <View style={styles.branchStatsRow}>
                  <View style={styles.branchStatItem}>
                    <Text style={styles.branchStatLbl}>Team Leaders</Text>
                    <Text style={styles.branchStatVal}>{b.totalTls}</Text>
                  </View>
                  <View style={[styles.branchStatItem, styles.branchStatItemBorder]}>
                    <Text style={styles.branchStatLbl}>Executive HRs</Text>
                    <Text style={styles.branchStatVal}>{b.totalHrs}</Text>
                  </View>
                  <View style={styles.branchStatItem}>
                    <Text style={[styles.branchStatLbl, { color: '#16a34a' }]}>Closed</Text>
                    <Text style={[styles.branchStatVal, { color: '#16a34a' }]}>{b.selectedCandidates}</Text>
                  </View>
                </View>

                {/* 💻 IT Projects Action Button */}
                <TouchableOpacity
                  style={styles.branchItProjectsBtn}
                  onPress={() => {
                    setSelectedBranchForProjects(b);
                    setBranchProjectsTab('projects');
                    setExpandedProjectId(null);
                    setExpandedMemberName(null);
                    setBranchProjectsModalVisible(true);
                  }}
                  activeOpacity={0.8}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    <View style={styles.itProjectsIconCircle}>
                      <Text style={{ fontSize: 13 }}>💻</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={styles.itProjectsBtnHeading}>IT PROJECTS</Text>
                        <View style={styles.itProjectsCountPill}>
                          <Text style={styles.itProjectsCountPillText}>
                            {b.itProjectsCount || 0}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.itProjectsBtnSub} numberOfLines={1}>
                        {(b.itProjectsCount || 0) > 0
                          ? `${b.itProjectsCount} Projects · ${b.itMembersCount || 0} Members`
                          : 'No projects added yet'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.itProjectsViewBadge}>
                    <Text style={styles.itProjectsViewBadgeText}>View Details →</Text>
                  </View>
                </TouchableOpacity>

                {/* Card Footer */}
                <View style={styles.branchFooterRow}>
                  <Text style={styles.branchLocationText}>📍 {b.location}</Text>
                  <TouchableOpacity
                    onPress={() => onNavigateTab && onNavigateTab('applications')}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.branchViewPipelineLink}>View Branch Pipeline →</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Centered Button: View Recent Applications ➔ & Candidate Portal */}
        <View style={styles.actionBtnContainer}>
          <TouchableOpacity
            style={styles.viewRecentAppsBtn}
            onPress={() => onNavigateTab && onNavigateTab('applications')}
            activeOpacity={0.8}
          >
            <Text style={styles.viewRecentAppsText}>View Recent Applications ➔</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.candidatePortalBtn}
            onPress={() => Linking.openURL('https://fic-placement-crm.vercel.app/dashboard')}
            activeOpacity={0.8}
          >
            <Text style={styles.candidatePortalText}>🎓 Candidate Portal ↗</Text>
          </TouchableOpacity>
        </View>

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
              { id: 'all', label: `All (${dateFilteredLeaderboardApps.length})`, activeBg: '#1e293b' },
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

        {/* 📋 TL Daily Team Reports Banner */}
        <TouchableOpacity
          style={{
            backgroundColor: '#1e3a8a',
            borderRadius: 14,
            padding: 16,
            marginBottom: 14,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            shadowColor: '#1e3a8a',
            shadowOpacity: 0.2,
            shadowRadius: 6,
            elevation: 3,
          }}
          onPress={() => setTlReportsModalVisible(true)}
          activeOpacity={0.85}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>
              📋 TL Daily Team Reports
            </Text>
            <Text style={{ color: '#bfdbfe', fontSize: 12, marginTop: 3 }}>
              View Krishnagiri & Bengaluru daily applied, absents & closers
            </Text>
          </View>
          <View
            style={{
              backgroundColor: 'rgba(255,255,255,0.2)',
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 8,
            }}
          >
            <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>View →</Text>
          </View>
        </TouchableOpacity>

        {/* 🏠 Work From Home (WFH) HRs Banner */}
        <TouchableOpacity
          style={{
            backgroundColor: '#0f766e',
            borderRadius: 14,
            padding: 16,
            marginBottom: 14,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            shadowColor: '#0f766e',
            shadowOpacity: 0.2,
            shadowRadius: 6,
            elevation: 3,
          }}
          onPress={() => setWfhModalVisible(true)}
          activeOpacity={0.85}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>
              🏠 WFH (Work From HR)
            </Text>
            <Text style={{ color: '#ccfbf1', fontSize: 12, marginTop: 3 }}>
              View & manage Work From Home HRs across all branches
            </Text>
          </View>
          <View
            style={{
              backgroundColor: 'rgba(255,255,255,0.2)',
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 8,
            }}
          >
            <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>View →</Text>
          </View>
        </TouchableOpacity>

        {/* SECTION 1: 🏢 Branch Top Applications Received */}
        <View style={styles.leaderboardCard}>
          <View style={styles.leaderboardHeader}>
            <Text style={styles.leaderboardTitle}>
              🏢 Branch Top Applications{' '}
              <Text style={styles.leaderboardSub}>({branchLeaderboardStats.length} Branches)</Text>
            </Text>
            <Text style={styles.leaderboardHint}>
              {activeRangeSubtext} • Click on any branch to view candidates
            </Text>
          </View>

          <View style={styles.leaderboardList}>
            {branchLeaderboardStats.map((branch, idx) => {
              const hasCount = Number(branch.totalSourced || 0) > 0;

              return (
                <TouchableOpacity
                  key={branch.branch || idx}
                  style={[
                    styles.leaderboardRow,
                    {
                      backgroundColor: idx === 0 ? '#16a34a' : idx === 1 ? '#dc2626' : '#ea580c',
                      borderColor: 'rgba(255, 255, 255, 0.25)',
                      borderWidth: 1,
                      borderRadius: 16,
                      paddingVertical: 12,
                      paddingHorizontal: 14,
                      shadowColor: idx === 0 ? '#16a34a' : '#dc2626',
                      shadowOffset: { width: 0, height: 4 },
                      shadowOpacity: 0.25,
                      shadowRadius: 8,
                      elevation: 4,
                    }
                  ]}
                  onPress={() => onNavigateTab && onNavigateTab('applications')}
                  activeOpacity={0.8}
                >
                  <View style={styles.leaderboardLeft}>
                    <View style={styles.avatarWrapper}>
                      <View
                        style={[
                          styles.avatarCircle,
                          {
                            borderColor: '#ffffff',
                            borderWidth: 2,
                            backgroundColor: '#ffffff',
                            overflow: 'hidden',
                            borderRadius: 22,
                            width: 44,
                            height: 44,
                            alignItems: 'center',
                            justifyContent: 'center',
                          },
                        ]}
                      >
                        <Image source={require('../../assets/images/logos/fic_branch_logo.png')} style={{ width: 28, height: 28, resizeMode: 'contain' }} />
                      </View>
                      {hasCount && (
                        <View style={[styles.rankBadge, { backgroundColor: idx === 0 ? '#f59e0b' : idx === 1 ? '#94a3b8' : '#ea580c', borderColor: '#ffffff', borderWidth: 1.5 }]}>
                          <Text style={styles.rankBadgeText}>#{idx + 1}</Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.hrInfoCol}>
                      <Text style={[styles.hrName, { color: '#ffffff', fontWeight: '800', fontSize: 16 }]} numberOfLines={1}>
                        {branch.branch}
                      </Text>
                      <Text style={[styles.hrCode, { color: 'rgba(255, 255, 255, 0.9)', fontWeight: '600' }]}>
                        👥 {branch.hrCount} HRs • <Text style={{ color: '#ffffff', fontWeight: '800' }}>🏆 {branch.totalClosed} Closed</Text>
                      </Text>
                    </View>
                  </View>

                  <View style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.22)',
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 10,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 1,
                    borderColor: 'rgba(255, 255, 255, 0.35)',
                  }}>
                    <Text
                      style={[
                        styles.leaderboardScore,
                        { color: '#ffffff', fontWeight: '900', fontSize: 18, lineHeight: 22 },
                      ]}
                    >
                      {branch.totalSourced || 0}
                    </Text>
                    <Text style={{ color: 'rgba(255, 255, 255, 0.9)', fontSize: 9, fontWeight: '800', textTransform: 'uppercase' }}>
                      Apps
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* SECTION 1.5: 👑 Team Leaders (Mon - Sat + TL History) */}
        <TeamLeadersCard
          hrStatsList={hrLeaderboardStats}
          teamLeaders={teamLeaders}
          activeRangeSubtext={activeRangeSubtext}
          processFilter={leaderboardProcessFilter}
          isAdmin={true}
          onRefresh={onRefresh}
        />

        {/* SECTION 1.6: 🌟 Last Week Top Performers (Admin chooses 1 per branch) */}
        <LastWeekTopPerformersCard
          hrs={hrs}
          branchManagers={branchManagers}
          isAdmin={true}
          processFilter={leaderboardProcessFilter}
          onSelectHr={(hr) => onNavigateTab && onNavigateTab('employees', 'all', hr)}
        />

        {/* SECTION 2: 🚀 Top Applications Received (HRs) */}
        <View style={styles.leaderboardCard}>
          <View style={styles.leaderboardHeader}>
            <Text style={styles.leaderboardTitle}>
              🚀 Top Applications Received{' '}
              <Text style={styles.leaderboardSub}>({topApplicationsReceived.length} HRs)</Text>
            </Text>
            <Text style={styles.leaderboardHint}>
              {activeRangeSubtext} • Click on any HR to view candidates
            </Text>
          </View>

          <ScrollView style={{ maxHeight: 335 }} nestedScrollEnabled={true} showsVerticalScrollIndicator={true}>
            <View style={styles.leaderboardList}>
              {topApplicationsReceived.map((hr, idx) => {
                const hasCount = Number(hr.totalSourced || 0) > 0;
                const rankStyle = getRankBadgeStyle(idx);
                const initial = (hr.name || 'HR').trim().charAt(0).toUpperCase();

                return (
                  <TouchableOpacity
                    key={hr.id || hr.referralCode || idx}
                    style={styles.leaderboardRow}
                    onPress={() => onNavigateTab && onNavigateTab('employees', 'all', hr)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.leaderboardLeft}>
                      <View style={styles.avatarWrapper}>
                        <View
                          style={[
                            styles.avatarCircle,
                            {
                              borderColor: hasCount ? rankStyle.avatarBorder : '#e2e8f0',
                              backgroundColor: hr.profilePhoto
                                ? '#f8fafc'
                                : hasCount
                                  ? rankStyle.avatarBg
                                  : '#f1f5f9',
                            },
                          ]}
                        >
                          {hr.profilePhoto ? (
                            <Image
                              source={{ uri: hr.profilePhoto }}
                              style={styles.avatarImage}
                              resizeMode="cover"
                            />
                          ) : (
                            <Text
                              style={[
                                styles.avatarInitial,
                                { color: hasCount ? rankStyle.avatarText : '#64748b' },
                              ]}
                            >
                              {initial}
                            </Text>
                          )}
                        </View>
                        {hasCount && (
                          <View style={[styles.rankBadge, { backgroundColor: rankStyle.badgeBg }]}>
                            <Text style={styles.rankBadgeText}>#{idx + 1}</Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.hrInfoCol}>
                        <Text style={styles.hrName} numberOfLines={1}>
                          {hr.name}
                        </Text>
                        <Text style={styles.hrCode}>{hr.referralCode}</Text>
                      </View>
                    </View>

                    <Text
                      style={[
                        styles.leaderboardScore,
                        { color: hasCount ? '#2563eb' : '#94a3b8' },
                      ]}
                    >
                      {hr.totalSourced || 0}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* SECTION 2A: 🏆 Top Selected (Selected Only) */}
        <View style={styles.leaderboardCard}>
          <View style={styles.leaderboardHeader}>
            <Text style={styles.leaderboardTitle}>
              🏆 Top Selected{' '}
              <Text style={styles.leaderboardSub}>({topSelected.length} HRs - Selected Only)</Text>
            </Text>
            <Text style={styles.leaderboardHint}>
              {activeRangeSubtext} • Click on any HR to view selected candidates
            </Text>
          </View>

          <ScrollView style={{ maxHeight: 335 }} nestedScrollEnabled={true} showsVerticalScrollIndicator={true}>
            <View style={styles.leaderboardList}>
              {topSelected.map((hr, idx) => {
                const hasCount = Number(hr.totalSelected || 0) > 0;
                const rankStyle = getRankBadgeStyle(idx);
                const initial = (hr.name || 'HR').trim().charAt(0).toUpperCase();

                return (
                  <TouchableOpacity
                    key={`sel-${hr.id || hr.referralCode || idx}`}
                    style={styles.leaderboardRow}
                    onPress={() => onNavigateTab && onNavigateTab('employees', 'selected', hr)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.leaderboardLeft}>
                      <View style={styles.avatarWrapper}>
                        <View
                          style={[
                            styles.avatarCircle,
                            {
                              borderColor: hasCount ? rankStyle.avatarBorder : '#e2e8f0',
                              backgroundColor: hr.profilePhoto
                                ? '#f8fafc'
                                : hasCount
                                  ? rankStyle.avatarBg
                                  : '#f1f5f9',
                            },
                          ]}
                        >
                          {hr.profilePhoto ? (
                            <Image
                              source={{ uri: hr.profilePhoto }}
                              style={styles.avatarImage}
                              resizeMode="cover"
                            />
                          ) : (
                            <Text
                              style={[
                                styles.avatarInitial,
                                { color: hasCount ? rankStyle.avatarText : '#64748b' },
                              ]}
                            >
                              {initial}
                            </Text>
                          )}
                        </View>
                        {hasCount && (
                          <View style={[styles.rankBadge, { backgroundColor: rankStyle.badgeBg }]}>
                            <Text style={styles.rankBadgeText}>#{idx + 1}</Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.hrInfoCol}>
                        <Text style={styles.hrName} numberOfLines={1}>
                          {hr.name}
                        </Text>
                        <Text style={styles.hrCode}>{hr.referralCode}</Text>
                        {Number(hr.agentSelected || 0) > 0 && (
                          <Text style={{ fontSize: 10, fontWeight: '700', color: '#1d4ed8', marginTop: 2 }}>
                            Direct: {hr.directSelected || 0} • Agent: {hr.agentSelected} • Total: {hr.totalSelected}
                          </Text>
                        )}
                      </View>
                    </View>

                    <Text
                      style={[
                        styles.leaderboardScore,
                        { color: hasCount ? '#2563eb' : '#94a3b8' },
                      ]}
                    >
                      {hr.totalSelected || 0}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* SECTION 2B: 🤝 Top Closers (Joined & Closed Only) */}
        <View style={styles.leaderboardCard}>
          <View style={styles.leaderboardHeader}>
            <Text style={styles.leaderboardTitle}>
              🤝 Top Closers{' '}
              <Text style={styles.leaderboardSub}>({topClosers.length} HRs - Joined & Closed)</Text>
            </Text>
            <Text style={styles.leaderboardHint}>
              {activeRangeSubtext} • Click on any HR to view closed candidates
            </Text>
          </View>

          <ScrollView style={{ maxHeight: 335 }} nestedScrollEnabled={true} showsVerticalScrollIndicator={true}>
            <View style={styles.leaderboardList}>
              {topClosers.map((hr, idx) => {
                const hasCount = Number(hr.totalClosed || 0) > 0;
                const rankStyle = getRankBadgeStyle(idx);
                const initial = (hr.name || 'HR').trim().charAt(0).toUpperCase();

                return (
                  <TouchableOpacity
                    key={hr.id || hr.referralCode || idx}
                    style={styles.leaderboardRow}
                    onPress={() => onNavigateTab && onNavigateTab('employees', 'closed', hr)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.leaderboardLeft}>
                      <View style={styles.avatarWrapper}>
                        <View
                          style={[
                            styles.avatarCircle,
                            {
                              borderColor: hasCount ? rankStyle.avatarBorder : '#e2e8f0',
                              backgroundColor: hr.profilePhoto
                                ? '#f8fafc'
                                : hasCount
                                  ? rankStyle.avatarBg
                                  : '#f1f5f9',
                            },
                          ]}
                        >
                          {hr.profilePhoto ? (
                            <Image
                              source={{ uri: hr.profilePhoto }}
                              style={styles.avatarImage}
                              resizeMode="cover"
                            />
                          ) : (
                            <Text
                              style={[
                                styles.avatarInitial,
                                { color: hasCount ? rankStyle.avatarText : '#64748b' },
                              ]}
                            >
                              {initial}
                            </Text>
                          )}
                        </View>
                        {hasCount && (
                          <View style={[styles.rankBadge, { backgroundColor: rankStyle.badgeBg }]}>
                            <Text style={styles.rankBadgeText}>#{idx + 1}</Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.hrInfoCol}>
                        <Text style={styles.hrName} numberOfLines={1}>
                          {hr.name}
                        </Text>
                        <Text style={styles.hrCode}>{hr.referralCode}</Text>
                        {Number(hr.agentClosed || 0) > 0 && (
                          <Text style={{ fontSize: 10, fontWeight: '700', color: '#7c3aed', marginTop: 2 }}>
                            🤝 Direct: {hr.directClosed || 0} • Agent: {hr.agentClosed} • Total: {hr.totalClosed}
                          </Text>
                        )}
                      </View>
                    </View>

                    <Text
                      style={[
                        styles.leaderboardScore,
                        { color: hasCount ? '#059669' : '#94a3b8' },
                      ]}
                    >
                      {hr.totalClosed || 0}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* SECTION 3: 🏦 Select a Bank to View Candidates (10 Corporate Banks) */}
        <View style={styles.bankSectionWrap}>
          <View style={styles.bankSectionHeader}>
            <Text style={styles.bankSectionTitle}>
              🏦 Select a Bank to View Candidates
            </Text>
            <Text style={styles.bankSectionSub}>
              Click on any bank card below to view applicant details with full agent contexts, interviews, and status updates.
            </Text>
          </View>

          <View style={styles.bankCardsList}>
            {adminBankGroups.map((bank) => {
              const brandStyle = getBankBrandStyle(bank.bankName);

              return (
                <TouchableOpacity
                  key={bank.bankName}
                  style={[styles.bankCard, { backgroundColor: brandStyle.bg }]}
                  onPress={() => {
                    setSelectedBankForDashboard(bank.bankName);
                    setSelectedBankJobRole(null);
                    setDashboardBankStatusFilter('all');
                    setDashboardBankSearch('');
                  }}
                  activeOpacity={0.85}
                >
                  {/* Decorative background glow */}
                  <View style={styles.bankCardGlowCircle} />

                  {/* Header Row: Bank Logo, Bank Name, Applied Badge */}
                  <View style={styles.bankCardHeader}>
                    <View style={styles.bankCardLogoBox}>
                      <Image
                        source={bank.logo}
                        style={styles.bankCardLogo}
                        resizeMode="contain"
                      />
                    </View>
                    <View style={styles.bankCardTitleWrap}>
                      <Text style={styles.bankCardName} numberOfLines={1}>
                        {bank.bankName}
                      </Text>
                      <Text style={styles.bankCardSub}>Banking Partner</Text>
                    </View>
                    <View style={styles.bankCardCountBadge}>
                      <Text style={styles.bankCardCountText}>
                        {bank.totalCount} Applied
                      </Text>
                    </View>
                  </View>

                  {/* Status Chips Row */}
                  <View style={styles.bankStatusRow}>
                    <View style={[styles.bankStatusChip, { backgroundColor: 'rgba(254, 240, 138, 0.22)', borderColor: 'rgba(254, 240, 138, 0.35)' }]}>
                      <Text style={[styles.bankStatusText, { color: '#fef08a' }]}>
                        ⏳ Processing: {bank.processing}
                      </Text>
                    </View>

                    <View style={[styles.bankStatusChip, { backgroundColor: 'rgba(233, 213, 255, 0.22)', borderColor: 'rgba(233, 213, 255, 0.35)' }]}>
                      <Text style={[styles.bankStatusText, { color: '#e9d5ff' }]}>
                        📅 Interview: {bank.interview}
                      </Text>
                    </View>

                    <View style={[styles.bankStatusChip, { backgroundColor: 'rgba(187, 247, 208, 0.25)', borderColor: 'rgba(187, 247, 208, 0.4)' }]}>
                      <Text style={[styles.bankStatusText, { color: '#bbf7d0', fontWeight: '800' }]}>
                        ✓ Selected: {bank.selected}
                      </Text>
                    </View>

                    <View style={[styles.bankStatusChip, { backgroundColor: 'rgba(134, 239, 172, 0.25)', borderColor: 'rgba(134, 239, 172, 0.4)' }]}>
                      <Text style={[styles.bankStatusText, { color: '#86efac', fontWeight: '800' }]}>
                        🔒 Closed: {bank.closed || 0}
                      </Text>
                    </View>

                    {bank.rejected > 0 && (
                      <View style={[styles.bankStatusChip, { backgroundColor: 'rgba(254, 202, 202, 0.2)', borderColor: 'rgba(254, 202, 202, 0.35)' }]}>
                        <Text style={[styles.bankStatusText, { color: '#fecaca' }]}>
                          ✕ Rejected: {bank.rejected}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Footer Row */}
                  <View style={styles.bankCardFooter}>
                    <Text style={styles.bankCardFooterText}>
                      View Candidates & Pipeline
                    </Text>
                    <View style={styles.bankChevronCircle}>
                      <Text style={styles.bankChevronText}>➔</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Global Modals */}
      <UpdateStatusModal
        visible={statusModalVisible}
        application={selectedApp}
        onUpdateStatus={async (appId, newStatus, adminNotes, extra) => {
          await applicationService.updateApplicationStatus(appId, newStatus, adminNotes, null, extra);
        }}
        onClose={() => {
          setStatusModalVisible(false);
          setSelectedApp(null);
        }}
        onSuccess={() => {
          setStatusModalVisible(false);
          setSelectedApp(null);
          fetchDashboardData();
        }}
      />

      <ScheduleInterviewModal
        visible={scheduleModalVisible}
        application={selectedApp}
        onClose={() => {
          setScheduleModalVisible(false);
          setSelectedApp(null);
        }}
        onSuccess={() => {
          setScheduleModalVisible(false);
          setSelectedApp(null);
          fetchDashboardData();
        }}
      />

      {/* 📋 TL Daily Team Reports Modal */}
      <Modal
        visible={tlReportsModalVisible}
        animationType="slide"
        onRequestClose={() => setTlReportsModalVisible(false)}
      >
        <AdminTlReportsScreen onClose={() => setTlReportsModalVisible(false)} />
      </Modal>

      {/* 🏠 WFH HRs Modal */}
      <Modal
        visible={wfhModalVisible}
        animationType="slide"
        onRequestClose={() => setWfhModalVisible(false)}
      >
        <AdminWfhScreen onClose={() => setWfhModalVisible(false)} currentUser={currentUser} />
      </Modal>

      {/* 💻 Branch IT Projects & Team Members Drilldown Modal */}
      <Modal
        visible={branchProjectsModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setBranchProjectsModalVisible(false)}
      >
        <View style={styles.itModalOverlay}>
          <View style={styles.itModalContainer}>
            {/* Modal Header */}
            <View style={styles.itModalHeader}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                  <View style={styles.itModalBranchTag}>
                    <Text style={styles.itModalBranchTagText}>BRANCH IT OPERATIONS</Text>
                  </View>
                </View>
                <Text style={styles.itModalTitle}>
                  🏢 {selectedBranchForProjects?.branchName || 'Branch'} IT Department
                </Text>
                <Text style={styles.itModalSub}>
                  Manager: <Text style={{ fontWeight: '700', color: '#0f172a' }}>{selectedBranchForProjects?.managerName || 'Branch Manager'}</Text>
                  {' · '}📍 {selectedBranchForProjects?.location || 'Branch'}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.itModalCloseBtn}
                onPress={() => setBranchProjectsModalVisible(false)}
                activeOpacity={0.7}
              >
                <Text style={styles.itModalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Segmented Switcher: 📁 Projects vs 👥 IT Employees */}
            <View style={styles.itModalTabsRow}>
              <TouchableOpacity
                style={[
                  styles.itModalTabBtn,
                  branchProjectsTab === 'projects' && styles.itModalTabBtnActive,
                ]}
                onPress={() => {
                  setBranchProjectsTab('projects');
                  setExpandedProjectId(null);
                }}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.itModalTabBtnText,
                    branchProjectsTab === 'projects' && styles.itModalTabBtnTextActive,
                  ]}
                >
                  📁 Projects ({selectedBranchForProjects?.groupedProjects?.length || 0})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.itModalTabBtn,
                  branchProjectsTab === 'employees' && styles.itModalTabBtnActive,
                ]}
                onPress={() => {
                  setBranchProjectsTab('employees');
                  setExpandedMemberName(null);
                }}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.itModalTabBtnText,
                    branchProjectsTab === 'employees' && styles.itModalTabBtnTextActive,
                  ]}
                >
                  👥 IT Employees ({selectedBranchForProjects?.groupedMembers?.length || 0})
                </Text>
              </TouchableOpacity>
            </View>

            {/* Modal Body */}
            <ScrollView style={styles.itModalScrollView} contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
              {branchProjectsTab === 'projects' ? (
                // TAB 1: PROJECTS LIST
                (!selectedBranchForProjects?.groupedProjects || selectedBranchForProjects.groupedProjects.length === 0) ? (
                  <View style={styles.itEmptyBox}>
                    <Text style={{ fontSize: 28, marginBottom: 6 }}>💻</Text>
                    <Text style={styles.itEmptyTitle}>No IT Projects Found</Text>
                    <Text style={styles.itEmptySub}>No active IT projects currently assigned to this branch.</Text>
                  </View>
                ) : (
                  selectedBranchForProjects.groupedProjects.map((proj, pIdx) => {
                    const isExpanded = expandedProjectId === proj.name;
                    const isCompleted = proj.status === 'Completed';

                    return (
                      <View key={pIdx} style={styles.itProjCard}>
                        {/* Project Header Row */}
                        <TouchableOpacity
                          style={styles.itProjCardHeader}
                          onPress={() => setExpandedProjectId(isExpanded ? null : proj.name)}
                          activeOpacity={0.8}
                        >
                          <View style={{ flex: 1, paddingRight: 8 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                              <Text style={styles.itProjTitle}>{proj.name}</Text>
                              <View
                                style={[
                                  styles.itStatusBadge,
                                  isCompleted ? styles.itStatusBadgeCompleted : styles.itStatusBadgeProgress,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.itStatusBadgeText,
                                    isCompleted ? styles.itStatusTextCompleted : styles.itStatusTextProgress,
                                  ]}
                                >
                                  {isCompleted ? '✓ Completed' : '⏳ In Progress'}
                                </Text>
                              </View>
                            </View>

                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                              <Text style={styles.itProjMetaText}>
                                👥 <Text style={{ fontWeight: '700', color: '#1e293b' }}>{proj.members.length} Member{proj.members.length > 1 ? 's' : ''}</Text>
                              </Text>
                              {proj.deadline ? (
                                <Text style={styles.itProjMetaText}>
                                  📅 Target: <Text style={{ fontWeight: '600' }}>{proj.deadline}</Text>
                                </Text>
                              ) : null}
                            </View>
                          </View>

                          <View style={styles.itExpandIconCircle}>
                            <Text style={styles.itExpandIconText}>{isExpanded ? '▲' : '▼'}</Text>
                          </View>
                        </TouchableOpacity>

                        {/* Expandable Section: Members & Description */}
                        {isExpanded && (
                          <View style={styles.itProjExpandedBody}>
                            {proj.description ? (
                              <View style={styles.itProjDescBox}>
                                <Text style={styles.itProjDescLabel}>Scope & Description:</Text>
                                <Text style={styles.itProjDescText}>{proj.description}</Text>
                              </View>
                            ) : null}

                            <Text style={styles.itAssignedMembersHeading}>
                              Assigned Team Members ({proj.members.length}):
                            </Text>

                            {proj.members.map((m, mIdx) => (
                              <View key={mIdx} style={styles.itMemberRow}>
                                <View style={styles.itMemberAvatar}>
                                  <Text style={styles.itMemberAvatarText}>
                                    {(m.name || 'M')[0].toUpperCase()}
                                  </Text>
                                </View>
                                <View style={{ flex: 1, paddingRight: 8 }}>
                                  <Text style={styles.itMemberName}>{m.name}</Text>
                                  <Text style={styles.itMemberRole}>{m.role || 'Developer'}</Text>
                                </View>
                                <View
                                  style={[
                                    styles.itMemberStatusPill,
                                    m.status === 'Completed'
                                      ? styles.itStatusBadgeCompleted
                                      : styles.itStatusBadgeProgress,
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.itMemberStatusPillText,
                                      m.status === 'Completed'
                                        ? styles.itStatusTextCompleted
                                        : styles.itStatusTextProgress,
                                    ]}
                                  >
                                    {m.status || 'In Progress'}
                                  </Text>
                                </View>
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    );
                  })
                )
              ) : (
                // TAB 2: IT EMPLOYEES LIST
                (!selectedBranchForProjects?.groupedMembers || selectedBranchForProjects.groupedMembers.length === 0) ? (
                  <View style={styles.itEmptyBox}>
                    <Text style={{ fontSize: 28, marginBottom: 6 }}>👥</Text>
                    <Text style={styles.itEmptyTitle}>No IT Employees Found</Text>
                    <Text style={styles.itEmptySub}>No team members currently recorded under this branch.</Text>
                  </View>
                ) : (
                  selectedBranchForProjects.groupedMembers.map((emp, eIdx) => {
                    const isExpanded = expandedMemberName === emp.name;

                    return (
                      <View key={eIdx} style={styles.itEmpCard}>
                        <TouchableOpacity
                          style={styles.itEmpCardHeader}
                          onPress={() => setExpandedMemberName(isExpanded ? null : emp.name)}
                          activeOpacity={0.8}
                        >
                          <View style={styles.itEmpAvatarCircle}>
                            <Text style={styles.itEmpAvatarText}>
                              {(emp.name || 'E')[0].toUpperCase()}
                            </Text>
                          </View>

                          <View style={{ flex: 1, paddingHorizontal: 10 }}>
                            <Text style={styles.itEmpName}>{emp.name}</Text>
                            <Text style={styles.itEmpRole}>{emp.role || 'Developer'}</Text>
                          </View>

                          <View style={styles.itEmpProjectsBadge}>
                            <Text style={styles.itEmpProjectsBadgeText}>
                              💼 {emp.projects.length} Project{emp.projects.length > 1 ? 's' : ''}
                            </Text>
                          </View>

                          <View style={[styles.itExpandIconCircle, { marginLeft: 8 }]}>
                            <Text style={styles.itExpandIconText}>{isExpanded ? '▲' : '▼'}</Text>
                          </View>
                        </TouchableOpacity>

                        {/* Expandable Section: Projects list for this employee */}
                        {isExpanded && (
                          <View style={styles.itEmpExpandedBody}>
                            <Text style={styles.itEmpProjectsHeading}>
                              Projects Assigned to {emp.name}:
                            </Text>

                            {emp.projects.map((ep, epIdx) => (
                              <View key={epIdx} style={styles.itEmpProjItem}>
                                <View style={{ flex: 1, paddingRight: 6 }}>
                                  <Text style={styles.itEmpProjItemTitle}>{ep.name}</Text>
                                  <Text style={styles.itEmpProjItemRole}>Role: {ep.role || emp.role}</Text>
                                  {!!ep.projectLink && (
                                    <TouchableOpacity
                                      onPress={() => {
                                        const url = /^https?:\/\//i.test(ep.projectLink) ? ep.projectLink : `https://${ep.projectLink}`;
                                        Linking.openURL(url).catch(() => { });
                                      }}
                                      style={{ marginTop: 6, alignSelf: 'flex-start', backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}
                                      activeOpacity={0.7}
                                    >
                                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#1d4ed8' }} numberOfLines={1}>
                                        🔗 {ep.projectLink}
                                      </Text>
                                    </TouchableOpacity>
                                  )}
                                </View>
                                <View
                                  style={[
                                    styles.itMemberStatusPill,
                                    ep.status === 'Completed'
                                      ? styles.itStatusBadgeCompleted
                                      : styles.itStatusBadgeProgress,
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.itMemberStatusPillText,
                                      ep.status === 'Completed'
                                        ? styles.itStatusTextCompleted
                                        : styles.itStatusTextProgress,
                                    ]}
                                  >
                                    {ep.status || 'In Progress'}
                                  </Text>
                                </View>
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    );
                  })
                )
              )}
            </ScrollView>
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
  scrollContent: {
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },

  // Header Banner
  headerBanner: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  headerTitleWrap: {
    flex: 1,
    minWidth: 200,
  },
  bannerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  bannerSub: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 3,
    lineHeight: 18,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  refreshIcon: {
    fontSize: 12,
    marginRight: 6,
  },
  refreshBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },

  // 11 KPI Cards Grid
  kpiGrid: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
  },
  kpiIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  kpiIconText: {
    fontSize: 18,
  },
  kpiVal: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 2,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  kpiSubText: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 4,
    opacity: 0.85,
  },

  // Action Button Container
  actionBtnContainer: {
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 20,
    paddingHorizontal: 16,
  },
  branchCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  branchHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  branchBadgeTag: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  branchBadgeTagText: {
    color: '#1d4ed8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  branchCardTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a',
  },
  branchCardManager: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  branchAppCountBig: {
    fontSize: 26,
    fontWeight: '900',
    color: '#2563eb',
  },
  branchAppCountLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '700',
  },
  branchStatsRow: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 6,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  branchStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  branchStatItemBorder: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#e2e8f0',
  },
  branchStatLbl: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
    marginBottom: 2,
  },
  branchStatVal: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a',
  },
  branchFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  branchLocationText: {
    fontSize: 11,
    color: '#64748b',
  },
  branchViewPipelineLink: {
    fontSize: 11.5,
    color: '#2563eb',
    fontWeight: '700',
  },
  viewRecentAppsBtn: {
    backgroundColor: '#2563eb',
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#2563eb',
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
  viewRecentAppsText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  candidatePortalBtn: {
    backgroundColor: '#7c3aed',
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 10,
    marginTop: 10,
    elevation: 2,
    shadowColor: '#7c3aed',
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
  candidatePortalText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },

  // Leaderboard Cards
  leaderboardCard: {
    backgroundColor: '#ffffff',
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
  },
  leaderboardHeader: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  leaderboardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  leaderboardSub: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  leaderboardHint: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
  leaderboardList: {
    paddingVertical: 4,
  },
  leaderboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  leaderboardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  avatarWrapper: {
    position: 'relative',
    marginRight: 12,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarInitial: {
    fontSize: 17,
    fontWeight: '800',
  },
  rankBadge: {
    position: 'absolute',
    bottom: -2,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  rankBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#ffffff',
  },
  hrInfoCol: {
    flex: 1,
  },
  hrName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1e293b',
  },
  hrCode: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 1,
  },
  leaderboardScore: {
    fontSize: 18,
    fontWeight: '800',
  },

  // Bank Section
  bankSectionWrap: {
    marginTop: 8,
    paddingHorizontal: 16,
  },
  bankSectionHeader: {
    marginBottom: 14,
  },
  bankSectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  bankSectionSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 3,
    lineHeight: 17,
  },
  bankCardsList: {
    gap: 14,
  },
  bankCard: {
    borderRadius: 20,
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
  bankCardGlowCircle: {
    position: 'absolute',
    top: -30,
    right: -30,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  bankCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  bankCardLogoBox: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    padding: 5,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  bankCardLogo: {
    width: '100%',
    height: '100%',
  },
  bankCardTitleWrap: {
    flex: 1,
  },
  bankCardName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
  },
  bankCardSub: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 1,
  },
  bankCardCountBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
  },
  bankCardCountText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  bankStatusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 14,
  },
  bankStatusChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  bankStatusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  bankCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.2)',
  },
  bankCardFooterText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  bankChevronCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bankChevronText: {
    fontSize: 11,
    color: '#ffffff',
    fontWeight: 'bold',
  },

  // Bank Pipeline View Styles
  bankTopNav: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  bankBackBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  bankBackBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2563eb',
  },
  bankHeroBanner: {
    marginHorizontal: 16,
    marginBottom: 14,
    borderRadius: 18,
    padding: 16,
  },
  bankHeroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  bankHeroLogoBox: {
    width: 50,
    height: 50,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    padding: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bankHeroLogo: {
    width: '100%',
    height: '100%',
  },
  bankHeroTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
  },
  bankHeroSub: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 2,
  },
  bankHeroBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  bankHeroBadgeText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  bankFilterScroll: {
    flexDirection: 'row',
    marginTop: 4,
  },
  bankFilterPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginRight: 8,
  },
  bankFilterPillActive: {
    backgroundColor: '#ffffff',
    borderColor: '#ffffff',
  },
  bankFilterPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#ffffff',
  },
  bankFilterPillTextActive: {
    color: '#0f172a',
    fontWeight: '800',
  },
  bankSearchWrap: {
    marginHorizontal: 16,
    marginBottom: 14,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  bankSearchInput: {
    flex: 1,
    height: 44,
    fontSize: 14,
    color: '#0f172a',
  },

  // Candidate Cards (in Bank Pipeline or Feed)
  appCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  appNumberText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  candidateName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  jobTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2563eb',
    marginTop: 2,
  },
  companyName: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 1,
  },
  badgeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgePillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  cardActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  actionBtnSecondary: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  actionBtnSecondaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  actionBtnPrimary: {
    flex: 1,
    backgroundColor: '#2563eb',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  actionBtnPrimaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },

  // Empty state
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 10,
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1e293b',
  },
  emptySubText: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 4,
  },

  // HR Upcoming Incentives Styles
  upcomingBackBtn: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  upcomingBackBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563eb',
  },
  upcomingCardContainer: {
    backgroundColor: '#ffffff',
    marginHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
  },
  upcomingTableHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  upcomingThText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
    textTransform: 'uppercase',
  },
  upcomingHrRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  upcomingHrName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  upcomingRoleBadge: {
    backgroundColor: '#e0e7ff',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  upcomingRoleText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#4338ca',
  },
  upcomingHrCode: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  upcomingHrEmail: {
    fontSize: 11,
    color: '#94a3b8',
  },
  upcomingAmountText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#b45309',
  },
  upcomingCountText: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  viewCandidatesBtn: {
    marginTop: 6,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  viewCandidatesBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563eb',
  },
  upcomingEmptyBox: {
    padding: 24,
    alignItems: 'center',
  },
  upcomingEmptyText: {
    fontSize: 13,
    color: '#64748b',
  },
  upcomingDetailHeaderCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  upcomingDetailTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  upcomingDetailSub: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
  },

  // 💻 IT Projects Button on Branch Card
  branchItProjectsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f0fdf4',
    borderWidth: 1.5,
    borderColor: '#bbf7d0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 10,
    marginBottom: 4,
  },
  itProjectsIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#86efac',
  },
  itProjectsBtnHeading: {
    fontSize: 11,
    fontWeight: '900',
    color: '#15803d',
    letterSpacing: 0.5,
  },
  itProjectsCountPill: {
    backgroundColor: '#16a34a',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
  },
  itProjectsCountPillText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  itProjectsBtnSub: {
    fontSize: 11,
    color: '#166534',
    fontWeight: '600',
    marginTop: 1,
  },
  itProjectsViewBadge: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#86efac',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  itProjectsViewBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803d',
  },

  // IT Projects Modal Styles
  itModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  itModalContainer: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '88%',
    minHeight: '60%',
    paddingTop: 16,
    paddingHorizontal: 16,
  },
  itModalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  itModalBranchTag: {
    backgroundColor: '#dbeafe',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  itModalBranchTagText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#1e40af',
    letterSpacing: 0.5,
  },
  itModalTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0f172a',
    marginTop: 2,
  },
  itModalSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  itModalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itModalCloseBtnText: {
    fontSize: 14,
    color: '#475569',
    fontWeight: '700',
  },
  itModalTabsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 12,
  },
  itModalTabBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  itModalTabBtnActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  itModalTabBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  itModalTabBtnTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  itModalScrollView: {
    flex: 1,
  },
  itEmptyBox: {
    padding: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itEmptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1e293b',
    marginTop: 4,
  },
  itEmptySub: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 2,
  },
  itProjCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
    overflow: 'hidden',
  },
  itProjCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: '#ffffff',
  },
  itProjTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  itStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  itStatusBadgeCompleted: {
    backgroundColor: '#dcfce7',
    borderColor: '#86efac',
  },
  itStatusBadgeProgress: {
    backgroundColor: '#fef3c7',
    borderColor: '#fde68a',
  },
  itStatusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  itStatusTextCompleted: {
    color: '#16a34a',
  },
  itStatusTextProgress: {
    color: '#b45309',
  },
  itProjMetaText: {
    fontSize: 11,
    color: '#64748b',
  },
  itExpandIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  itExpandIconText: {
    fontSize: 9,
    color: '#64748b',
    fontWeight: '800',
  },
  itProjExpandedBody: {
    paddingHorizontal: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    backgroundColor: '#f8fafc',
  },
  itProjDescBox: {
    paddingTop: 10,
    marginBottom: 10,
  },
  itProjDescLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
    marginBottom: 2,
  },
  itProjDescText: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 18,
  },
  itAssignedMembersHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 8,
    marginTop: 4,
  },
  itMemberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 8,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  itMemberAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#dbeafe',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  itMemberAvatarText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1d4ed8',
  },
  itMemberName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  itMemberRole: {
    fontSize: 10,
    color: '#64748b',
  },
  itMemberStatusPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
  },
  itMemberStatusPillText: {
    fontSize: 9,
    fontWeight: '700',
  },
  itEmpCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
    overflow: 'hidden',
  },
  itEmpCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  itEmpAvatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  itEmpAvatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2563eb',
  },
  itEmpName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
  },
  itEmpRole: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  itEmpProjectsBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  itEmpProjectsBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#334155',
  },
  itEmpExpandedBody: {
    paddingHorizontal: 12,
    paddingBottom: 12,
    backgroundColor: '#f8fafc',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  itEmpProjectsHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
    paddingTop: 10,
    marginBottom: 8,
  },
  itEmpProjItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 8,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  itEmpProjItemTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  itEmpProjItemRole: {
    fontSize: 10,
    color: '#64748b',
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
  docStagesPanel: {
    marginHorizontal: 16,
    marginBottom: 14,
    backgroundColor: '#ecfeff',
    borderWidth: 1,
    borderColor: '#67e8f9',
    borderRadius: 14,
    padding: 12,
  },
  docStagesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#a5f3fc',
  },
  docStagesIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#cffafe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docStagesHeaderTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#164e63',
  },
  docStagesHeaderSub: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#0e7490',
  },
  docStagesTotalPill: {
    backgroundColor: '#0891b2',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  docStagesTotalText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#ffffff',
  },
  docStagesChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 10,
  },
  docStagePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#a5f3fc',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  docStagePillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0e7490',
  },
  docStageCountBadge: {
    backgroundColor: '#cffafe',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  docStageCountText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#155e75',
  },
});
