import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Image,
  DeviceEventEmitter,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../styles/theme';
import api from '../services/api';
import authService from '../services/authService';
import applicationService from '../services/applicationService';
import interviewService from '../services/interviewService';
import hrService from '../services/hrService';
import jobService from '../services/jobService';
import itTrainingService from '../services/itTrainingService';
import companyService from '../services/companyService';
import {
  initAdminPushNotifications,
  initHrPushNotifications,
  requestStartupNotificationPermission,
  displayLocalAdminNotification,
} from '../services/pushNotificationService';
import AdminHeader from '../components/common/AdminHeader';

// Auth Screen
import LoginScreen from '../screens/Auth/LoginScreen';

// Admin Screens
import AdminDashboardScreen from '../screens/Admin/AdminDashboardScreen';
import AdminApplicationsScreen from '../screens/Admin/AdminApplicationsScreen';
import AdminJobsScreen from '../screens/Admin/AdminJobsScreen';
import AdminItProgramsScreen from '../screens/Admin/AdminItProgramsScreen';
import AdminCompaniesScreen from '../screens/Admin/AdminCompaniesScreen';
import AdminPartnersScreen from '../screens/Admin/AdminPartnersScreen';
import AdminHrScreen from '../screens/Admin/AdminHrScreen';
import AdminInterviewsScreen from '../screens/Admin/AdminInterviewsScreen';
import AdminReportsScreen from '../screens/Admin/AdminReportsScreen';
import AdminIncentivesScreen from '../screens/Admin/AdminIncentivesScreen';
import AdminPaymentsScreen from '../screens/Admin/AdminPaymentsScreen';
import AdminHierarchyScreen from '../screens/Admin/AdminHierarchyScreen';
import AdminAdCampaignsScreen from '../screens/Admin/AdminAdCampaignsScreen';
import BranchManagerDashboardScreen from '../screens/BranchManager/BranchManagerDashboardScreen';
import HrManagerDashboardScreen from '../screens/HrManager/HrManagerDashboardScreen';
import OffersTargetsScreen from '../screens/OffersTargets/OffersTargetsScreen';
import OfferLettersScreen from '../screens/OffersTargets/OfferLettersScreen';
import FollowUpScreen from '../screens/OffersTargets/FollowUpScreen';
import HrJobOpeningsScreen from '../screens/Hr/HrJobOpeningsScreen';
import TeamLeaderDashboardScreen from '../screens/TeamLeader/TeamLeaderDashboardScreen';
import AdminClientDashboardScreen from '../screens/Admin/AdminClientDashboardScreen';
import AdminReportsHubScreen from '../screens/Admin/AdminReportsHubScreen';
import AdminTargetsHubScreen from '../screens/Admin/AdminTargetsHubScreen';
import AdminJobsHubScreen from '../screens/Admin/AdminJobsHubScreen';
import AdminEmployeesScreen from '../screens/Admin/AdminEmployeesScreen';
import AdminSalaryHubScreen from '../screens/Admin/AdminSalaryHubScreen';
import AdminInterviewsHubScreen from '../screens/Admin/AdminInterviewsHubScreen';
import ClientDashboardScreen from '../screens/Client/ClientDashboardScreen';
import AdminBankProofsScreen from '../screens/Admin/AdminBankProofsScreen';
import HrBankProofScreen from '../screens/Hr/HrBankProofScreen';
import clientService from '../services/clientService';

// HR Screens
import HrOverviewScreen from '../screens/Hr/HrOverviewScreen';
import HrAppliedScreen from '../screens/Hr/HrAppliedScreen';
import HrQrEnquiryScreen from '../screens/Hr/HrQrEnquiryScreen';
import EnquiryListScreen from '../screens/Common/EnquiryListScreen';
import AssetsScreen from '../screens/Common/AssetsScreen';
import HrAttendanceSalaryScreen from '../screens/Common/HrAttendanceSalaryScreen';
import OfficeExpensesScreen from '../screens/Common/OfficeExpensesScreen';
import ItTeamAdminScreen from '../screens/Common/ItTeamAdminScreen';
import ProjectsManagerScreen from '../screens/Common/ProjectsManagerScreen';
import HrDailyReportScreen from '../screens/Common/HrDailyReportScreen';
import MonthlyTargetsScreen from '../screens/Common/MonthlyTargetsScreen';
import ItTeamDashboardScreen from '../screens/ItTeam/ItTeamDashboardScreen';
import HrInterviewsScreen from '../screens/Hr/HrInterviewsScreen';
import HrIncentiveSlotScreen from '../screens/Hr/HrIncentiveSlotScreen';
import HrIncentivesScreen from '../screens/Hr/HrIncentivesScreen';
import PartnerWalletScreen from '../screens/Hr/PartnerWalletScreen';
import HrPartnersScreen from '../screens/Hr/HrPartnersScreen';
import HrSettingsScreen from '../screens/Hr/HrSettingsScreen';

// Equal-size, uniform-color vector icons for Bottom Navigation
function HomeIcon({ color, size = 22 }) {
  const roofW = size * 0.92;
  const roofH = size * 0.38;
  const baseW = size * 0.68;
  const baseH = size * 0.44;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 0,
          height: 0,
          borderLeftWidth: roofW / 2,
          borderRightWidth: roofW / 2,
          borderBottomWidth: roofH,
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
          borderBottomColor: color,
        }}
      />
      <View
        style={{
          width: baseW,
          height: baseH,
          backgroundColor: color,
          borderBottomLeftRadius: 2,
          borderBottomRightRadius: 2,
          alignItems: 'center',
          justifyContent: 'flex-end',
        }}
      >
        <View
          style={{
            width: baseW * 0.34,
            height: baseH * 0.58,
            backgroundColor: '#0f172a',
            borderTopLeftRadius: 2,
            borderTopRightRadius: 2,
          }}
        />
      </View>
    </View>
  );
}

function AppliedIcon({ color, size = 22 }) {
  const w = size * 0.72;
  const h = size * 0.92;
  return (
    <View
      style={{
        width: w,
        height: h,
        borderRadius: 2.5,
        borderWidth: 1.8,
        borderColor: color,
        paddingHorizontal: 2.5,
        paddingVertical: 3,
        justifyContent: 'space-evenly',
      }}
    >
      <View style={{ height: 1.6, backgroundColor: color, borderRadius: 1, width: '80%' }} />
      <View style={{ height: 1.6, backgroundColor: color, borderRadius: 1, width: '100%' }} />
      <View style={{ height: 1.6, backgroundColor: color, borderRadius: 1, width: '60%' }} />
    </View>
  );
}

function PartnerIcon({ color, size = 22 }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.36,
          height: size * 0.36,
          borderRadius: (size * 0.36) / 2,
          backgroundColor: color,
          marginBottom: 1.5,
        }}
      />
      <View
        style={{
          width: size * 0.66,
          height: size * 0.36,
          borderTopLeftRadius: (size * 0.66) / 2,
          borderTopRightRadius: (size * 0.66) / 2,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          width: 7,
          height: 7,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View style={{ position: 'absolute', width: 7, height: 1.8, backgroundColor: color, borderRadius: 1 }} />
        <View style={{ position: 'absolute', width: 1.8, height: 7, backgroundColor: color, borderRadius: 1 }} />
      </View>
    </View>
  );
}

function HrIcon({ color, size = 22 }) {
  return (
    <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
      <View
        style={{
          position: 'absolute',
          left: 0,
          top: 1.5,
          alignItems: 'center',
          opacity: 0.75,
        }}
      >
        <View
          style={{
            width: size * 0.28,
            height: size * 0.28,
            borderRadius: (size * 0.28) / 2,
            backgroundColor: color,
            marginBottom: 1,
          }}
        />
        <View
          style={{
            width: size * 0.48,
            height: size * 0.3,
            borderTopLeftRadius: (size * 0.48) / 2,
            borderTopRightRadius: (size * 0.48) / 2,
            backgroundColor: color,
          }}
        />
      </View>
      <View
        style={{
          position: 'absolute',
          right: 0,
          top: 3.5,
          alignItems: 'center',
        }}
      >
        <View
          style={{
            width: size * 0.32,
            height: size * 0.32,
            borderRadius: (size * 0.32) / 2,
            backgroundColor: color,
            marginBottom: 1,
          }}
        />
        <View
          style={{
            width: size * 0.54,
            height: size * 0.32,
            borderTopLeftRadius: (size * 0.54) / 2,
            borderTopRightRadius: (size * 0.54) / 2,
            backgroundColor: color,
          }}
        />
      </View>
    </View>
  );
}

