import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Image,
  Linking,
  NativeModules,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import apiClient from '../../services/api';
import { ACTIVE_API_URL } from '../../constants/config';
import AutoLogoutUnlockModal from '../../components/common/AutoLogoutUnlockModal';
import UnlockApprovalsPanel from '../../components/common/UnlockApprovalsPanel';
import ManageAttendanceAccessModal from '../../components/common/ManageAttendanceAccessModal';

const { GpsCamera } = NativeModules;

const formatIstStampString = () => {
  const now = new Date();
  const weekday = now.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long' });
  const datePart = now.toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric' });
  const timePart = now.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase();
  return `${weekday}, ${datePart} ${timePart} GMT +05:30`;
};

const normalizeBranch = (b) => {
  const raw = String(b || '').trim();
  const low = raw.toLowerCase();
  if (!low) return '';
  if (low.includes('krishnagiri')) return 'Krishnagiri';
  if (low.includes('bengaluru') || low.includes('bangalore') || low.includes('bangaluru')) return 'Bengaluru';
  if (low.includes('tirupattur') || low.includes('thirupattur')) return 'Tirupattur';
  if (low.includes('work from home') || low === 'wfh') return 'Work From Home';
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
};

const getCurrentMonthIst = () => {
  const ist = new Date(Date.now() + 330 * 60 * 1000);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}`;
};

const getTodayDateIst = () => {
  const ist = new Date(Date.now() + 330 * 60 * 1000);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(ist.getUTCDate()).padStart(2, '0')}`;
};