function CalendarIcon({ color, size = 22 }) {
  const w = size * 0.82;
  const h = size * 0.78;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ flexDirection: 'row', width: w * 0.65, justifyContent: 'space-between', marginBottom: -2, zIndex: 1 }}>
        <View style={{ width: 2, height: 3.5, backgroundColor: color, borderRadius: 1 }} />
        <View style={{ width: 2, height: 3.5, backgroundColor: color, borderRadius: 1 }} />
      </View>
      <View
        style={{
          width: w,
          height: h,
          borderRadius: 3.5,
          borderWidth: 1.8,
          borderColor: color,
          overflow: 'hidden',
        }}
      >
        <View style={{ height: 3.5, backgroundColor: color }} />
        <View style={{ flex: 1, padding: 2, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', alignItems: 'center' }}>
          <View style={{ width: 2.2, height: 2.2, backgroundColor: color, borderRadius: 1 }} />
          <View style={{ width: 2.2, height: 2.2, backgroundColor: color, borderRadius: 1 }} />
          <View style={{ width: 2.2, height: 2.2, backgroundColor: color, borderRadius: 1 }} />
        </View>
      </View>
    </View>
  );
}

function GiftIcon({ color, size = 22 }) {
  const boxW = size * 0.8;
  const boxH = size * 0.6;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ flexDirection: 'row', gap: 2, marginBottom: -1 }}>
        <View style={{ width: 4.5, height: 3.5, borderWidth: 1.4, borderColor: color, borderRadius: 2 }} />
        <View style={{ width: 4.5, height: 3.5, borderWidth: 1.4, borderColor: color, borderRadius: 2 }} />
      </View>
      <View
        style={{
          width: boxW,
          height: boxH,
          borderWidth: 1.8,
          borderColor: color,
          borderRadius: 2.5,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View style={{ position: 'absolute', top: boxH * 0.35, width: '100%', height: 1.6, backgroundColor: color }} />
        <View style={{ position: 'absolute', width: 1.6, height: '100%', backgroundColor: color }} />
      </View>
    </View>
  );
}

function CardIcon({ color, size = 22 }) {
  const cardW = size * 0.92;
  const cardH = size * 0.68;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: cardW,
          height: cardH,
          borderRadius: 3.5,
          borderWidth: 1.8,
          borderColor: color,
          justifyContent: 'space-between',
          paddingVertical: 2.5,
        }}
      >
        <View style={{ width: '100%', height: 2, backgroundColor: color }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2.5 }}>
          <View style={{ width: 3.5, height: 2.5, backgroundColor: color, borderRadius: 0.8 }} />
          <View style={{ width: 5, height: 2, backgroundColor: color, borderRadius: 0.6 }} />
        </View>
      </View>
    </View>
  );
}

function MenuIcon({ color, size = 22 }) {
  const barW = size * 0.85;
  const barH = 2.2;
  return (
    <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
      <View style={{ width: barW, height: barH, backgroundColor: color, borderRadius: 1.2, marginVertical: 2 }} />
      <View style={{ width: barW, height: barH, backgroundColor: color, borderRadius: 1.2, marginVertical: 2 }} />
      <View style={{ width: barW, height: barH, backgroundColor: color, borderRadius: 1.2, marginVertical: 2 }} />
    </View>
  );
}

function HierarchyIcon({ color, size = 22 }) {
  const nodeSize = 5;
  const barW = size * 0.65;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Top Root Node (Branch / Manager) */}
      <View
        style={{
          width: nodeSize + 1,
          height: nodeSize + 1,
          borderRadius: 2,
          backgroundColor: color,
        }}
      />
      {/* Vertical Stem */}
      <View style={{ width: 1.8, height: 3.5, backgroundColor: color }} />
      {/* Horizontal Branch Bar */}
      <View style={{ width: barW, height: 1.8, backgroundColor: color, borderRadius: 1 }} />
      {/* Left and Right Vertical Drops */}
      <View style={{ width: barW, flexDirection: 'row', justifyContent: 'space-between' }}>
        <View style={{ width: 1.8, height: 3, backgroundColor: color }} />
        <View style={{ width: 1.8, height: 3, backgroundColor: color }} />
      </View>
      {/* Two Child Nodes (Teams / Team Leaders) */}
      <View style={{ width: barW + nodeSize - 1, flexDirection: 'row', justifyContent: 'space-between', marginTop: -1 }}>
        <View style={{ width: nodeSize, height: nodeSize, borderRadius: 1.5, backgroundColor: color }} />
        <View style={{ width: nodeSize, height: nodeSize, borderRadius: 1.5, backgroundColor: color }} />
      </View>
    </View>
  );
}

const renderBottomIcon = (key, color, size = 22) => {
  switch (key) {
    case 'dashboard':
    case 'overview':
    case 'home':
      return <HomeIcon color={color} size={size} />;
    case 'applications':
    case 'applied':
      return <AppliedIcon color={color} size={size} />;
    case 'payments':
    case 'payment':
      return <CardIcon color={color} size={size} />;
    case 'partners':
      return <PartnerIcon color={color} size={size} />;
    case 'employees':
      return <HrIcon color={color} size={size} />;
    case 'hierarchy':
    case 'branch':
    case 'teams':
      return <HierarchyIcon color={color} size={size} />;
    case 'interviews':
    case 'interview':
      return <CalendarIcon color={color} size={size} />;
    case 'incentives':
      return <GiftIcon color={color} size={size} />;
    case 'settings':
    case 'menu':
    case 'more':
      return <MenuIcon color={color} size={size} />;
    default:
      return null;
  }
};