const getYesterdayDateIst = () => {
  const ist = new Date(Date.now() + 330 * 60 * 1000 - 86400000);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(ist.getUTCDate()).padStart(2, '0')}`;
};

const getMonthDatesList = (monthStr) => {
  const [y, m] = String(monthStr || '').split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return [];
  const days = new Date(y, m, 0).getDate();
  const out = [];
  for (let d = days; d >= 1; d--) {
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dateStr = `${monthStr}-${String(d).padStart(2, '0')}`;
    const weekday = dt.toLocaleDateString('en-IN', { timeZone: 'UTC', weekday: 'short' });
    out.push({ dateStr, label: `${String(d).padStart(2, '0')} (${weekday})` });
  }
  return out;
};

const getCalendarDaysInMonth = (monthStr) => {
  const [y, m] = String(monthStr || '').split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return 30;
  return new Date(y, m, 0).getDate();
};

const getRecentMonthOptions = () => {
  const ist = new Date(Date.now() + 330 * 60 * 1000);
  const opts = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() - i, 1));
    const val = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    opts.push(val);
  }
  return opts;
};

const formatIstTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const formatDuration = (mins) => {
  const m = Number(mins) || 0;
  if (m <= 0) return '0m';
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h > 0 ? `${h}h ${r}m` : `${r}m`;
};

const renderBreakLunchSummaryBox = (breaks = [], activeBreak = null) => {
  const list = Array.isArray(breaks) ? breaks : [];
  const breakMins = list.filter((b) => String(b.type).toLowerCase() !== 'lunch').reduce((s, b) => s + (Number(b.durationMinutes) || 0), 0);
  const lunchMins = list.filter((b) => String(b.type).toLowerCase() === 'lunch').reduce((s, b) => s + (Number(b.durationMinutes) || 0), 0);
  const hasActive = Boolean(activeBreak?.startAt);
  if (!hasActive && breakMins === 0 && lunchMins === 0 && list.length === 0) return null;

  return (
    <View style={{ marginTop: 8, padding: 8, borderRadius: 8, backgroundColor: '#fff7ed', borderWidth: 1, borderColor: '#fed7aa' }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        {hasActive && (
          <View style={{ backgroundColor: '#fef3c7', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1, borderColor: '#fcd34d' }}>
            <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#b45309' }}>
              {String(activeBreak.type).toLowerCase() === 'lunch' ? '🍽️ Lunch ON' : '☕ Break ON'} ({formatIstTime(activeBreak.startAt)})
            </Text>
          </View>
        )}
        {breakMins > 0 && (
          <Text style={{ fontSize: 11, fontWeight: '800', color: '#c2410c' }}>☕ Break: {formatDuration(breakMins)}</Text>
        )}
        {lunchMins > 0 && (
          <Text style={{ fontSize: 11, fontWeight: '800', color: '#a16207' }}>🍽️ Lunch: {formatDuration(lunchMins)}</Text>
        )}
      </View>
      {list.slice(0, 3).map((b, idx) => (
        <Text key={idx} style={{ fontSize: 10.5, color: '#64748b', marginTop: 2 }}>
          {String(b.type).toLowerCase() === 'lunch' ? '🍽️' : '☕'} {formatIstTime(b.startAt)} → {b.endAt ? `${formatIstTime(b.endAt)} (${b.durationMinutes || 0}m)` : 'Ongoing'}
        </Text>
      ))}
    </View>
  );
};

const BADGE_STYLE = {
  Present: { bg: '#dcfce7', text: '#15803d' },
  'Half Day': { bg: '#fef3c7', text: '#b45309' },
  Absent: { bg: '#fee2e2', text: '#b91c1c' },
  Leave: { bg: '#e0e7ff', text: '#4338ca' },
  'Checked In': { bg: '#dcfce7', text: '#15803d' },
  'Checked Out': { bg: '#dbeafe', text: '#1d4ed8' },
  'Not Logged In': { bg: '#f1f5f9', text: '#64748b' },
  Paid: { bg: '#dcfce7', text: '#15803d' },
  Approved: { bg: '#dbeafe', text: '#1d4ed8' },
  Pending: { bg: '#fef3c7', text: '#b45309' },
};

export default function HrAttendanceSalaryScreen({
  currentUser,
  userRole = 'hr',
  branch = '',
  defaultSection = 'attendance',
  hideSectionToggle = false,
}) {
  const canManageTeam = ['admin', 'branch_manager', 'hr_manager'].includes(userRole);
  const canToggleSelfView = ['branch_manager', 'hr_manager'].includes(userRole);
  const [viewScope, setViewScope] = useState('team'); // 'team' | 'self'
  const isAdminOrBm = canManageTeam && !(canToggleSelfView && viewScope === 'self');
  const isBranchManager = userRole === 'branch_manager';
  const lockedBranch = isBranchManager ? normalizeBranch(branch || currentUser?.branch || '') : '';

  const [section, setSection] = useState(defaultSection);
  useEffect(() => {
    if (defaultSection) setSection(defaultSection);
  }, [defaultSection]);

  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthIst());
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedHrFilter, setSelectedHrFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [attViewMode, setAttViewMode] = useState('today'); // 'today' | 'logs'
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [namePickerOpen, setNamePickerOpen] = useState(false);
  const [namePickerSearch, setNamePickerSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState(lockedBranch || 'all');
  const [roleGroupFilter, setRoleGroupFilter] = useState('all'); // 'all' | 'hr' | 'it'
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [myStatus, setMyStatus] = useState(null);
  const [workMode, setWorkMode] = useState(currentUser?.role === 'wfh_hr' ? 'Work From Home' : 'Office');
  const [punchNote, setPunchNote] = useState('');

  const [attListData, setAttListData] = useState({ records: [], hrSummaries: [], stats: {} });
  const [salaryData, setSalaryData] = useState({ records: [], summary: {} });

  const [manualModal, setManualModal] = useState(null);
  const [salaryModal, setSalaryModal] = useState(null);
  const [previewPunch, setPreviewPunch] = useState(null); // { mode, photoBase64, lat, lng, headline, address }
  const [proofModal, setProofModal] = useState(null); // { title, photoUrl, time, lat, lng, address }
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [unlockRequests, setUnlockRequests] = useState([]);
  const [accessModalOpen, setAccessModalOpen] = useState(false);

  const monthOptions = useMemo(() => getRecentMonthOptions(), []);

  const loadData = useCallback(async () => {
    try {
      const effectiveBranch = lockedBranch || branchFilter;
      const branchQ = effectiveBranch && effectiveBranch !== 'all' ? `&branch=${encodeURIComponent(effectiveBranch)}` : '';

      if (!isAdminOrBm) {
        const myId = currentUser?.id || currentUser?._id || currentUser?.referralCode;
        await Promise.all([
          apiClient.get(`/api/hr-ops/attendance/status?hrId=${encodeURIComponent(myId)}&month=${selectedMonth}`)
            .then((stRes) => { setMyStatus(stRes.data || null); }),
          apiClient.get(`/api/hr-ops/salary/calculate?month=${selectedMonth}&hrId=${encodeURIComponent(myId)}`)
            .then((salRes) => { setSalaryData(salRes.data || { records: [], summary: {} }); }),
        ]);
      } else {
        const dateQ = selectedDate ? `&date=${encodeURIComponent(selectedDate)}` : '';
        await Promise.all([
          apiClient.get(`/api/hr-ops/attendance/list?month=${selectedMonth}${dateQ}${branchQ}&roleGroup=${roleGroupFilter}`)
            .then((attRes) => { setAttListData(attRes.data || { records: [], hrSummaries: [], stats: {} }); }),
          apiClient.get(`/api/hr-ops/salary/calculate?month=${selectedMonth}${branchQ}&roleGroup=${roleGroupFilter}`)
            .then((salRes) => { setSalaryData(salRes.data || { records: [], summary: {} }); }),
          apiClient.get(`/api/hr-ops/attendance/unlock-requests?status=all${branchQ}`)
            .then((ulRes) => { setUnlockRequests(ulRes?.data?.requests || []); })
            .catch(() => null),
        ]);
      }
    } catch (err) {
      console.log('HR ops load error:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedMonth, selectedDate, branchFilter, roleGroupFilter, lockedBranch, isAdminOrBm, currentUser]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  const runPunchWithGpsCamera = async (mode) => {
    try {
      if (Platform.OS === 'android') {
        const grants = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.CAMERA,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]);
        if (grants[PermissionsAndroid.PERMISSIONS.CAMERA] !== PermissionsAndroid.RESULTS.GRANTED) {
          Alert.alert('Permission Needed', 'Camera permission is required for Attendance selfie proof.');
          return;
        }
        if (grants[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] !== PermissionsAndroid.RESULTS.GRANTED) {
          Alert.alert('Permission Needed', 'GPS Location permission is required for Attendance location proof.');
          return;
        }
      }

      if (!GpsCamera) {
        Alert.alert('Unavailable', 'GPS Camera module not available.');
        return;
      }

      setActionLoading(true);
      let lat = null;
      let lng = null;
      let headline = 'GPS Location Verified';
      let fullAddress = '';

      try {
        const loc = await GpsCamera.getCurrentLocation();
        lat = loc?.latitude ?? null;
        lng = loc?.longitude ?? null;
        if (lat !== null && lng !== null) {
          const geoRes = await apiClient.get(`/api/hr-ops/reverse-geocode?lat=${lat}&lng=${lng}`).catch(() => null);
          if (geoRes?.data) {
            headline = geoRes.data.headline || headline;
            fullAddress = geoRes.data.fullAddress || `Lat ${lat.toFixed(5)}, Long ${lng.toFixed(5)}`;
          } else {
            fullAddress = `Lat ${lat.toFixed(6)}° Long ${lng.toFixed(6)}°`;
          }
        }
      } catch (gpsErr) {
        setActionLoading(false);
        Alert.alert('GPS Required', gpsErr?.message || 'Please turn ON Device GPS / Location and try again.');
        return;
      }

      const latLngText = lat !== null && lng !== null
        ? `Lat ${Number(lat).toFixed(6)}°  Long ${Number(lng).toFixed(6)}°`
        : 'GPS Coordinates Captured';
      const istStamp = formatIstStampString();

      const stampedPhoto = await GpsCamera.captureSelfieWithGpsOverlay(
        headline,
        fullAddress || headline,
        latLngText,
        istStamp
      );
      setActionLoading(false);

      if (stampedPhoto) {
        setPreviewPunch({
          mode,
          photoBase64: stampedPhoto,
          lat,
          lng,
          headline,
          address: fullAddress || headline,
        });
      }
    } catch (err) {
      setActionLoading(false);
      if (!String(err?.message || '').toLowerCase().includes('cancel')) {
        Alert.alert('Camera / GPS Error', err?.message || 'Could not capture selfie proof.');
      }
    }
  };

  const handleConfirmPunch = async () => {
    if (!previewPunch) return;
    setActionLoading(true);
    try {
      const endpoint = previewPunch.mode === 'out'
        ? '/api/hr-ops/attendance/check-out'
        : '/api/hr-ops/attendance/check-in';
      await apiClient.post(endpoint, {
        hrId: currentUser?.id || currentUser?._id,
        hrName: currentUser?.name,
        hrRole: currentUser?.role,
        branch: currentUser?.branch,
        referralCode: currentUser?.referralCode,
        workMode,
        note: punchNote,
        photoBase64: previewPunch.photoBase64,
        lat: previewPunch.lat,
        lng: previewPunch.lng,
        address: previewPunch.address,
      });
      const wasOut = previewPunch.mode === 'out';
      setPreviewPunch(null);
      setPunchNote('');
      Alert.alert(
        wasOut ? 'Checked Out 🔴' : 'Checked In ✅',
        wasOut ? 'Logout selfie, GPS proof & work hours saved.' : 'Login selfie, GPS proof & attendance marked.'
      );
      await loadData();
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckIn = () => runPunchWithGpsCamera('in');
  const handleCheckOut = async () => {
    if (myStatus?.reportRequired && !myStatus?.todayReportSubmitted) {
      const hrLookupId = currentUser?.id || currentUser?._id || currentUser?.referralCode;
      try {
        const freshRes = await apiClient.get(`/api/hr-ops/attendance/status?hrId=${encodeURIComponent(hrLookupId)}&month=${selectedMonth}`);
        const freshData = freshRes.data || {};
        setMyStatus(freshData);
        if (freshData.reportRequired && !freshData.todayReportSubmitted) {
          Alert.alert(
            'Daily Report Required 📋',
            `Submit today's ${freshData.requiredReportType || 'Daily Report'} first before checking out.`
          );
          return;
        }
      } catch {
        Alert.alert(
          'Daily Report Required 📋',
          `Submit today's ${myStatus?.requiredReportType || 'Daily Report'} first before checking out.`
        );
        return;
      }
    }
    runPunchWithGpsCamera('out');
  };

  const handleSaveManualAtt = async () => {
    if (!manualModal) return;
    setActionLoading(true);
    try {
      await apiClient.post('/api/hr-ops/attendance/manual', {
        hrId: manualModal.hrId,
        hrName: manualModal.hrName,
        date: manualModal.date,
        status: manualModal.status,
        note: manualModal.note,
        updatedBy: currentUser?.name || userRole,
      });
      setManualModal(null);
      Alert.alert('Saved', 'Attendance updated!');
      await loadData();
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveSalary = async () => {
    if (!salaryModal) return;
    setActionLoading(true);
    try {
      await apiClient.post('/api/hr-ops/salary/save', {
        ...salaryModal,
        baseSalary: Number(salaryModal.baseSalary) || 0,
        workingDays: Number(salaryModal.workingDays) || 26,
        earnedIncentives: Number(salaryModal.earnedIncentives) || 0,
        bonus: Number(salaryModal.bonus) || 0,
        deductions: Number(salaryModal.deductions) || 0,
        updatedBy: currentUser?.name || userRole,
        updateUserBaseSalary: true,
      });
      setSalaryModal(null);
      Alert.alert('Saved 💰', 'Salary calculation saved!');
      await loadData();
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const mySalary = !isAdminOrBm ? (salaryData?.records?.[0] || null) : null;

  const nameFilterOptions = useMemo(() => {
    return [...(attListData.hrSummaries || [])]
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  }, [attListData.hrSummaries]);

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (attListData.hrSummaries || []).filter((h) => {
      if (selectedHrFilter !== 'all' && String(h.hrId) !== String(selectedHrFilter)) return false;
      if (statusFilter !== 'all' && String(h.todayStatus || '').toLowerCase() !== statusFilter.toLowerCase()) return false;
      if (!q) return true;
      return (
        String(h.name || '').toLowerCase().includes(q) ||
        String(h.referralCode || '').toLowerCase().includes(q) ||
        String(h.branch || '').toLowerCase().includes(q)
      );
    });
  }, [attListData.hrSummaries, searchQuery, selectedHrFilter, statusFilter]);

  const filteredAttLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (attListData.records || []).filter((r) => {
      if (selectedDate && r.date !== selectedDate) return false;
      if (selectedHrFilter !== 'all' && String(r.hrId) !== String(selectedHrFilter)) return false;
      if (statusFilter !== 'all') {
        const isRecActive = Boolean(r.checkInAt && !r.checkOutAt);
        const isRecOut = Boolean(r.checkOutAt);
        const effSt = isRecActive ? 'Checked In' : isRecOut && statusFilter === 'Checked Out' ? 'Checked Out' : (r.status || 'Present');
        if (String(effSt).toLowerCase() !== statusFilter.toLowerCase()) return false;
      }
      if (!q) return true;
      return (
        String(r.hrName || '').toLowerCase().includes(q) ||
        String(r.referralCode || '').toLowerCase().includes(q) ||
        String(r.date || '').toLowerCase().includes(q) ||
        String(r.branch || '').toLowerCase().includes(q)
      );
    });
  }, [attListData.records, searchQuery, selectedDate, selectedHrFilter, statusFilter]);

  const filteredSalaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (salaryData.records || []).filter((r) => {
      if (!q) return true;
      return (
        String(r.hrName || '').toLowerCase().includes(q) ||
        String(r.referralCode || '').toLowerCase().includes(q) ||
        String(r.branch || '').toLowerCase().includes(q)
      );
    });
  }, [salaryData.records, searchQuery]);

  const renderBadge = (status) => {
    const st = BADGE_STYLE[status] || BADGE_STYLE.Pending;
    return (
      <View style={[styles.badge, { backgroundColor: st.bg }]}>
        <Text style={[styles.badgeText, { color: st.text }]}>{status}</Text>
      </View>
    );
  };

  const modalPreviewProrated = useMemo(() => {
    if (!salaryModal) return 0;
    const base = Math.max(0, Number(salaryModal.baseSalary) || 0);
    const workDays = Math.max(1, Number(salaryModal.workingDays) || getCalendarDaysInMonth(salaryModal.month));
    const eff = (Number(salaryModal.presentDays) || 0) + (Number(salaryModal.halfDays) || 0) * 0.5;
    return Math.round((base / workDays) * eff);
  }, [salaryModal]);

  const modalPreviewNet = useMemo(() => {
    if (!salaryModal) return 0;
    const inc = Math.max(0, Number(salaryModal.earnedIncentives) || 0);
    const bon = Math.max(0, Number(salaryModal.bonus) || 0);
    const ded = Math.max(0, Number(salaryModal.deductions) || 0);
    return Math.max(0, Math.round(modalPreviewProrated + inc + bon - ded));
  }, [salaryModal, modalPreviewProrated]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}
    >
      {/* Top Section Switcher */}
      {!hideSectionToggle && (
        <View style={styles.switchRow}>
          <TouchableOpacity
            style={[styles.switchBtn, section === 'attendance' && styles.switchBtnActiveBlue]}
            onPress={() => setSection('attendance')}
          >
            <Text style={[styles.switchText, section === 'attendance' && styles.switchTextActiveBlue]}>
              ⏰ Login / Attendance
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.switchBtn, section === 'salary' && styles.switchBtnActiveGreen]}
            onPress={() => setSection('salary')}
          >
            <Text style={[styles.switchText, section === 'salary' && styles.switchTextActiveGreen]}>
              💰 Salary Calculation
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {canToggleSelfView && (
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
          <TouchableOpacity
            onPress={() => setViewScope('self')}
            style={[styles.monthPill, viewScope === 'self' && { backgroundColor: '#0f172a', borderColor: '#0f172a' }, { flex: 1, alignItems: 'center' }]}
          >
            <Text style={[styles.monthText, viewScope === 'self' && { color: '#ffffff' }]}>👤 My Own</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setViewScope('team')}
            style={[styles.monthPill, viewScope === 'team' && { backgroundColor: '#0f172a', borderColor: '#0f172a' }, { flex: 1, alignItems: 'center' }]}
          >
            <Text style={[styles.monthText, viewScope === 'team' && { color: '#ffffff' }]}>👥 Team Logs</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Month Picker Pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {monthOptions.map((m) => (
            <TouchableOpacity
              key={m}
              onPress={() => setSelectedMonth(m)}
              style={[styles.monthPill, selectedMonth === m && styles.monthPillActive]}
            >
              <Text style={[styles.monthText, selectedMonth === m && styles.monthTextActive]}>{m}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {loading ? (
        <ActivityIndicator size="large" color="#2563eb" style={{ marginTop: 40 }} />
      ) : (
        <>
          {/* ================= HR PERSONAL ATTENDANCE ================= */}
          {!isAdminOrBm && section === 'attendance' && (
            <View>
              <View style={[styles.heroCard, { backgroundColor: myStatus?.checkedIn ? '#065f46' : '#0f172a' }]}>
                <Text style={styles.heroDate}>📅 {myStatus?.todayDate || ''} • {currentUser?.name}</Text>
                <Text style={styles.heroStatus}>
                  {myStatus?.checkedIn ? '🟢 Currently Logged In (Working)' : myStatus?.checkedOut ? '🔵 Logged Out for Today' : '⚪ Not Logged In Yet'}
                </Text>
                <View style={styles.heroTimeRow}>
                  <Text style={styles.heroTimeText}>In: {formatIstTime(myStatus?.todayRecord?.checkInAt)}</Text>
                  <Text style={styles.heroTimeText}>Out: {formatIstTime(myStatus?.todayRecord?.checkOutAt)}</Text>
                  <Text style={styles.heroTimeText}>Hrs: {formatDuration(myStatus?.todayRecord?.totalMinutes)}</Text>
                </View>

                {!myStatus?.checkedIn && !myStatus?.checkedOut && !myStatus?.todayRecord?.checkOutAt && (
                  <View style={styles.modeRow}>
                    {['Office', 'Work From Home'].map((mode) => (
                      <TouchableOpacity
                        key={mode}
                        onPress={() => setWorkMode(mode)}
                        style={[styles.modePill, workMode === mode && styles.modePillActive]}
                      >
                        <Text style={[styles.modePillText, workMode === mode && { color: '#0f172a' }]}>
                          {mode === 'Office' ? '🏢 Office' : '🏠 WFH'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                <TextInput
                  style={styles.noteInput}
                  placeholder="Optional note..."
                  placeholderTextColor="#94a3b8"
                  value={punchNote}
                  onChangeText={setPunchNote}
                />

                {(() => {
                  const isCheckedOutToday = !myStatus?.checkedIn && Boolean(myStatus?.checkedOut || myStatus?.todayRecord?.checkOutAt);
                  const accessDenied = !myStatus?.checkedIn && !isCheckedOutToday && myStatus && myStatus.canAccessAttendance === false;
                  const lockInfo = myStatus?.autoLogoutLock;
                  const isLockedOut = !myStatus?.checkedIn && !isCheckedOutToday && !accessDenied && Boolean(lockInfo?.isLocked && !lockInfo?.canCheckInNow);
                  const isHalfReady = !myStatus?.checkedIn && !isCheckedOutToday && !accessDenied && Boolean(lockInfo?.isLocked && lockInfo?.canCheckInNow);
                  return (
                    <TouchableOpacity
                      disabled={actionLoading || isCheckedOutToday || accessDenied}
                      onPress={() => {
                        if (accessDenied) return;
                        if (isLockedOut) {
                          setUnlockModalOpen(true);
                          return;
                        }
                        if (myStatus?.checkedIn) handleCheckOut();
                        else handleCheckIn();
                      }}
                      style={[
                        styles.punchBtn,
                        {
                          backgroundColor: isCheckedOutToday
                            ? 'rgba(255, 255, 255, 0.14)'
                            : (isLockedOut || accessDenied)
                              ? '#fef2f2'
                              : myStatus?.checkedIn
                                ? ((myStatus?.reportRequired && !myStatus?.todayReportSubmitted) ? '#fffbeb' : '#ef4444')
                                : '#22c55e',
                          borderWidth: isCheckedOutToday || isLockedOut || accessDenied
                            ? 1
                            : (myStatus?.checkedIn && myStatus?.reportRequired && !myStatus?.todayReportSubmitted) ? 1.5 : 0,
                          borderColor: isCheckedOutToday
                            ? 'rgba(148, 163, 184, 0.45)'
                            : (isLockedOut || accessDenied)
                              ? '#fca5a5'
                              : '#f59e0b',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.punchBtnText,
                          {
                            color: isCheckedOutToday
                              ? '#cbd5e1'
                              : (isLockedOut || accessDenied)
                                ? '#b91c1c'
                                : myStatus?.checkedIn
                                  ? ((myStatus?.reportRequired && !myStatus?.todayReportSubmitted) ? '#b45309' : '#fff')
                                  : '#052e16',
                            fontSize: (isLockedOut || accessDenied) ? 12.5 : 15,
                          },
                        ]}
                      >
                        {actionLoading
                          ? 'Please wait...'
                          : isCheckedOutToday
                            ? '✓ Checked Out for Today'
                            : accessDenied
                              ? '🔒 Attendance Access Disabled by Admin'
                              : isLockedOut
                                ? (lockInfo?.unlockRequest?.status === 'approved'
                                  ? '⏳ Approved • Opens 1:00 PM IST'
                                  : '🔒 Locked • Upload Letter & Email')
                                : myStatus?.checkedIn
                                  ? ((myStatus?.reportRequired && !myStatus?.todayReportSubmitted)
                                    ? `🔒 Submit ${myStatus?.requiredReportType || 'Daily Report'} to Check Out`
                                    : '🔴 Logout / Check Out Now')
                                  : isHalfReady
                                    ? '🟡 Half-Day Check In Now'
                                    : '🟢 Login / Check In Now'}
                      </Text>
                    </TouchableOpacity>
                  );
                })()}
              </View>

              {!myStatus?.checkedIn && !myStatus?.checkedOut && !myStatus?.todayRecord?.checkOutAt && myStatus?.autoLogoutLock?.isLocked && (
                <View style={{
                  marginBottom: 12,
                  padding: 12,
                  borderRadius: 12,
                  backgroundColor: myStatus.autoLogoutLock.canCheckInNow ? '#ecfdf5' : '#fef2f2',
                  borderWidth: 1.5,
                  borderColor: myStatus.autoLogoutLock.canCheckInNow ? '#86efac' : '#fca5a5',
                  gap: 8,
                }}>
                  <Text style={{ fontSize: 13, fontWeight: '900', color: myStatus.autoLogoutLock.canCheckInNow ? '#065f46' : '#991b1b' }}>
                    {myStatus.autoLogoutLock.canCheckInNow
                      ? '✅ Half-Day Check-In Unlocked (1:00 PM+ IST)'
                      : `🔒 Attendance Locked (9 PM Auto-Logout on ${myStatus.autoLogoutLock.autoLogoutDate})`}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#475569' }}>
                    {myStatus.autoLogoutLock.lockReason}
                  </Text>
                  {!myStatus.autoLogoutLock.canCheckInNow && (
                    <TouchableOpacity
                      onPress={() => setUnlockModalOpen(true)}
                      style={{ alignSelf: 'flex-start', backgroundColor: '#dc2626', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 9 }}
                    >
                      <Text style={{ color: '#ffffff', fontSize: 12, fontWeight: '800' }}>
                        {(!myStatus.autoLogoutLock.unlockRequest || myStatus.autoLogoutLock.unlockRequest.status === 'rejected')
                          ? '📤 Upload Signed Letter & Email Proof'
                          : '👁️ View Approval Progress'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* Monthly Stats */}
              <View style={styles.kpiRow}>
                <View style={[styles.kpiBox, { backgroundColor: '#ecfdf5' }]}>
                  <Text style={styles.kpiVal}>{myStatus?.summary?.presentDays || 0}</Text>
                  <Text style={styles.kpiLbl}>Present Days</Text>
                </View>
                <View style={[styles.kpiBox, { backgroundColor: '#eff6ff' }]}>
                  <Text style={styles.kpiVal}>{formatDuration(myStatus?.summary?.totalMinutesMonth)}</Text>
                  <Text style={styles.kpiLbl}>Hours ({selectedMonth})</Text>
                </View>
                <TouchableOpacity style={[styles.kpiBox, { backgroundColor: '#f5f3ff' }]} onPress={() => setSection('salary')}>
                  <Text style={styles.kpiVal}>₹{(mySalary?.netSalary || 0).toLocaleString('en-IN')}</Text>
                  <Text style={styles.kpiLbl}>Est. Salary</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.sectionTitle}>Daily Login / Logout History</Text>
              {(myStatus?.records || []).length === 0 ? (
                <Text style={styles.emptyText}>No attendance logs for {selectedMonth}.</Text>
              ) : (
                (myStatus?.records || []).map((r, i) => (
                  <View key={r.id || i} style={styles.rowCard}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={styles.rowTitle}>#{i + 1} • {r.date}</Text>
                      {renderBadge(r.status || 'Present')}
                    </View>
                    <Text style={styles.rowSub}>
                      In: {formatIstTime(r.checkInAt)}  |  Out: {formatIstTime(r.checkOutAt)}  |  {formatDuration(r.totalMinutes)} ({r.workMode || 'Office'})
                    </Text>
                    {renderBreakLunchSummaryBox(r.breaks, r.activeBreak?.startAt ? r.activeBreak : null)}
                    {(r.checkInPhotoUrl || r.checkOutPhotoUrl || r.checkInLat !== null) && (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                        {r.checkInPhotoUrl ? (
                          <TouchableOpacity
                            onPress={() => setProofModal({ title: `Login Proof • ${r.date}`, photoUrl: r.checkInPhotoUrl, time: formatIstTime(r.checkInAt), lat: r.checkInLat, lng: r.checkInLng, address: r.checkInAddress })}
                            style={[styles.smallBtn, { backgroundColor: '#dcfce7', borderColor: '#22c55e' }]}
                          >
                            <Text style={[styles.smallBtnText, { color: '#15803d' }]}>📷 Login Proof</Text>
                          </TouchableOpacity>
                        ) : null}
                        {r.checkOutPhotoUrl ? (
                          <TouchableOpacity
                            onPress={() => setProofModal({ title: `Logout Proof • ${r.date}`, photoUrl: r.checkOutPhotoUrl, time: formatIstTime(r.checkOutAt), lat: r.checkOutLat, lng: r.checkOutLng, address: r.checkOutAddress })}
                            style={[styles.smallBtn, { backgroundColor: '#fee2e2', borderColor: '#ef4444' }]}
                          >
                            <Text style={[styles.smallBtnText, { color: '#b91c1c' }]}>📷 Logout Proof</Text>
                          </TouchableOpacity>
                        ) : null}
                        {r.checkInLat !== null && r.checkInLat !== undefined ? (
                          <TouchableOpacity
                            onPress={() => Linking.openURL(`https://www.google.com/maps?q=${r.checkInLat},${r.checkInLng}`)}
                            style={styles.smallBtn}
                          >
                            <Text style={styles.smallBtnText}>📍 Map</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    )}
                  </View>
                ))
              )}
            </View>
          )}

          {/* ================= HR PERSONAL SALARY ================= */}
          {!isAdminOrBm && section === 'salary' && (
            <View>
              {!mySalary ? (
                <Text style={styles.emptyText}>No salary breakdown found.</Text>
              ) : (
                <>
                  <View style={[styles.heroCard, { backgroundColor: '#065f46' }]}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={styles.heroDate}>Net Salary • {selectedMonth}</Text>
                      {renderBadge(mySalary.status)}
                    </View>
                    <Text style={{ fontSize: 30, fontWeight: '900', color: '#ffffff', marginVertical: 6 }}>
                      ₹{mySalary.netSalary.toLocaleString('en-IN')}
                    </Text>
                    <Text style={{ color: '#d1fae5', fontSize: 12 }}>
                      Present: {mySalary.effectiveDays} / {mySalary.workingDays} days • Rate ₹{mySalary.perDayRate}/day
                    </Text>
                  </View>

                  <View style={styles.breakdownCard}>
                    <Text style={styles.sectionTitle}>Salary Formula Breakdown</Text>
                    <View style={styles.lineItem}>
                      <Text style={styles.lineLabel}>Monthly Base Salary</Text>
                      <Text style={styles.lineVal}>₹{mySalary.baseSalary.toLocaleString('en-IN')}</Text>
                    </View>
                    <View style={styles.lineItem}>
                      <Text style={styles.lineLabel}>Prorated Base ({mySalary.effectiveDays}/{mySalary.workingDays} days)</Text>
                      <Text style={[styles.lineVal, { color: '#1d4ed8' }]}>₹{mySalary.proratedBaseSalary.toLocaleString('en-IN')}</Text>
                    </View>
                    <View style={styles.lineItem}>
                      <Text style={styles.lineLabel}>
                        Earned Incentives ({mySalary.closedAppsCount} Closed){mySalary.hrPayType === 'salary' ? ' • Salary Mode' : ''}
                      </Text>
                      <Text style={[styles.lineVal, { color: '#059669' }]}>+ ₹{mySalary.earnedIncentives.toLocaleString('en-IN')}</Text>
                    </View>
                    <View style={styles.lineItem}>
                      <Text style={styles.lineLabel}>Bonus</Text>
                      <Text style={[styles.lineVal, { color: '#059669' }]}>+ ₹{mySalary.bonus.toLocaleString('en-IN')}</Text>
                    </View>
                    <View style={styles.lineItem}>
                      <Text style={styles.lineLabel}>Deductions {mySalary.deductionReason ? `(${mySalary.deductionReason})` : ''}</Text>
                      <Text style={[styles.lineVal, { color: '#dc2626' }]}>- ₹{mySalary.deductions.toLocaleString('en-IN')}</Text>
                    </View>
                    <View style={[styles.lineItem, { borderTopWidth: 1, borderTopColor: '#e2e8f0', paddingTop: 10, marginTop: 6 }]}>
                      <Text style={{ fontWeight: '900', fontSize: 15, color: '#0f172a' }}>Net Payable</Text>
                      <Text style={{ fontWeight: '900', fontSize: 18, color: '#047857' }}>₹{mySalary.netSalary.toLocaleString('en-IN')}</Text>
                    </View>
                  </View>
                </>
              )}
            </View>
          )}

          {/* ================= ADMIN / BM ATTENDANCE ================= */}
          {isAdminOrBm && section === 'attendance' && (
            <View>
              <UnlockApprovalsPanel
                requests={unlockRequests}
                userRole={userRole}
                currentUser={currentUser}
                onRefresh={loadData}
                onOpenProof={setProofModal}
              />

              <View style={styles.kpiRow}>
                <View style={[styles.kpiBox, { backgroundColor: '#ffffff' }]}>
                  <Text style={styles.kpiVal}>{attListData.stats?.totalHrs || 0}</Text>
                  <Text style={styles.kpiLbl}>Total Employees</Text>
                </View>
                <View style={[styles.kpiBox, { backgroundColor: '#ecfdf5' }]}>
                  <Text style={styles.kpiVal}>{attListData.stats?.checkedInToday || 0}</Text>
                  <Text style={styles.kpiLbl}>{selectedDate ? `In (${selectedDate.slice(5)})` : 'Logged In'}</Text>
                </View>
                <View style={[styles.kpiBox, { backgroundColor: '#eff6ff' }]}>
                  <Text style={styles.kpiVal}>{attListData.stats?.checkedOutToday || 0}</Text>
                  <Text style={styles.kpiLbl}>{selectedDate ? `Out (${selectedDate.slice(5)})` : 'Logged Out'}</Text>
                </View>
              </View>

              {/* Day-wise Calendar Pills */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {[
                    { id: '', lbl: '📅 All Days' },
                    { id: getTodayDateIst(), lbl: '🟢 Today' },
                    { id: getYesterdayDateIst(), lbl: '⏮️ Yesterday' },
                  ].map((dp) => (
                    <TouchableOpacity
                      key={dp.lbl}
                      onPress={() => setSelectedDate(dp.id)}
                      style={[styles.monthPill, selectedDate === dp.id && styles.monthPillActive]}
                    >
                      <Text style={[styles.monthText, selectedDate === dp.id && styles.monthTextActive]}>{dp.lbl}</Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    onPress={() => setDatePickerOpen(true)}
                    style={[
                      styles.monthPill,
                      selectedDate && selectedDate !== getTodayDateIst() && selectedDate !== getYesterdayDateIst() && styles.monthPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.monthText,
                        selectedDate && selectedDate !== getTodayDateIst() && selectedDate !== getYesterdayDateIst() && styles.monthTextActive,
                      ]}
                    >
                      🗓️ {selectedDate || 'Pick Date'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>

              {/* Name-wise Picker + View Mode Toggle */}
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                <TouchableOpacity
                  onPress={() => setNamePickerOpen(true)}
                  style={[
                    styles.monthPill,
                    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
                    selectedHrFilter !== 'all' && styles.monthPillActive,
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[styles.monthText, selectedHrFilter !== 'all' && styles.monthTextActive]}
                  >
                    👤 {selectedHrFilter === 'all'
                      ? `All Names (${nameFilterOptions.length})`
                      : (nameFilterOptions.find((x) => x.hrId === selectedHrFilter)?.name || 'Selected Name')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setAttViewMode((m) => (m === 'today' ? 'logs' : 'today'))}
                  style={[styles.monthPill, { backgroundColor: '#eff6ff', borderColor: '#2563eb' }]}
                >
                  <Text style={[styles.monthText, { color: '#1d4ed8' }]}>
                    {attViewMode === 'today' ? `📋 Date Logs (${filteredAttLogs.length})` : '👥 Summary'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Status Filter Pills */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {['all', 'Checked In', 'Checked Out', 'Not Logged In', 'Present', 'Half Day', 'Absent'].map((st) => (
                    <TouchableOpacity
                      key={st}
                      onPress={() => setStatusFilter(st)}
                      style={[styles.monthPill, statusFilter === st && styles.monthPillActive]}
                    >
                      <Text style={[styles.monthText, statusFilter === st && styles.monthTextActive]}>
                        {st === 'all' ? '📌 All Status' : st}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {[
                    { id: 'all', lbl: '👥 All Employees' },
                    { id: 'hr', lbl: '🏢 HR Team' },
                    { id: 'tl', lbl: '⭐ Team Leaders' },
                    { id: 'managers', lbl: '👑 Managers' },
                    { id: 'ops', lbl: '🛡️ Ops & Security' },
                    { id: 'it', lbl: '💻 IT Team' },
                  ].map((rg) => (
                    <TouchableOpacity
                      key={rg.id}
                      onPress={() => setRoleGroupFilter(rg.id)}
                      style={[styles.monthPill, roleGroupFilter === rg.id && styles.monthPillActive]}
                    >
                      <Text style={[styles.monthText, roleGroupFilter === rg.id && styles.monthTextActive]}>{rg.lbl}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>

              {userRole === 'admin' && (
                <TouchableOpacity
                  onPress={() => setAccessModalOpen(true)}
                  style={{
                    backgroundColor: '#0f172a',
                    paddingVertical: 10,
                    paddingHorizontal: 14,
                    borderRadius: 10,
                    alignItems: 'center',
                    marginBottom: 10,
                  }}
                >
                  <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 13 }}>
                    ⚙️ Manage Employee Attendance Access ({attListData.hrSummaries?.length || 0})
                  </Text>
                </TouchableOpacity>
              )}

              <TextInput
                style={styles.searchInput}
                placeholder="Search employee name, code, role, branch..."
                value={searchQuery}
                onChangeText={setSearchQuery}
              />

              {attViewMode === 'today' ? (
                <>
                  {filteredSummaries.length === 0 ? (
                    <View style={styles.rowCard}>
                      <Text style={[styles.emptyText, { padding: 12 }]}>
                        No employees match the selected filters / Attendance Access.
                      </Text>
                      {userRole === 'admin' && (
                        <TouchableOpacity
                          onPress={() => setAccessModalOpen(true)}
                          style={{ backgroundColor: '#2563eb', paddingVertical: 10, borderRadius: 10, alignItems: 'center' }}
                        >
                          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>⚙️ Grant Attendance Access</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ) : null}

                  {filteredSummaries.map((h, i) => (
                <View key={h.hrId} style={styles.rowCard}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>#{i + 1} • {h.name}</Text>
                      <Text style={styles.rowSub}>
                        {h.referralCode || (h.role === 'branch_manager' ? '👔 Branch Manager' : h.role === 'hr_manager' ? '👑 HR Manager' : h.role === 'team_leader' ? '⭐ Team Leader' : h.role === 'branch_operation_manager' ? '⚙️ Branch Op. Manager' : h.role === 'branch_admin' ? '🏢 Branch Admin' : h.role === 'security' ? '🛡️ Security' : h.role === 'it_team' ? '💻 IT Team' : h.role === 'wfh_hr' ? '🏠 WFH HR' : 'HR')} • {h.branch || 'N/A'}
                      </Text>
                    </View>
                    {renderBadge(h.todayStatus)}
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                    <Text style={styles.rowSub}>
                      In: {formatIstTime(h.todayCheckInAt)} | Out: {formatIstTime(h.todayCheckOutAt)} | P: {h.effectiveDays}d • A: {h.absentDays || 0}d
                    </Text>
                    <TouchableOpacity
                      onPress={() => setManualModal({
                        hrId: h.hrId,
                        hrName: h.name,
                        date: selectedDate || attListData.todayDate || '',
                        status: 'Present',
                        note: '',
                      })}
                      style={styles.smallBtn}
                    >
                      <Text style={styles.smallBtnText}>✏️ Mark</Text>
                    </TouchableOpacity>
                  </View>
                  {renderBreakLunchSummaryBox(h.todayBreaks, h.todayActiveBreak)}
                  {(h.todayCheckInPhotoUrl || h.todayCheckOutPhotoUrl || h.todayCheckInAddress || h.todayCheckInLat !== null) && (
                    <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9' }}>
                      {h.todayCheckInAddress ? (
                        <Text style={{ fontSize: 11, color: '#475569', marginBottom: 6 }} numberOfLines={2}>
                          📍 {h.todayCheckInAddress}
                        </Text>
                      ) : null}
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                        {h.todayCheckInPhotoUrl ? (
                          <TouchableOpacity
                            onPress={() => setProofModal({ title: `${h.name} • Login Proof`, photoUrl: h.todayCheckInPhotoUrl, time: formatIstTime(h.todayCheckInAt), lat: h.todayCheckInLat, lng: h.todayCheckInLng, address: h.todayCheckInAddress })}
                            style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#dcfce7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: '#22c55e' }}
                          >
                            <Image source={{ uri: h.todayCheckInPhotoUrl.startsWith('http') || h.todayCheckInPhotoUrl.startsWith('data:') ? h.todayCheckInPhotoUrl : `${ACTIVE_API_URL}${h.todayCheckInPhotoUrl}` }} style={{ width: 22, height: 22, borderRadius: 4 }} />
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#15803d' }}>Login Photo</Text>
                          </TouchableOpacity>
                        ) : null}
                        {h.todayCheckOutPhotoUrl ? (
                          <TouchableOpacity
                            onPress={() => setProofModal({ title: `${h.name} • Logout Proof`, photoUrl: h.todayCheckOutPhotoUrl, time: formatIstTime(h.todayCheckOutAt), lat: h.todayCheckOutLat, lng: h.todayCheckOutLng, address: h.todayCheckOutAddress })}
                            style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#fee2e2', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: '#ef4444' }}
                          >
                            <Image source={{ uri: h.todayCheckOutPhotoUrl.startsWith('http') || h.todayCheckOutPhotoUrl.startsWith('data:') ? h.todayCheckOutPhotoUrl : `${ACTIVE_API_URL}${h.todayCheckOutPhotoUrl}` }} style={{ width: 22, height: 22, borderRadius: 4 }} />
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#b91c1c' }}>Logout Photo</Text>
                          </TouchableOpacity>
                        ) : null}
                        {h.todayCheckInLat !== null && h.todayCheckInLat !== undefined ? (
                          <TouchableOpacity
                            onPress={() => Linking.openURL(`https://www.google.com/maps?q=${h.todayCheckInLat},${h.todayCheckInLng}`)}
                            style={styles.smallBtn}
                          >
                            <Text style={styles.smallBtnText}>🗺️ Map</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>
                  )}
                </View>
                  ))}
                </>
              ) : (
                <>
                  {filteredAttLogs.length === 0 ? (
                    <Text style={styles.emptyText}>No date logs found for selected filters.</Text>
                  ) : (
                    filteredAttLogs.map((r, i) => (
                      <View key={r.id || i} style={styles.rowCard}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.rowTitle}>#{i + 1} • {r.hrName}</Text>
                            <Text style={styles.rowSub}>📅 {r.date} • {r.referralCode || r.hrRole} • {r.branch || 'N/A'}</Text>
                          </View>
                          {renderBadge(r.status || 'Present')}
                        </View>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                          <Text style={styles.rowSub}>
                            In: {formatIstTime(r.checkInAt)} | Out: {formatIstTime(r.checkOutAt)}
                          </Text>
                          <TouchableOpacity
                            onPress={() => setManualModal({
                              hrId: r.hrId,
                              hrName: r.hrName,
                              date: r.date,
                              status: r.status || 'Present',
                              note: r.note || '',
                            })}
                            style={styles.smallBtn}
                          >
                            <Text style={styles.smallBtnText}>✏️ Edit</Text>
                          </TouchableOpacity>
                        </View>
                        {renderBreakLunchSummaryBox(r.breaks, r.activeBreak?.startAt ? r.activeBreak : null)}
                      </View>
                    ))
                  )}
                </>
              )}
            </View>
          )}

          {/* ================= ADMIN / BM SALARY ================= */}
          {isAdminOrBm && section === 'salary' && (
            <View>
              <View style={styles.kpiRow}>
                <View style={[styles.kpiBox, { backgroundColor: '#eff6ff' }]}>
                  <Text style={styles.kpiVal}>₹{(salaryData.summary?.totalProratedBase || 0).toLocaleString('en-IN')}</Text>
                  <Text style={styles.kpiLbl}>Prorated Base</Text>
                </View>
                <View style={[styles.kpiBox, { backgroundColor: '#ecfdf5' }]}>
                  <Text style={styles.kpiVal}>₹{(salaryData.summary?.totalIncentives || 0).toLocaleString('en-IN')}</Text>
                  <Text style={styles.kpiLbl}>Incentives</Text>
                </View>
                <View style={[styles.kpiBox, { backgroundColor: '#f5f3ff' }]}>
                  <Text style={styles.kpiVal}>₹{(salaryData.summary?.totalNetSalary || 0).toLocaleString('en-IN')}</Text>
                  <Text style={styles.kpiLbl}>Total Net</Text>
                </View>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {[
                    { id: 'all', lbl: '👥 All Employees' },
                    { id: 'hr', lbl: '🏢 HR Team' },
                    { id: 'tl', lbl: '⭐ Team Leaders' },
                    { id: 'managers', lbl: '👑 Managers' },
                    { id: 'ops', lbl: '🛡️ Ops & Security' },
                    { id: 'it', lbl: '💻 IT Team' },
                  ].map((rg) => (
                    <TouchableOpacity
                      key={rg.id}
                      onPress={() => setRoleGroupFilter(rg.id)}
                      style={[styles.monthPill, roleGroupFilter === rg.id && styles.monthPillActive]}
                    >
                      <Text style={[styles.monthText, roleGroupFilter === rg.id && styles.monthTextActive]}>{rg.lbl}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>

              <TextInput
                style={styles.searchInput}
                placeholder="Search employee name, code, role, branch..."
                value={searchQuery}
                onChangeText={setSearchQuery}
              />

              {filteredSalaries.map((r, i) => (
                <View key={r.hrId} style={styles.rowCard}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>#{i + 1} • {r.hrName}</Text>
                      <Text style={styles.rowSub}>
                        {r.referralCode || (r.hrRole === 'branch_manager' ? '👔 Branch Manager' : r.hrRole === 'hr_manager' ? '👑 HR Manager' : r.hrRole === 'team_leader' ? '⭐ Team Leader' : r.hrRole === 'branch_operation_manager' ? '⚙️ Branch Op. Manager' : r.hrRole === 'branch_admin' ? '🏢 Branch Admin' : r.hrRole === 'security' ? '🛡️ Security' : r.hrRole === 'it_team' ? '💻 IT Team' : 'HR')} • {r.branch || 'N/A'} {r.hrPayType === 'salary' ? '• 💰 Salary' : '• 🎓 Training'}
                      </Text>
                    </View>
                    {renderBadge(r.status)}
                  </View>
                  <Text style={[styles.rowSub, { marginTop: 6 }]}>
                    Base: ₹{r.baseSalary} • Present: {r.effectiveDays}/{r.workingDays}d (₹{r.proratedBaseSalary}) • Inc: ₹{r.earnedIncentives}
                  </Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                    <Text style={{ fontWeight: '900', fontSize: 16, color: '#047857' }}>Net: ₹{r.netSalary.toLocaleString('en-IN')}</Text>
                    <TouchableOpacity
                      onPress={() => setSalaryModal({
                        ...r,
                        baseSalary: String(r.baseSalary || 0),
                        workingDays: String(r.workingDays || 26),
                        earnedIncentives: String(r.earnedIncentives || 0),
                        bonus: String(r.bonus || 0),
                        deductions: String(r.deductions || 0),
                      })}
                      style={styles.smallBtn}
                    >
                      <Text style={styles.smallBtnText}>⚙️ Configure / Pay</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </>
      )}

      {/* Manual Attendance Modal */}
      <Modal visible={Boolean(manualModal)} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Mark Attendance • {manualModal?.hrName}</Text>
            <Text style={styles.fieldLbl}>Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              value={manualModal?.date || ''}
              onChangeText={(v) => setManualModal((p) => ({ ...p, date: v }))}
            />
            <Text style={styles.fieldLbl}>Status</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {['Present', 'Half Day', 'Absent', 'Leave'].map((st) => (
                <TouchableOpacity
                  key={st}
                  onPress={() => setManualModal((p) => ({ ...p, status: st }))}
                  style={[styles.monthPill, manualModal?.status === st && styles.monthPillActive]}
                >
                  <Text style={[styles.monthText, manualModal?.status === st && styles.monthTextActive]}>{st}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.input}
              placeholder="Note..."
              value={manualModal?.note || ''}
              onChangeText={(v) => setManualModal((p) => ({ ...p, note: v }))}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity onPress={() => setManualModal(null)} style={[styles.modalBtn, { backgroundColor: '#e2e8f0' }]}>
                <Text style={{ fontWeight: '700', color: '#334155' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSaveManualAtt} style={[styles.modalBtn, { backgroundColor: '#2563eb' }]}>
                <Text style={{ fontWeight: '800', color: '#fff' }}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Salary Edit / Pay Modal */}
      <Modal visible={Boolean(salaryModal)} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalBox}>
            <Text style={styles.modalTitle}>Salary • {salaryModal?.hrName} ({salaryModal?.month})</Text>
            <Text style={styles.fieldLbl}>Monthly Base Salary (₹)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={salaryModal?.baseSalary || '0'}
              onChangeText={(v) => setSalaryModal((p) => ({ ...p, baseSalary: v }))}
            />
            <Text style={styles.fieldLbl}>Calendar Days ({salaryModal?.month} • Auto)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={salaryModal?.workingDays || String(getCalendarDaysInMonth(salaryModal?.month))}
              onChangeText={(v) => setSalaryModal((p) => ({ ...p, workingDays: v }))}
            />
            <Text style={styles.fieldLbl}>Incentives (₹)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={salaryModal?.earnedIncentives || '0'}
              onChangeText={(v) => setSalaryModal((p) => ({ ...p, earnedIncentives: v }))}
            />
            <Text style={styles.fieldLbl}>Bonus (₹)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={salaryModal?.bonus || '0'}
              onChangeText={(v) => setSalaryModal((p) => ({ ...p, bonus: v }))}
            />
            <Text style={styles.fieldLbl}>Deductions (₹)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={salaryModal?.deductions || '0'}
              onChangeText={(v) => setSalaryModal((p) => ({ ...p, deductions: v }))}
            />
            <Text style={styles.fieldLbl}>Deduction Reason</Text>
            <TextInput
              style={styles.input}
              placeholder="Optional..."
              value={salaryModal?.deductionReason || ''}
              onChangeText={(v) => setSalaryModal((p) => ({ ...p, deductionReason: v }))}
            />
            <Text style={styles.fieldLbl}>Payout Status</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              {['Pending', 'Approved', 'Paid'].map((st) => (
                <TouchableOpacity
                  key={st}
                  onPress={() => setSalaryModal((p) => ({ ...p, status: st }))}
                  style={[styles.monthPill, salaryModal?.status === st && styles.monthPillActive]}
                >
                  <Text style={[styles.monthText, salaryModal?.status === st && styles.monthTextActive]}>{st}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={{ fontWeight: '900', fontSize: 16, color: '#047857', marginBottom: 12 }}>
              Net Salary: ₹{modalPreviewNet.toLocaleString('en-IN')}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity onPress={() => setSalaryModal(null)} style={[styles.modalBtn, { backgroundColor: '#e2e8f0' }]}>
                <Text style={{ fontWeight: '700', color: '#334155' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSaveSalary} style={[styles.modalBtn, { backgroundColor: '#059669' }]}>
                <Text style={{ fontWeight: '800', color: '#fff' }}>Save Salary</Text>
              </TouchableOpacity>
            </View>
            <AutoLogoutUnlockModal
              visible={unlockModalOpen}
              onClose={() => setUnlockModalOpen(false)}
              currentUser={currentUser}
              autoLogoutLock={myStatus?.autoLogoutLock}
              onSubmitted={loadData}
            />
          </ScrollView>
        </View>
      </Modal>

      {/* Confirm GPS Selfie Punch Modal */}
      <Modal visible={Boolean(previewPunch)} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>
              {previewPunch?.mode === 'out' ? '🔴 Confirm Logout Proof' : '🟢 Confirm Login Proof'}
            </Text>
            {previewPunch?.photoBase64 ? (
              <Image
                source={{ uri: previewPunch.photoBase64 }}
                style={{ width: '100%', height: 340, borderRadius: 12, marginBottom: 10, resizeMode: 'contain', backgroundColor: '#0f172a' }}
              />
            ) : null}
            {previewPunch?.address ? (
              <Text style={{ fontSize: 12, color: '#334155', marginBottom: 10 }}>📍 {previewPunch.address}</Text>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                onPress={() => { const m = previewPunch?.mode; setPreviewPunch(null); if (m) runPunchWithGpsCamera(m); }}
                style={[styles.modalBtn, { backgroundColor: '#e2e8f0' }]}
              >
                <Text style={{ fontWeight: '700', color: '#334155' }}>🔄 Retake</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={actionLoading}
                onPress={handleConfirmPunch}
                style={[styles.modalBtn, { backgroundColor: previewPunch?.mode === 'out' ? '#ef4444' : '#16a34a' }]}
              >
                <Text style={{ fontWeight: '800', color: '#fff' }}>
                  {actionLoading ? 'Submitting...' : '✅ Confirm & Submit'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Admin / HR Attendance Proof Viewer Modal */}
      <Modal visible={Boolean(proofModal)} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>{proofModal?.title}</Text>
            {proofModal?.time ? (
              <Text style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>Time: {proofModal.time}</Text>
            ) : null}
            {proofModal?.photoUrl ? (
              <Image
                source={{ uri: proofModal.photoUrl.startsWith('http') || proofModal.photoUrl.startsWith('data:') ? proofModal.photoUrl : `${ACTIVE_API_URL}${proofModal.photoUrl}` }}
                style={{ width: '100%', height: 340, borderRadius: 12, marginBottom: 10, resizeMode: 'contain', backgroundColor: '#0f172a' }}
              />
            ) : null}
            {proofModal?.address ? (
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#0f172a', marginBottom: 8 }}>📍 {proofModal.address}</Text>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {proofModal?.lat !== null && proofModal?.lat !== undefined ? (
                <TouchableOpacity
                  onPress={() => Linking.openURL(`https://www.google.com/maps?q=${proofModal.lat},${proofModal.lng}`)}
                  style={[styles.modalBtn, { backgroundColor: '#2563eb' }]}
                >
                  <Text style={{ fontWeight: '800', color: '#fff' }}>🗺️ Open Google Maps</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={() => setProofModal(null)} style={[styles.modalBtn, { backgroundColor: '#e2e8f0' }]}>
                <Text style={{ fontWeight: '700', color: '#334155' }}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      <AutoLogoutUnlockModal
        visible={unlockModalOpen}
        onClose={() => setUnlockModalOpen(false)}
        currentUser={currentUser}
        autoLogoutLock={myStatus?.autoLogoutLock}
        onSubmitted={loadData}
      />

      <ManageAttendanceAccessModal
        visible={accessModalOpen}
        onClose={() => setAccessModalOpen(false)}
        onSaved={loadData}
      />

      {/* Calendar Day-wise Picker Modal */}
      <Modal visible={datePickerOpen} transparent animationType="slide" onRequestClose={() => setDatePickerOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { maxHeight: '78%' }]}>
            <Text style={styles.modalTitle}>📅 Select Day ({selectedMonth})</Text>
            <ScrollView style={{ maxHeight: 340 }}>
              <TouchableOpacity
                onPress={() => { setSelectedDate(''); setDatePickerOpen(false); }}
                style={[styles.monthPill, { marginBottom: 8, paddingVertical: 10 }, !selectedDate && styles.monthPillActive]}
              >
                <Text style={[styles.monthText, !selectedDate && styles.monthTextActive]}>All Days in {selectedMonth}</Text>
              </TouchableOpacity>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {getMonthDatesList(selectedMonth).map((d) => {
                  const active = selectedDate === d.dateStr;
                  return (
                    <TouchableOpacity
                      key={d.dateStr}
                      onPress={() => { setSelectedDate(d.dateStr); setDatePickerOpen(false); }}
                      style={[styles.monthPill, { width: '31%', alignItems: 'center', paddingVertical: 9 }, active && styles.monthPillActive]}
                    >
                      <Text style={[styles.monthText, active && styles.monthTextActive]}>{d.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
            <TouchableOpacity onPress={() => setDatePickerOpen(false)} style={[styles.modalBtn, { backgroundColor: '#e2e8f0', marginTop: 12, flex: 0 }]}>
              <Text style={{ fontWeight: '700', color: '#334155' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Employee Name-wise Filter Modal */}
      <Modal visible={namePickerOpen} transparent animationType="slide" onRequestClose={() => setNamePickerOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { maxHeight: '78%' }]}>
            <Text style={styles.modalTitle}>👤 Filter by Employee Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Search name or code..."
              value={namePickerSearch}
              onChangeText={setNamePickerSearch}
            />
            <ScrollView style={{ maxHeight: 320 }}>
              <TouchableOpacity
                onPress={() => { setSelectedHrFilter('all'); setNamePickerOpen(false); }}
                style={[styles.monthPill, { marginBottom: 8, paddingVertical: 10 }, selectedHrFilter === 'all' && styles.monthPillActive]}
              >
                <Text style={[styles.monthText, selectedHrFilter === 'all' && styles.monthTextActive]}>
                  All Employees ({nameFilterOptions.length})
                </Text>
              </TouchableOpacity>
              {nameFilterOptions
                .filter((x) => {
                  const q = namePickerSearch.trim().toLowerCase();
                  if (!q) return true;
                  return String(x.name || '').toLowerCase().includes(q) || String(x.referralCode || '').toLowerCase().includes(q);
                })
                .map((h) => {
                  const active = selectedHrFilter === h.hrId;
                  return (
                    <TouchableOpacity
                      key={h.hrId}
                      onPress={() => { setSelectedHrFilter(h.hrId); setNamePickerOpen(false); }}
                      style={[styles.monthPill, { marginBottom: 6, paddingVertical: 10 }, active && styles.monthPillActive]}
                    >
                      <Text style={[styles.monthText, active && styles.monthTextActive]}>
                        {h.name} {h.referralCode ? `(${h.referralCode})` : ''} • {h.branch || 'N/A'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>
            <TouchableOpacity onPress={() => setNamePickerOpen(false)} style={[styles.modalBtn, { backgroundColor: '#e2e8f0', marginTop: 12, flex: 0 }]}>
              <Text style={{ fontWeight: '700', color: '#334155' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 14, paddingBottom: 32 },
  switchRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  switchBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
  },
  switchBtnActiveBlue: { backgroundColor: '#eff6ff', borderColor: '#2563eb' },
  switchBtnActiveGreen: { backgroundColor: '#ecfdf5', borderColor: '#059669' },
  switchText: { fontWeight: '700', fontSize: 12, color: '#475569' },
  switchTextActiveBlue: { color: '#1d4ed8' },
  switchTextActiveGreen: { color: '#047857' },
  monthPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  monthPillActive: { backgroundColor: '#1e293b', borderColor: '#1e293b' },
  monthText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  monthTextActive: { color: '#fff' },
  heroCard: { borderRadius: 16, padding: 16, marginBottom: 14 },
  heroDate: { color: '#bfdbfe', fontSize: 12, fontWeight: '700' },
  heroStatus: { color: '#ffffff', fontSize: 16, fontWeight: '800', marginTop: 4 },
  heroTimeRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, marginBottom: 12 },
  heroTimeText: { color: '#e2e8f0', fontSize: 12, fontWeight: '700' },
  modeRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  modePill: { flex: 1, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center' },
  modePillActive: { backgroundColor: '#ffffff' },
  modePillText: { color: '#ffffff', fontWeight: '700', fontSize: 12 },
  noteInput: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#fff',
    fontSize: 13,
    marginBottom: 10,
  },
  punchBtn: { paddingVertical: 13, borderRadius: 10, alignItems: 'center' },
  punchBtnText: { fontWeight: '900', fontSize: 15 },
  kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  kpiBox: { flex: 1, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  kpiVal: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  kpiLbl: { fontSize: 11, color: '#64748b', fontWeight: '700', marginTop: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginBottom: 10 },
  rowCard: { backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  rowTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  rowSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeText: { fontSize: 11, fontWeight: '800' },
  breakdownCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e2e8f0' },
  lineItem: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  lineLabel: { fontSize: 13, color: '#475569', fontWeight: '600', flex: 1 },
  lineVal: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  searchInput: { backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', paddingHorizontal: 12, paddingVertical: 9, marginBottom: 12 },
  smallBtn: { backgroundColor: '#eff6ff', borderColor: '#2563eb', borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  smallBtnText: { fontSize: 12, fontWeight: '800', color: '#1d4ed8' },
  emptyText: { textAlign: 'center', color: '#94a3b8', padding: 24 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 16 },
  modalBox: { backgroundColor: '#fff', borderRadius: 16, padding: 18 },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 12 },
  fieldLbl: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, marginBottom: 10, fontSize: 14 },
  modalBtn: { flex: 1, paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
});