export default function AppNavigator() {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);

  // Admin Navigation State
  const [adminTab, setAdminTab] = useState('dashboard');
  const [adminReportsSubTab, setAdminReportsSubTab] = useState('hr');
  const [adminTargetsSubTab, setAdminTargetsSubTab] = useState('monthly');
  const [adminJobsSubTab, setAdminJobsSubTab] = useState('jobs');
  const [adminSalarySubTab, setAdminSalarySubTab] = useState('salary');
  const [adminInterviewsSubTab, setAdminInterviewsSubTab] = useState('interviews');
  const [adminSelectedHr, setAdminSelectedHr] = useState(null);
  const [adminHrFilter, setAdminHrFilter] = useState('all');
  const [adminAppFilter, setAdminAppFilter] = useState('All');
  const [menuOpen, setMenuOpen] = useState(false);
  const [adminNotifications, setAdminNotifications] = useState([]);
  const [adminUnreadCount, setAdminUnreadCount] = useState(0);
  const [adminNotifOpen, setAdminNotifOpen] = useState(false);
  const [adminLiveBanner, setAdminLiveBanner] = useState(null);
  const lastAdminNotifIdRef = useRef(null);
  const bannerTimerRef = useRef(null);

  const showAdminLiveBanner = useCallback((notif) => {
    if (!notif) return;
    setAdminLiveBanner(notif);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => {
      setAdminLiveBanner(null);
    }, 6500);
  }, []);

  const loadAdminNotifications = useCallback(async (isInitial = false) => {
    try {
      const res = await api.get('/api/users/admin-notifications');
      const data = res?.data || {};
      const list = Array.isArray(data.notifications) ? data.notifications : [];
      setAdminNotifications(list);
      setAdminUnreadCount(Number(data.unreadCount || 0));

      const top = list[0];
      if (top) {
        if (!isInitial && lastAdminNotifIdRef.current && top.id !== lastAdminNotifIdRef.current && !top.read) {
          showAdminLiveBanner(top);
          displayLocalAdminNotification({
            title: top.title,
            body: top.body,
            data: top.data || { type: top.type || 'general' },
          });
        }
        lastAdminNotifIdRef.current = top.id;
      }
    } catch {}
  }, [showAdminLiveBanner]);

  const markAdminNotificationsRead = async (id = null) => {
    try {
      const res = await api.post('/api/users/admin-notifications/read', id ? { id } : {});
      const data = res?.data || {};
      setAdminNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      setAdminUnreadCount(Number(data.unreadCount || 0));
    } catch {}
  };

  const handleNavigateAdminTab = (tab, filter = 'All', hr = null) => {
    if (tab === 'employees') {
      setAdminSelectedHr(hr || null);
      setAdminHrFilter(filter || 'all');
    } else if (tab === 'applications') {
      setAdminAppFilter(filter || 'All');
    }
    setAdminTab(tab);
    setMenuOpen(false);
  };

  // Dynamic counts matching the web admin sidebar
  const [counts, setCounts] = useState({
    applications: 0,
    pendingPayments: 0,
    interviews: 0,
    hrs: 0,
    jobs: 0,
    itPrograms: 0,
    companies: 0,
    clients: 0,
  });

  // HR Navigation State
  const [hrTab, setHrTab] = useState('home');
  const [hrMenuOpen, setHrMenuOpen] = useState(false);
  const [hrAppliedFilter, setHrAppliedFilter] = useState('All');
  const [liveHrPayType, setLiveHrPayType] = useState('training');
  const [hrCallRequests, setHrCallRequests] = useState([]);
  const [hrNotifOpen, setHrNotifOpen] = useState(false);
  const [hrLiveBanner, setHrLiveBanner] = useState(null);
  const [resolvingCallReqId, setResolvingCallReqId] = useState('');
  const lastHrCallReqIdRef = useRef(null);
  const hrBannerTimerRef = useRef(null);

  const showHrLiveBanner = useCallback((notif) => {
    if (!notif) return;
    setHrLiveBanner(notif);
    if (hrBannerTimerRef.current) clearTimeout(hrBannerTimerRef.current);
    hrBannerTimerRef.current = setTimeout(() => {
      setHrLiveBanner(null);
    }, 7000);
  }, []);

  const loadHrCallRequests = useCallback(async (isInitial = false) => {
    if (!currentUser || !['hr', 'wfh_hr', 'agent'].includes(currentUser.role)) return;
    try {
      const qs = new URLSearchParams();
      if (currentUser?.id || currentUser?._id) qs.set('hrId', currentUser.id || currentUser._id);
      if (currentUser?.referralCode) qs.set('referralCode', currentUser.referralCode);
      const res = await api.get(`/api/applications/call-requests?${qs.toString()}`);
      const list = Array.isArray(res?.data?.callRequests) ? res.data.callRequests : [];
      setHrCallRequests(list);

      const pendingTop = list.find((r) => r.status === 'Pending');
      if (pendingTop) {
        if (!isInitial && lastHrCallReqIdRef.current && pendingTop.id !== lastHrCallReqIdRef.current) {
          const title = '📞 Candidate Call Request!';
          const body = `${pendingTop.candidateName}${pendingTop.candidateMobile ? ` (${pendingTop.candidateMobile})` : ''} requested a callback for ${pendingTop.jobTitle || 'Job'}`;
          showHrLiveBanner({ title, body, req: pendingTop });
          displayLocalAdminNotification({
            title,
            body,
            data: { type: 'call_request', callRequestId: pendingTop.id },
          });
        }
        lastHrCallReqIdRef.current = pendingTop.id;
      }
    } catch {}
  }, [currentUser, showHrLiveBanner]);

  const resolveHrCallRequest = useCallback(async (reqId) => {
    if (!reqId) return;
    setResolvingCallReqId(reqId);
    try {
      const res = await api.put(`/api/applications/call-requests/${encodeURIComponent(reqId)}/resolve`, {
        resolvedBy: currentUser?.name || currentUser?.referralCode || 'HR',
      });
      const updated = res?.data?.callRequest || { status: 'Called' };
      setHrCallRequests((prev) =>
        prev.map((item) => (item.id === reqId ? { ...item, ...updated } : item))
      );
    } catch {} finally {
      setResolvingCallReqId('');
    }
  }, [currentUser]);

  const checkSession = async () => {
    try {
      const user = await authService.getCurrentUser();
      setCurrentUser(user);
      if (user) {
        setLiveHrPayType(user.hrPayType === 'salary' ? 'salary' : 'training');
        const uid = user.id || user._id;
        if (uid && uid !== 'admin_fixed') {
          authService.refreshCurrentUser(uid).then((fresh) => {
            if (fresh) {
              setCurrentUser(fresh);
              setLiveHrPayType(fresh.hrPayType === 'salary' ? 'salary' : 'training');
            }
          });
        }
      }
    } catch {
      setCurrentUser(null);
    } finally {
      setLoading(false);
    }
  };

  const loadCounts = useCallback(async () => {
    try {
      const [apps, ints, hrs, jobs, itProc, comps, clientsList] = await Promise.all([
        applicationService.getApplications().catch(() => []),
        interviewService.getInterviews().catch(() => []),
        hrService.getHrs().catch(() => []),
        jobService.getJobs().catch(() => []),
        itTrainingService.getItProcesses().catch(() => []),
        companyService.getCompanies().catch(() => []),
        clientService.getClients().catch(() => []),
      ]);
      const appsList = Array.isArray(apps) ? apps : [];
      const pendingCount = appsList.filter(
        (a) => (a.status || '').toLowerCase() === 'payment pending'
      ).length;

      const validAppsCount = appsList.filter(
        (a) => (a.status || '').toLowerCase() !== 'payment pending'
      ).length;

      setCounts({
        applications: validAppsCount,
        pendingPayments: pendingCount,
        interviews: Array.isArray(ints) ? ints.length : 0,
        hrs: Array.isArray(hrs) ? hrs.length : 0,
        jobs: Array.isArray(jobs) ? jobs.length : 0,
        itPrograms: Array.isArray(itProc) ? itProc.length : 0,
        companies: Array.isArray(comps) ? comps.length : 0,
        clients: Array.isArray(clientsList) ? clientsList.length : 0,
      });
      if (Array.isArray(hrs) && currentUser) {
        const myRef = String(currentUser.referralCode || '').trim().toLowerCase();
        const me = hrs.find(
          (h) => (currentUser.id && h.id === currentUser.id) || (myRef && String(h.referralCode || '').trim().toLowerCase() === myRef)
        );
        if (me) {
          setLiveHrPayType(me.hrPayType === 'salary' ? 'salary' : 'training');
        }
      }
    } catch (e) {
      console.warn('Error fetching navigation counts:', e);
    }
  }, []);

  useEffect(() => {
    checkSession();
    requestStartupNotificationPermission();
  }, []);

  useEffect(() => {
    if (currentUser?.role === 'admin' || currentUser?.role === 'hr' || currentUser?.role === 'wfh_hr') {
      const timer = setTimeout(() => {
        loadCounts();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [currentUser, loadCounts]);

  useEffect(() => {
    if (currentUser?.role === 'admin') {
      loadAdminNotifications(true);
      const pollTimer = setInterval(() => loadAdminNotifications(false), 8000);
      const sub = DeviceEventEmitter.addListener('admin_notification_received', (payload) => {
        if (payload?.title) showAdminLiveBanner(payload);
        loadAdminNotifications(true);
      });
      const unsubPush = initAdminPushNotifications(currentUser, (targetTab) => {
        setAdminTab(targetTab || 'applications');
      });
      return () => {
        clearInterval(pollTimer);
        if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
        sub.remove();
        if (typeof unsubPush === 'function') unsubPush();
      };
    }
  }, [currentUser, loadAdminNotifications, showAdminLiveBanner]);

  useEffect(() => {
    if (currentUser?.role === 'hr' || currentUser?.role === 'wfh_hr') {
      const myRef = String(currentUser?.referralCode || '').trim().toLowerCase();
      const syncPayMode = async () => {
        try {
          const hrsList = await hrService.getHrs();
          const me = (Array.isArray(hrsList) ? hrsList : []).find(
            (h) => (currentUser?.id && h.id === currentUser.id) || (myRef && String(h.referralCode || '').trim().toLowerCase() === myRef)
          );
          if (me) {
            setLiveHrPayType(me.hrPayType === 'salary' ? 'salary' : 'training');
          }
        } catch {}
      };
      const poll = setInterval(syncPayMode, 30000);
      loadHrCallRequests(true);
      const callPoll = setInterval(() => loadHrCallRequests(false), 10000);
      const subHrPush = DeviceEventEmitter.addListener('hr_notification_received', (payload) => {
        if (payload?.title) showHrLiveBanner(payload);
        loadHrCallRequests(true);
      });
      const unsubHrPush = initHrPushNotifications(currentUser, () => {
        setHrNotifOpen(true);
      });
      return () => {
        clearInterval(poll);
        clearInterval(callPoll);
        if (hrBannerTimerRef.current) clearTimeout(hrBannerTimerRef.current);
        subHrPush.remove();
        if (typeof unsubHrPush === 'function') unsubHrPush();
      };
    }
  }, [currentUser, loadHrCallRequests, showHrLiveBanner]);

  const isSalaryHrUser =
    ['hr', 'wfh_hr'].includes(currentUser?.role) &&
    (liveHrPayType === 'salary' || currentUser?.hrPayType === 'salary');

  useEffect(() => {
    if (isSalaryHrUser && ['incentives', 'incentive_slot', 'wallet'].includes(hrTab)) {
      setHrTab('home');
    }
  }, [isSalaryHrUser, hrTab]);

  const handleOpenMenu = () => {
    loadCounts();
    setMenuOpen(true);
  };

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
    setLiveHrPayType(user?.hrPayType === 'salary' ? 'salary' : 'training');
    setAdminTab('dashboard');
    setHrTab('home');
  };

  const handleLogout = async () => {
    await authService.logout();
    setCurrentUser(null);
    setMenuOpen(false);
    setHrMenuOpen(false);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0f172a" />
        <Text style={styles.loadingText}>Initializing FIC Portal...</Text>
      </View>
    );
  }

  if (!currentUser) {
    return <LoginScreen onLoginSuccess={handleLoginSuccess} />;
  }

  // ------------------------------------
  // ADMIN PORTAL
  // ------------------------------------
  if (currentUser.role === 'admin') {
    const getAdminScreenInfo = () => {
      switch (adminTab) {
        case 'dashboard':
          return {
            title: 'Recruitment Dashboard Overview',
            content: <AdminDashboardScreen onNavigateTab={handleNavigateAdminTab} />,
          };
        case 'applications':
          return {
            title: 'Candidate Applications',
            content: (
              <AdminApplicationsScreen
                currentUser={currentUser}
                initialFilter={adminAppFilter}
                onNavigateTab={handleNavigateAdminTab}
              />
            ),
          };
        case 'payments':
          return {
            title: 'Payment Transactions',
            content: <AdminPaymentsScreen onNavigateTab={handleNavigateAdminTab} />,
          };
        case 'interviews_hub':
          return {
            title: 'Interviews & Follow-up',
            content: <AdminInterviewsHubScreen currentUser={currentUser} initialTab={adminInterviewsSubTab} counts={counts} />,
          };
        case 'interviews':
          return {
            title: 'Interviews & Follow-up',
            content: <AdminInterviewsHubScreen currentUser={currentUser} initialTab="interviews" counts={counts} />,
          };
        case 'employees':
          return {
            title: adminSelectedHr ? `${adminSelectedHr.name}'s Candidates` : 'HR Management',
            content: (
              <AdminHrScreen
                onNavigateTab={handleNavigateAdminTab}
                initialHr={adminSelectedHr}
                initialFilter={adminHrFilter}
              />
            ),
          };
        case 'partners':
          return {
            title: 'Partner Management',
            content: <AdminPartnersScreen />,
          };
        case 'salary_hub':
          return {
            title: 'Salary & Payouts',
            content: <AdminSalaryHubScreen currentUser={currentUser} initialTab={adminSalarySubTab} />,
          };
        case 'incentives':
          return {
            title: 'Salary & Payouts',
            content: <AdminSalaryHubScreen currentUser={currentUser} initialTab="incentives" />,
          };
        case 'jobs_hub':
        case 'jobs':
          return {
            title: 'Jobs & Hiring Companies',
            content: <AdminJobsHubScreen initialTab={adminTab === 'jobs' ? 'jobs' : adminJobsSubTab} counts={counts} />,
          };
        case 'it_training':
          return {
            title: 'Jobs & Hiring Companies',
            content: <AdminJobsHubScreen initialTab="it_programs" counts={counts} />,
          };
        case 'companies':
          return {
            title: 'Jobs & Hiring Companies',
            content: <AdminJobsHubScreen initialTab="companies" counts={counts} />,
          };
        case 'hierarchy':
          return {
            title: 'Branch & Team Hierarchy',
            content: <AdminHierarchyScreen initialTab="team_leaders" />,
          };
        case 'hr_managers':
          return {
            title: '👑 Centralized HR Managers',
            content: <AdminHierarchyScreen initialTab="hr_managers" />,
          };
        case 'reports':
          return {
            title: 'Analytics & Pipeline Reports',
            content: <AdminReportsScreen />,
          };
        case 'offer_letters':
          return {
            title: 'Candidate Offer Letters',
            content: <OfferLettersScreen currentUser={currentUser} />,
          };
        case 'targets_hub':
          return {
            title: 'Targets & Offers',
            content: <AdminTargetsHubScreen currentUser={currentUser} initialTab={adminTargetsSubTab} />,
          };
        case 'offer_targets':
          return {
            title: 'Targets & Offers',
            content: <AdminTargetsHubScreen currentUser={currentUser} initialTab="offers" />,
          };
        case 'follow_ups':
          return {
            title: 'Interviews & Follow-up',
            content: <AdminInterviewsHubScreen currentUser={currentUser} initialTab="follow_ups" counts={counts} />,
          };
        case 'ads':
          return {
            title: 'Digital Ads & Campaigns',
            content: <AdminAdCampaignsScreen currentUser={currentUser} />,
          };
        case 'bank_proofs':
          return {
            title: 'FIC Bank Payment Proofs',
            content: <AdminBankProofsScreen currentUser={currentUser} />,
          };
        case 'assets':
          return {
            title: 'Salary & Payouts',
            content: <AdminSalaryHubScreen currentUser={currentUser} initialTab="assets" />,
          };
        case 'all_employees':
          return {
            title: 'Employees Directory',
            content: <AdminEmployeesScreen />,
          };
        case 'hr_attendance':
          return {
            title: 'Attendance ⏰',
            content: <HrAttendanceSalaryScreen currentUser={currentUser} userRole="admin" defaultSection="attendance" hideSectionToggle={true} />,
          };
        case 'hr_salary':
          return {
            title: 'Salary & Payouts',
            content: <AdminSalaryHubScreen currentUser={currentUser} initialTab="salary" />,
          };
        case 'office_expenses':
          return {
            title: 'Salary & Payouts',
            content: <AdminSalaryHubScreen currentUser={currentUser} initialTab="expenses" />,
          };
        case 'reports_hub':
          return {
            title: 'Reports',
            content: <AdminReportsHubScreen currentUser={currentUser} initialTab={adminReportsSubTab} />,
          };
        case 'it_team_reports':
          return {
            title: 'Reports',
            content: <AdminReportsHubScreen currentUser={currentUser} initialTab="it" />,
          };
        case 'projects':
          return {
            title: 'Projects 🚀',
            content: <ProjectsManagerScreen currentUser={currentUser} userRole="admin" />,
          };
        case 'hr_daily_reports':
          return {
            title: 'Reports',
            content: <AdminReportsHubScreen currentUser={currentUser} initialTab="hr" />,
          };
        case 'this_month_target':
          return {
            title: 'Targets & Offers',
            content: <AdminTargetsHubScreen currentUser={currentUser} initialTab="monthly" />,
          };
        case 'enquiries':
          return {
            title: 'Candidate Enquiries',
            content: <EnquiryListScreen currentUser={currentUser} isAdmin={true} />,
          };
        default:
          return {
            title: 'Recruitment Dashboard Overview',
            content: <AdminDashboardScreen onNavigateTab={(t) => setAdminTab(t)} />,
          };
      }
    };

    const currentScreen = getAdminScreenInfo();

    // Menu list in exact user-specified order (Report & Projects sit side-by-side at the top)
    const navItems = [
      { key: 'hr_attendance', label: 'Attendance', icon: '⏰' },
      { key: 'salary_hub', label: 'Salary', icon: '💰' },
      { key: 'all_employees', label: 'Employees', icon: '👥' },
      { key: 'offer_letters', label: 'Offer Letter', icon: '📄' },
      { key: 'ads', label: 'Ads & Campaigns', icon: '📢' },
      { key: 'interviews_hub', label: `Interview (${counts.interviews})`, icon: '📅' },
      { key: 'partners', label: 'Partner', icon: '🤝' },
      { key: 'enquiries', label: 'Enquiry', icon: '📩' },
      { key: 'targets_hub', label: 'Target', icon: '🎯' },
      { key: 'jobs_hub', label: `Jobs (${counts.jobs})`, icon: '💼' },
      { key: 'client_dashboard', label: `Client Dashboard (${counts.clients || 1})`, icon: '🏢' },
      { key: 'bank_proofs', label: 'FIC Bank Proof', icon: '💳' },
      { key: 'reports', label: 'Analytics & Report', icon: '📈' },
    ];

    return (
      <View style={styles.appContainer}>
        <AdminHeader
          currentUser={currentUser}
          onLogout={handleLogout}
          onOpenMenu={handleOpenMenu}
          unreadCount={adminUnreadCount}
          onOpenNotifications={() => {
            loadAdminNotifications(true);
            setAdminNotifOpen(true);
          }}
        />

        {/* Live Floating Admin Alert Banner (Break ON/OFF, Lunch ON/OFF, Login/Logout, Reports) */}
        {adminLiveBanner && (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => {
              const nType = adminLiveBanner.type || adminLiveBanner.data?.type;
              if (adminLiveBanner.id && !adminLiveBanner.read) markAdminNotificationsRead(adminLiveBanner.id);
              setAdminLiveBanner(null);
              if (nType === 'attendance_login' || nType === 'attendance_logout' || nType === 'attendance_break') {
                setAdminTab('hr_attendance');
              } else if (nType === 'office_expense') {
                setAdminTab('office_expenses');
              } else if (nType === 'it_daily_report') {
                setAdminTab('it_team_reports');
              } else if (nType === 'hr_daily_report') {
                setAdminTab('hr_daily_reports');
              } else if (nType === 'ad_status_update') {
                setAdminTab('ads');
              } else if (nType === 'new_application' || nType === 'application_status_update') {
                setAdminTab('applications');
              }
            }}
            style={{
              position: 'absolute',
              top: Math.max(insets.top, 12) + 64,
              left: 12,
              right: 12,
              zIndex: 9999,
              backgroundColor: '#0f172a',
              borderRadius: 14,
              paddingHorizontal: 14,
              paddingVertical: 12,
              borderLeftWidth: 4,
              borderLeftColor: '#f59e0b',
              shadowColor: '#000',
              shadowOpacity: 0.28,
              shadowRadius: 10,
              elevation: 8,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#fbbf24', fontWeight: '900', fontSize: 13 }} numberOfLines={1}>
                {adminLiveBanner.title || '🔔 Admin Alert'}
              </Text>
              {adminLiveBanner.body ? (
                <Text style={{ color: '#e2e8f0', fontSize: 11.5, marginTop: 2 }} numberOfLines={2}>
                  {adminLiveBanner.body}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity onPress={() => setAdminLiveBanner(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={{ color: '#94a3b8', fontWeight: '800', fontSize: 15 }}>✕</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        )}

        {/* Active Screen */}
        <View style={styles.screenWrapper}>{currentScreen.content}</View>

        {/* Quick Bottom Navigation */}
        <View style={[styles.adminBottomBar, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
          {[
            { key: 'dashboard', label: 'Home' },
            { key: 'applications', label: 'Applied' },
            {
              key: 'payments',
              label: 'Payment',
              badge: counts.pendingPayments,
            },
            { key: 'employees', label: 'HR' },
            { key: 'hierarchy', label: 'Branch & Teams' },
            { key: 'menu', label: 'Menu' },
          ].map((item) => {
            const isMenu = item.key === 'menu';
            const isActive = adminTab === item.key || (isMenu && menuOpen);
            const tintColor = isActive ? '#f59e0b' : '#94a3b8';

            return (
              <TouchableOpacity
                key={item.key}
                style={styles.bottomTabItem}
                onPress={() => {
                  if (isMenu) {
                    handleOpenMenu();
                  } else {
                    if (item.key === 'employees') {
                      setAdminSelectedHr(null);
                      setAdminHrFilter('all');
                    }
                    setAdminTab(item.key);
                  }
                }}
                activeOpacity={0.7}
              >
                <View style={styles.bottomTabIconBox}>
                  {renderBottomIcon(item.key, tintColor, 22)}
                  {item.badge > 0 ? (
                    <View style={styles.tabBadge}>
                      <Text style={styles.tabBadgeText}>
                        {item.badge > 99 ? '99+' : item.badge}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text
                  style={[
                    styles.bottomTabLabel,
                    { color: tintColor },
                    isActive && styles.bottomTabLabelActive,
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* LEFT SIDEBAR SLIDE-OUT DRAWER (Matching Website in Image 1) */}
        <Modal
          visible={menuOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setMenuOpen(false)}
        >
          <View style={styles.drawerBackdrop}>
            {/* Left Drawer Panel */}
            <View
              style={[
                styles.drawerPanel,
                {
                  paddingTop: Math.max(insets.top, 12) + 8,
                  paddingBottom: Math.max(insets.bottom, 12) + 8,
                },
              ]}
            >
              {/* Drawer Top Brand Header */}
              <View style={styles.drawerBrandHeader}>
                <View style={styles.drawerBrandLeft}>
                  <Image
                    source={require('../assets/images/logo.png')}
                    style={styles.drawerLogo}
                    resizeMode="contain"
                  />
                  <View>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Text style={styles.brandFIC}>FIC </Text>
                      <Text style={styles.brandPro}>RecruitPro</Text>
                    </View>
                    <Text style={styles.drawerPortalSub}>ADMIN MANAGEMENT PORTAL</Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => setMenuOpen(false)}
                  style={styles.drawerCloseBtn}
                  activeOpacity={0.7}
                >
                  <Text style={styles.drawerCloseText}>✕</Text>
                </TouchableOpacity>
              </View>

              {/* Section Header Matching Website in Image 1 */}
              <View style={styles.sectionHeaderBox}>
                <Text style={styles.sectionHeaderLabel}>RECRUITMENT CONTROL PANEL</Text>
              </View>

              {/* Nav List with Live Counts & Website Pill Styling */}
              <ScrollView style={styles.drawerListScroll} showsVerticalScrollIndicator={false}>
                {/* Top Split Row: Report | Projects */}
                <View style={styles.drawerSplitRow}>
                  <TouchableOpacity
                    style={[
                      styles.drawerSplitItem,
                      ['reports_hub', 'hr_daily_reports', 'it_team_reports'].includes(adminTab) && styles.sidebarItemActive,
                    ]}
                    onPress={() => {
                      setAdminReportsSubTab('hr');
                      setAdminTab('reports_hub');
                      setMenuOpen(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.drawerSplitIcon,
                        ['reports_hub', 'hr_daily_reports', 'it_team_reports'].includes(adminTab) && styles.sidebarItemIconActive,
                      ]}
                    >
                      📊
                    </Text>
                    <Text
                      style={[
                        styles.drawerSplitLabel,
                        ['reports_hub', 'hr_daily_reports', 'it_team_reports'].includes(adminTab) && styles.sidebarItemLabelActive,
                      ]}
                      numberOfLines={1}
                    >
                      Report
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.drawerSplitItem,
                      adminTab === 'projects' && styles.sidebarItemActive,
                    ]}
                    onPress={() => {
                      setAdminTab('projects');
                      setMenuOpen(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.drawerSplitIcon,
                        adminTab === 'projects' && styles.sidebarItemIconActive,
                      ]}
                    >
                      🚀
                    </Text>
                    <Text
                      style={[
                        styles.drawerSplitLabel,
                        adminTab === 'projects' && styles.sidebarItemLabelActive,
                      ]}
                      numberOfLines={1}
                    >
                      Projects
                    </Text>
                  </TouchableOpacity>
                </View>

                {navItems.map((item) => {
                  const isSelected =
                    adminTab === item.key ||
                    (item.key === 'reports_hub' && ['hr_daily_reports', 'it_team_reports'].includes(adminTab)) ||
                    (item.key === 'salary_hub' && ['hr_salary', 'incentives', 'office_expenses', 'assets'].includes(adminTab)) ||
                    (item.key === 'interviews_hub' && ['interviews', 'follow_ups'].includes(adminTab)) ||
                    (item.key === 'targets_hub' && ['this_month_target', 'offer_targets'].includes(adminTab)) ||
                    (item.key === 'jobs_hub' && ['jobs', 'it_training', 'companies'].includes(adminTab));
                  return (
                    <TouchableOpacity
                      key={item.key}
                      style={[
                        styles.sidebarItem,
                        isSelected && styles.sidebarItemActive,
                      ]}
                      onPress={() => {
                        if (item.key === 'employees') {
                          setAdminSelectedHr(null);
                          setAdminHrFilter('all');
                        } else if (item.key === 'reports_hub') {
                          setAdminReportsSubTab('hr');
                        } else if (item.key === 'salary_hub') {
                          setAdminSalarySubTab('salary');
                        } else if (item.key === 'interviews_hub') {
                          setAdminInterviewsSubTab('interviews');
                        } else if (item.key === 'targets_hub') {
                          setAdminTargetsSubTab('monthly');
                        } else if (item.key === 'jobs_hub') {
                          setAdminJobsSubTab('jobs');
                        }
                        setAdminTab(item.key);
                        setMenuOpen(false);
                      }}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.sidebarItemIcon,
                          isSelected && styles.sidebarItemIconActive,
                        ]}
                      >
                        {item.icon}
                      </Text>
                      <Text
                        style={[
                          styles.sidebarItemLabel,
                          isSelected && styles.sidebarItemLabelActive,
                        ]}
                        numberOfLines={1}
                      >
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Drawer Footer with Super Admin & Logout */}
              <View style={styles.drawerFooter}>
                <View style={styles.drawerFooterUser}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.drawerUserName} numberOfLines={1}>
                      {currentUser?.name || 'Super Admin'}
                    </Text>
                    <Text style={styles.drawerUserRole}>Super Admin (Admin)</Text>
                  </View>
                  <TouchableOpacity
                    onPress={handleLogout}
                    style={styles.drawerLogoutBtn}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.drawerLogoutText}>↳ Logout</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Right Backdrop (Tap anywhere outside to close) */}
            <TouchableOpacity
              style={styles.drawerDismissBackdrop}
              activeOpacity={1}
              onPress={() => setMenuOpen(false)}
            />
          </View>
        </Modal>

        {/* Admin Notifications Modal */}
        <Modal
          visible={adminNotifOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setAdminNotifOpen(false)}
        >
          <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' }}>
            <View style={{ backgroundColor: '#ffffff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '80%', paddingBottom: Math.max(insets.bottom, 14) }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, backgroundColor: '#0f172a', borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
                <View>
                  <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>Admin Alerts & Notifications</Text>
                  <Text style={{ color: '#94a3b8', fontSize: 11, marginTop: 2 }}>Attendance Login/Logout, Reports & Updates</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  {adminUnreadCount > 0 && (
                    <TouchableOpacity
                      onPress={() => markAdminNotificationsRead(null)}
                      style={{ backgroundColor: 'rgba(251,191,36,0.18)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 }}
                    >
                      <Text style={{ color: '#fbbf24', fontSize: 11, fontWeight: '700' }}>Mark all read</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={() => setAdminNotifOpen(false)} style={{ padding: 4 }}>
                    <Text style={{ color: '#cbd5e1', fontSize: 18, fontWeight: '700' }}>✕</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <ScrollView style={{ padding: 12 }}>
                {adminNotifications.length === 0 ? (
                  <View style={{ paddingVertical: 36, alignItems: 'center' }}>
                    <Text style={{ color: '#64748b', fontSize: 13, textAlign: 'center' }}>
                      No alerts yet. HR/IT Attendance logins, logouts & daily reports will appear here.
                    </Text>
                  </View>
                ) : (
                  adminNotifications.map((n) => {
                    const nType = n.type || n.data?.type;
                    const mapTab = () => {
                      if (nType === 'attendance_login' || nType === 'attendance_logout' || nType === 'attendance_break') return 'hr_attendance';
                      if (nType === 'office_expense') return 'office_expenses';
                      if (nType === 'it_daily_report') return 'it_team_reports';
                      if (nType === 'hr_daily_report') return 'hr_daily_reports';
                      if (nType === 'ad_status_update') return 'ads';
                      if (nType === 'new_application' || nType === 'application_status_update') return 'applications';
                      return 'dashboard';
                    };
                    return (
                      <TouchableOpacity
                        key={n.id}
                        activeOpacity={0.75}
                        onPress={() => {
                          if (!n.read) markAdminNotificationsRead(n.id);
                          setAdminNotifOpen(false);
                          setAdminTab(mapTab());
                        }}
                        style={{
                          padding: 12,
                          borderRadius: 12,
                          marginBottom: 8,
                          backgroundColor: n.read ? '#f8fafc' : '#fefce8',
                          borderWidth: 1,
                          borderColor: n.read ? '#e2e8f0' : '#fde047',
                          flexDirection: 'row',
                          alignItems: 'flex-start',
                          gap: 10,
                        }}
                      >
                        <View
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: 4,
                            backgroundColor: n.read ? '#cbd5e1' : '#ef4444',
                            marginTop: 5,
                          }}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 13.5, fontWeight: n.read ? '600' : '800', color: '#0f172a' }}>
                            {n.title}
                          </Text>
                          <Text style={{ fontSize: 12, color: '#475569', marginTop: 3 }}>
                            {n.body}
                          </Text>
                          <Text style={{ fontSize: 10.5, color: '#94a3b8', marginTop: 4 }}>
                            {n.createdAt ? new Date(n.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true }) : ''}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

    // ------------------------------------
  // BRANCH MANAGER PORTAL
  // ------------------------------------
  // ------------------------------------
  // CORPORATE CLIENT PORTAL
  // ------------------------------------
  if (currentUser.role === 'client') {
    return <ClientDashboardScreen currentUser={currentUser} onLogout={handleLogout} />;
  }

  // ------------------------------------
  // HR MANAGER PORTAL (CENTRALIZED)
  // ------------------------------------
  if (currentUser.role === 'hr_manager') {
    return <HrManagerDashboardScreen currentUser={currentUser} onLogout={handleLogout} />;
  }

  // ------------------------------------
  // IT TEAM PORTAL
  // ------------------------------------
  if (currentUser.role === 'it_team') {
    return <ItTeamDashboardScreen currentUser={currentUser} onLogout={handleLogout} />;
  }

  // ------------------------------------
  // BRANCH MANAGER PORTAL
  // ------------------------------------
  if (currentUser.role === 'branch_manager') {
    return <BranchManagerDashboardScreen currentUser={currentUser} onLogout={handleLogout} />;
  }

  // ------------------------------------
  // TEAM LEADER PORTAL
  // ------------------------------------
  if (currentUser.role === 'team_leader') {
    return <TeamLeaderDashboardScreen currentUser={currentUser} onLogout={handleLogout} />;
  }

  // ------------------------------------
  // OPERATIONS / ADMIN / SECURITY STAFF PORTAL
  // ------------------------------------
  if (['branch_operation_manager', 'branch_admin', 'security'].includes(currentUser.role)) {
    return (
      <View style={styles.appContainer}>
        <AdminHeader currentUser={currentUser} onLogout={handleLogout} />
        <HrAttendanceSalaryScreen currentUser={currentUser} userRole={currentUser.role} defaultSection="attendance" />
      </View>
    );
  }

  // ------------------------------------
  // HR PORTAL
  // ------------------------------------
  const getHrScreenInfo = () => {
    switch (hrTab) {
      case 'home':
      case 'overview':
        return {
          title: 'HR Dashboard',
          content: (
            <HrOverviewScreen
              currentUser={currentUser}
              isSalaryHr={isSalaryHrUser}
              onNavigateTab={(tab, filter) => {
                setHrTab(tab);
                if (filter) setHrAppliedFilter(filter);
              }}
              onOpenMenu={() => setHrMenuOpen(true)}
            />
          ),
        };
      case 'bank_jobs':
      case 'job_openings':
        return {
          title: 'Bank Jobs & Referral Links',
          content: <HrJobOpeningsScreen currentUser={currentUser} initialTab="banking" />,
        };
      case 'it_jobs':
      case 'it_programs':
        return {
          title: 'IT Jobs & Referral Links',
          content: <HrJobOpeningsScreen currentUser={currentUser} initialTab="it" />,
        };
      case 'applied':
        return {
          title: 'Candidate Applications',
          content: <HrAppliedScreen currentUser={currentUser} isSalaryHr={isSalaryHrUser} initialFilter={hrAppliedFilter} regularOnly={true} onNavigateToOfferLetters={() => setHrTab('offer_letters')} />,
        };
      case 'paid_applied':
        return {
          title: 'Paid Applied (₹1,499)',
          content: <HrAppliedScreen currentUser={currentUser} isSalaryHr={isSalaryHrUser} initialFilter="All" paidOnly={true} onNavigateToOfferLetters={() => setHrTab('offer_letters')} />,
        };
      case 'enquiries':
        return {
          title: 'Enquiries',
          content: <EnquiryListScreen currentUser={currentUser} isAdmin={false} />,
        };
      case 'qr_code':
        return {
          title: 'Enquiry QR Codes',
          content: <HrQrEnquiryScreen currentUser={currentUser} mode="qr" />,
        };
      case 'enquiry_link':
        return {
          title: 'Enquiry Links',
          content: <HrQrEnquiryScreen currentUser={currentUser} mode="link" />,
        };
      case 'offer_letters':
        return {
          title: 'Candidate Offer Letters',
          content: <OfferLettersScreen currentUser={currentUser} />,
        };
      case 'this_month_target':
        return {
          title: 'This Month Target 🎯',
          content: (
            <MonthlyTargetsScreen
              currentUser={currentUser}
              userRole={currentUser?.role || 'hr'}
              onBack={() => setHrTab('home')}
            />
          ),
        };
      case 'offers_targets':
      case 'offer_targets':
        return {
          title: 'Offers & Targets Dashboard',
          content: <OffersTargetsScreen currentUser={currentUser} />,
        };
      case 'interviews':
      case 'interview':
        return {
          title: 'Candidate Interviews',
          content: <HrInterviewsScreen currentUser={currentUser} />,
        };
      case 'partners':
        return {
          title: 'Partner Management',
          content: <HrPartnersScreen currentUser={currentUser} />,
        };
      case 'incentive_slot':
        if (isSalaryHrUser) return { title: 'HR Dashboard', content: <HrOverviewScreen currentUser={currentUser} isSalaryHr={true} onNavigateTab={(tab, filter) => { setHrTab(tab); if (filter) setHrAppliedFilter(filter); }} onOpenMenu={() => setHrMenuOpen(true)} /> };
        return {
          title: 'Incentive Slots',
          content: <HrIncentiveSlotScreen currentUser={currentUser} />,
        };
      case 'incentives':
        if (isSalaryHrUser) return { title: 'HR Dashboard', content: <HrOverviewScreen currentUser={currentUser} isSalaryHr={true} onNavigateTab={(tab, filter) => { setHrTab(tab); if (filter) setHrAppliedFilter(filter); }} onOpenMenu={() => setHrMenuOpen(true)} /> };
        return {
          title: 'Incentives & Rewards',
          content: <HrIncentivesScreen currentUser={currentUser} />,
        };
      case 'wallet':
        if (isSalaryHrUser) return { title: 'HR Dashboard', content: <HrOverviewScreen currentUser={currentUser} isSalaryHr={true} onNavigateTab={(tab, filter) => { setHrTab(tab); if (filter) setHrAppliedFilter(filter); }} onOpenMenu={() => setHrMenuOpen(true)} /> };
        return {
          title: 'Commission Wallet',
          content: <PartnerWalletScreen currentUser={currentUser} />,
        };
      case 'follow_ups':
      case 'follow_up':
        return {
          title: 'Follow-up Central',
          content: <FollowUpScreen currentUser={currentUser} />,
        };
      case 'bank_proof':
        return {
          title: 'Bank Payment Proofs',
          content: <HrBankProofScreen currentUser={currentUser} />,
        };
      case 'ads':
        return {
          title: 'Ads & Campaigns 📢',
          content: <AdminAdCampaignsScreen currentUser={currentUser} />,
        };
      case 'attendance':
        return {
          title: 'Login / Attendance ⏰',
          content: (
            <HrAttendanceSalaryScreen
              currentUser={currentUser}
              userRole={currentUser?.role || 'hr'}
              defaultSection="attendance"
            />
          ),
        };
      case 'salary':
        return {
          title: 'Salary Calculation 💰',
          content: (
            <HrAttendanceSalaryScreen
              currentUser={currentUser}
              userRole={currentUser?.role || 'hr'}
              defaultSection="salary"
            />
          ),
        };
      case 'expenses':
        return {
          title: 'Office Expenses 🧾',
          content: (
            <OfficeExpensesScreen
              currentUser={currentUser}
              userRole={currentUser?.role || 'hr'}
              branch={currentUser?.branch || ''}
            />
          ),
        };
      case 'daily_report':
        return {
          title: 'HR Daily & Monthly Report 📝',
          content: (
            <HrDailyReportScreen
              currentUser={currentUser}
              userRole={currentUser?.role || 'hr'}
            />
          ),
        };
      case 'settings':
        return {
          title: 'HR Account & Profile',
          content: <HrSettingsScreen currentUser={currentUser} onLogout={handleLogout} />,
        };
      default:
        return {
          title: 'HR Dashboard',
          content: (
            <HrOverviewScreen
              currentUser={currentUser}
              hrCallRequests={hrCallRequests}
              onResolveCallRequest={resolveHrCallRequest}
              onRefreshCallRequests={() => loadHrCallRequests(true)}
              onNavigateTab={(tab, filter) => {
                setHrTab(tab);
                if (filter) setHrAppliedFilter(filter);
              }}
              onOpenMenu={() => setHrMenuOpen(true)}
            />
          ),
        };
    }
  };

  const hrScreen = getHrScreenInfo();
  const hrPendingCallCount = (hrCallRequests || []).filter((r) => r.status === 'Pending').length;

  return (
    <View style={styles.appContainer}>
      <AdminHeader
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenMenu={() => setHrMenuOpen(true)}
        unreadCount={hrPendingCallCount}
        onOpenNotifications={() => {
          loadHrCallRequests(true);
          setHrNotifOpen(true);
        }}
      />

      {/* Live Floating HR Call Request Banner */}
      {hrLiveBanner && (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => {
            setHrLiveBanner(null);
            setHrNotifOpen(true);
          }}
          style={{
            position: 'absolute',
            top: Math.max(insets.top, 12) + 64,
            left: 12,
            right: 12,
            zIndex: 9999,
            backgroundColor: '#0f172a',
            borderRadius: 14,
            paddingHorizontal: 14,
            paddingVertical: 12,
            borderLeftWidth: 4,
            borderLeftColor: '#ef4444',
            shadowColor: '#000',
            shadowOpacity: 0.28,
            shadowRadius: 10,
            elevation: 8,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fca5a5', fontWeight: '900', fontSize: 13 }} numberOfLines={1}>
              {hrLiveBanner.title || '📞 Candidate Call Request'}
            </Text>
            {hrLiveBanner.body ? (
              <Text style={{ color: '#e2e8f0', fontSize: 11.5, marginTop: 2 }} numberOfLines={2}>
                {hrLiveBanner.body}
              </Text>
            ) : null}
          </View>
          <TouchableOpacity onPress={() => setHrLiveBanner(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={{ color: '#94a3b8', fontWeight: '800', fontSize: 15 }}>✕</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      )}

      <View style={styles.screenWrapper}>{hrScreen.content}</View>

      {/* HR Bottom Bar: Home, Applied, Interview, Incentives, More */}
      <View style={[styles.adminBottomBar, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
        {[
          { key: 'home', label: 'Home' },
          { key: 'applied', label: 'Applied' },
          { key: 'interviews', label: 'Interview' },
          ...(!isSalaryHrUser ? [{ key: 'incentives', label: 'Incentives' }] : []),
          { key: 'more', label: 'More' },
        ].map((item) => {
          const isActive =
            item.key === 'more'
              ? ['partners', 'incentive_slot', 'settings'].includes(hrTab) || hrMenuOpen
              : item.key === 'home'
              ? hrTab === 'home' || hrTab === 'overview'
              : item.key === 'interviews'
              ? hrTab === 'interviews' || hrTab === 'interview'
              : hrTab === item.key;
          const tintColor = isActive ? '#f59e0b' : '#94a3b8';

          return (
            <TouchableOpacity
              key={item.key}
              style={styles.bottomTabItem}
              onPress={() => {
                if (item.key === 'more') {
                  setHrMenuOpen(true);
                } else {
                  setHrTab(item.key);
                }
              }}
              activeOpacity={0.7}
            >
              <View style={styles.bottomTabIconBox}>
                {renderBottomIcon(item.key, tintColor, 22)}
              </View>
              <Text
                style={[
                  styles.bottomTabLabel,
                  { color: tintColor },
                  isActive && styles.bottomTabLabelActive,
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* HR SIDEBAR DRAWER (When user clicks More) */}
      <Modal
        visible={hrMenuOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setHrMenuOpen(false)}
      >
        <View style={styles.drawerBackdrop}>
          <View style={[styles.drawerPanel, { paddingTop: Math.max(insets.top, 12) + 8 }]}>
            {/* Header matching HR Website */}
            <View style={styles.drawerBrandHeader}>
              <View style={styles.drawerBrandLeft}>
                <Image
                  source={require('../assets/images/logo.png')}
                  style={styles.drawerLogo}
                  resizeMode="contain"
                />
                <View>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={styles.brandFIC}>FIC </Text>
                    <Text style={styles.brandPro}>RecruitPro</Text>
                  </View>
                  <Text style={styles.drawerPortalSub}>HR WORKSPACE</Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setHrMenuOpen(false)}
                style={styles.drawerCloseBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.drawerCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Section Header Matching Website in Image 1 */}
            <View style={styles.sectionHeaderBox}>
              <Text style={{ color: '#ffffff', fontSize: 16, fontWeight: '800' }}>
                {currentUser?.role === 'agent' ? 'Partner Workspace' : currentUser?.role === 'wfh_hr' ? '🏠 Work From HR' : 'HR Workspace'}
              </Text>
              <Text style={{ color: '#94a3b8', fontSize: 11, marginTop: 2 }}>
                {currentUser?.role === 'agent'
                  ? 'Manage your candidates & earnings'
                  : currentUser?.role === 'wfh_hr' && currentUser?.branch
                    ? `Branch: ${currentUser.branch}`
                    : 'Manage your referrals'}
              </Text>
            </View>

            {/* Sidebar Navigation Items */}
            <ScrollView style={styles.drawerListScroll} showsVerticalScrollIndicator={false}>
              {[
                { key: 'home', label: 'Overview', icon: '📊' },
                { key: 'bank_jobs', label: `Bank Jobs (${counts.jobs || 17})`, icon: '💼' },
                { key: 'it_jobs', label: `IT Jobs (${counts.itPrograms || 35})`, icon: '🎓' },
                { key: 'applied', label: 'Applied', icon: '👥' },
                ...(currentUser?.role !== 'agent' ? [
                  { key: 'daily_report', label: 'Daily & Monthly Report 📝', icon: '📝' },
                ] : []),
                { key: 'paid_applied', label: 'Paid Applied (₹1499)', icon: '💳' },
                { key: 'enquiries', label: 'Enquiry', icon: '📩' },
                ...(currentUser?.canAccessQrCode ? [{ key: 'qr_code', label: 'QR Code', icon: '📱' }] : []),
                ...(currentUser?.canAccessEnquiryLink ? [{ key: 'enquiry_link', label: 'Enquiry Link', icon: '🔗' }] : []),
                { key: 'offer_letters', label: 'Offer Letters 📄', icon: '📄' },
                { key: 'interviews', label: 'Interviews', icon: '📅' },
                ...(currentUser?.role !== 'agent' ? [
                  { key: 'partners', label: 'Partners', icon: '🤝' },
                ] : []),
                ...(!isSalaryHrUser ? [
                  { key: 'incentive_slot', label: 'Incentive Slot', icon: '💼' },
                  { key: 'incentives', label: 'Incentives', icon: '🎁' },
                  { key: 'wallet', label: 'My Wallet 💼', icon: '💰' },
                ] : []),
                ...(currentUser?.role !== 'agent' ? [
                  { key: 'attendance', label: 'Login / Attendance ⏰', icon: '⏰' },
                  { key: 'salary', label: 'Salary Calculation 💰', icon: '💵' },
                  { key: 'expenses', label: 'Office Expenses 🧾', icon: '🧾' },
                  { key: 'follow_ups', label: 'Follow-up Central 🎧', icon: '🎧' },
                  { key: 'this_month_target', label: 'This Month Target 🎯', icon: '🎯' },
                  { key: 'offers_targets', label: 'Offers & Targets 🔥', icon: '🎯' },
                  { key: 'ads', label: 'Ads & Campaigns 📢', icon: '📢' },
                ] : []),
                { key: 'bank_proof', label: 'Bank Proof 💳', icon: '💳' },
                { key: 'settings', label: 'Settings', icon: '⚙️' },
              ].map((item) => {
                const isSelected =
                  item.key === 'home'
                    ? hrTab === 'home' || hrTab === 'overview'
                    : item.key === 'interviews'
                    ? hrTab === 'interviews' || hrTab === 'interview'
                    : item.key === 'bank_jobs'
                    ? hrTab === 'bank_jobs' || hrTab === 'job_openings'
                    : item.key === 'it_jobs'
                    ? hrTab === 'it_jobs' || hrTab === 'it_programs'
                    : hrTab === item.key;

                return (
                  <TouchableOpacity
                    key={item.key}
                    style={[
                      styles.sidebarItem,
                      isSelected && styles.sidebarItemActive,
                    ]}
                    onPress={() => {
                      setHrTab(item.key);
                      setHrMenuOpen(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.sidebarItemIcon,
                        isSelected && styles.sidebarItemIconActive,
                      ]}
                    >
                      {item.icon}
                    </Text>
                    <Text
                      style={[
                        styles.sidebarItemLabel,
                        isSelected && styles.sidebarItemLabelActive,
                      ]}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Below Sign Out option */}
            <View style={[styles.drawerFooter, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
              <View style={styles.drawerFooterUser}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.drawerUserName} numberOfLines={1}>
                    {currentUser?.name || 'Priyadharshini'}
                  </Text>
                  <Text style={styles.drawerUserRole}>
                    HR Partner ({currentUser?.referralCode || 'HR-27394'})
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={handleLogout}
                  style={styles.drawerLogoutBtn}
                  activeOpacity={0.7}
                >
                  <Text style={styles.drawerLogoutText}>↳ Sign Out</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Right Backdrop (Tap outside to close) */}
          <TouchableOpacity
            style={styles.drawerDismissBackdrop}
            activeOpacity={1}
            onPress={() => setHrMenuOpen(false)}
          />
        </View>
      </Modal>

      {/* HR Candidate Call Requests & Alerts Modal */}
      <Modal
        visible={hrNotifOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setHrNotifOpen(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#ffffff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '80%', paddingBottom: Math.max(insets.bottom, 14) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, backgroundColor: '#0f172a', borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
              <View>
                <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>
                  📞 Candidate Call Requests {hrPendingCallCount > 0 ? `(${hrPendingCallCount})` : ''}
                </Text>
                <Text style={{ color: '#94a3b8', fontSize: 11, marginTop: 2 }}>
                  Callbacks requested by your referred candidates
                </Text>
              </View>
              <TouchableOpacity onPress={() => setHrNotifOpen(false)} style={{ padding: 4 }}>
                <Text style={{ color: '#cbd5e1', fontSize: 18, fontWeight: '700' }}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={{ padding: 12 }}>
              {(!hrCallRequests || hrCallRequests.length === 0) ? (
                <View style={{ paddingVertical: 36, alignItems: 'center' }}>
                  <Text style={{ color: '#64748b', fontSize: 13, textAlign: 'center' }}>
                    No candidate call requests yet. When a candidate clicks Call Request on Status Portal, it appears here immediately.
                  </Text>
                </View>
              ) : (
                hrCallRequests.map((req) => {
                  const isPending = req.status === 'Pending';
                  return (
                    <View
                      key={req.id}
                      style={{
                        backgroundColor: isPending ? '#fef2f2' : '#f8fafc',
                        borderWidth: 1,
                        borderColor: isPending ? '#fecaca' : '#e2e8f0',
                        borderRadius: 12,
                        padding: 12,
                        marginBottom: 10,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <Text style={{ fontSize: 14, fontWeight: '800', color: '#0f172a', flex: 1 }}>
                          {req.candidateName} {req.applicationNumber ? `(${req.applicationNumber})` : ''}
                        </Text>
                        <View
                          style={{
                            backgroundColor: isPending ? '#ef4444' : '#10b981',
                            paddingHorizontal: 8,
                            paddingVertical: 2,
                            borderRadius: 6,
                          }}
                        >
                          <Text style={{ color: '#fff', fontSize: 10, fontWeight: '800' }}>
                            {isPending ? 'PENDING' : 'CALLED'}
                          </Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: 12, color: '#475569', marginBottom: 4 }}>
                        {req.jobTitle}{req.companyName ? ` • ${req.companyName}` : ''}
                      </Text>
                      <Text style={{ fontSize: 11.5, color: '#64748b', marginBottom: isPending ? 10 : 0 }}>
                        📱 {req.candidateMobile || 'N/A'} • {req.createdAt ? new Date(req.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}
                      </Text>
                      {isPending && (
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          {req.candidateMobile ? (
                            <TouchableOpacity
                              onPress={() => Linking.openURL(`tel:${req.candidateMobile}`)}
                              style={{
                                flex: 1,
                                backgroundColor: '#2563eb',
                                paddingVertical: 8,
                                borderRadius: 8,
                                alignItems: 'center',
                              }}
                            >
                              <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>📞 Call Now</Text>
                            </TouchableOpacity>
                          ) : null}
                          <TouchableOpacity
                            onPress={() => resolveHrCallRequest(req.id)}
                            disabled={resolvingCallReqId === req.id}
                            style={{
                              flex: 1,
                              backgroundColor: resolvingCallReqId === req.id ? '#94a3b8' : '#10b981',
                              paddingVertical: 8,
                              borderRadius: 8,
                              alignItems: 'center',
                            }}
                          >
                            <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>
                              {resolvingCallReqId === req.id ? 'Saving...' : '✅ Mark Called'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f172a',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#94a3b8',
    fontWeight: '600',
  },
  appContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  screenWrapper: {
    flex: 1,
  },

  // Admin Bottom Bar
  adminBottomBar: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    paddingBottom: 6,
    paddingTop: 6,
  },
  bottomTabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  bottomTabIconBox: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomTabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
    marginTop: 4,
  },
  bottomTabLabelActive: {
    color: '#f59e0b',
    fontWeight: '700',
  },
  tabBadge: {
    position: 'absolute',
    top: -5,
    right: -10,
    backgroundColor: '#ea580c',
    borderRadius: 9,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3.5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#0f172a',
  },
  tabBadgeText: {
    color: '#ffffff',
    fontSize: 9.5,
    fontWeight: '800',
    textAlign: 'center',
  },

  // LEFT SIDEBAR DRAWER (Matching Website in Image 1)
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

  // Section Header matching Image 1
  sectionHeaderBox: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
  },
  sectionHeaderLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },

  drawerListScroll: {
    flex: 1,
  },

  // Nav Item styles (Active: Vibrant Blue Pill matching Image 1)
  sidebarItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginHorizontal: 10,
    marginVertical: 2,
    borderRadius: 8,
  },
  sidebarItemActive: {
    backgroundColor: '#2563eb', // exact vibrant blue pill from web portal in Image 1
    borderColor: '#2563eb',
  },
  drawerSplitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 10,
    marginTop: 2,
    marginBottom: 6,
    gap: 8,
  },
  drawerSplitItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(30, 41, 59, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  drawerSplitIcon: {
    fontSize: 15,
    color: '#94a3b8',
    marginRight: 6,
  },
  drawerSplitLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#cbd5e1',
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
    fontSize: 13.5,
    fontWeight: '600',
    color: '#94a3b8',
    flex: 1,
  },
  sidebarItemLabelActive: {
    color: '#ffffff',
    fontWeight: '800',
  },

  // Drawer Footer
  drawerFooter: {
    paddingHorizontal: 16,
    paddingTop: 14,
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

  // HR Bottom Bar
  hrBottomBar: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    paddingBottom: 6,
    paddingTop: 6,
  },
  hrTabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  hrTabIcon: {
    fontSize: 18,
    opacity: 0.65,
  },
  hrTabIconActive: {
    opacity: 1,
  },
  hrTabLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#94a3b8',
    marginTop: 2,
  },
  hrTabLabelActive: {
    color: '#f59e0b',
    fontWeight: '700',
  },
});
