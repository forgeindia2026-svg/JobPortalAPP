import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Image,
  ActivityIndicator,
  Alert,
  NativeModules,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import apiClient from '../../services/api';
import AutoLogoutUnlockModal from './AutoLogoutUnlockModal';

const { GpsCamera } = NativeModules;

const getCurrentMonthIst = () => {
  const ist = new Date(Date.now() + 330 * 60 * 1000);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}`;
};

const formatIstStampString = () => {
  const now = new Date();
  const weekday = now.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long' });
  const datePart = now.toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric' });
  const timePart = now.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase();
  return `${weekday}, ${datePart} ${timePart} GMT +05:30`;
};

const formatIstShortTime = (iso) => {
  if (!iso) return '--:--';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '--:--';
  return d
    .toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    .toUpperCase();
};

const formatElapsedHms = (startIso, endMs) => {
  if (!startIso) return '--:--';
  const startMs = new Date(startIso).getTime();
  if (isNaN(startMs) || endMs < startMs) return '--:--';
  const totalSec = Math.floor((endMs - startMs) / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export default function QuickAttendanceBar({ currentUser, onOpenFullAttendance }) {
  const [statusData, setStatusData] = useState(null);
  const [workMode, setWorkMode] = useState(
    currentUser?.role === 'wfh_hr' ? 'Work From Home' : 'Office'
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [actionLoading, setActionLoading] = useState(false);
  const [previewPunch, setPreviewPunch] = useState(null);
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);

  const myId = currentUser?.id || currentUser?._id || currentUser?.referralCode;

  const loadStatus = useCallback(async () => {
    if (!myId) return;
    try {
      const month = getCurrentMonthIst();
      const res = await apiClient.get(
        `/api/hr-ops/attendance/status?hrId=${encodeURIComponent(myId)}&month=${month}`
      );
      if (res?.data) {
        setStatusData(res.data);
        if (res.data?.todayRecord?.workMode) {
          setWorkMode(res.data.todayRecord.workMode);
        }
      }
    } catch (err) {
      console.log('Quick attendance mobile error:', err.message);
    }
  }, [myId]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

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
        photoBase64: previewPunch.photoBase64,
        lat: previewPunch.lat,
        lng: previewPunch.lng,
        address: previewPunch.address,
      });
      const wasOut = previewPunch.mode === 'out';
      setPreviewPunch(null);
      Alert.alert(
        wasOut ? 'Checked Out 🔴' : 'Checked In ✅',
        wasOut ? 'Check-out selfie & GPS proof saved.' : 'Check-in selfie & GPS proof saved.'
      );
      await loadStatus();
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleBreakToggle = async (type) => {
    if (!statusData?.checkedIn) {
      Alert.alert('Check-In Required', 'Please Check In first before taking Break or Lunch.');
      return;
    }
    setActionLoading(true);
    try {
      const res = await apiClient.post('/api/hr-ops/attendance/break-toggle', {
        hrId: myId,
        type,
      });
      Alert.alert(
        res?.data?.activeBreak ? `${type} Started` : `${type} Ended`,
        res?.data?.activeBreak ? `Your ${type.toLowerCase()} timer is running.` : `Back to work!`
      );
      await loadStatus();
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const checkedIn = Boolean(statusData?.checkedIn);
  const checkedOut = Boolean(statusData?.checkedOut);
  const attendanceAccessDisabled = statusData && statusData.canAccessAttendance === false && !checkedIn && !checkedOut;
  const autoLogoutLock = statusData?.autoLogoutLock || null;
  const checkInLockedForAutoLogout = !checkedIn && !checkedOut && !attendanceAccessDisabled && Boolean(autoLogoutLock?.isLocked && !autoLogoutLock?.canCheckInNow);
  const isHalfDayUnlocked = !checkedIn && !checkedOut && Boolean(autoLogoutLock?.isLocked && autoLogoutLock?.canCheckInNow);
  const todayRec = statusData?.todayRecord;
  const activeBreak = statusData?.activeBreak;
  const isBreakActive = String(activeBreak?.type || '').toLowerCase() === 'break';
  const isLunchActive = String(activeBreak?.type || '').toLowerCase() === 'lunch';

  const sessions = Array.isArray(todayRec?.sessions) ? todayRec.sessions : [];
  const activeSession = sessions.find((s) => s.checkInAt && !s.checkOutAt) || null;
  const activeStartIso = activeSession?.checkInAt || todayRec?.checkInAt || '';

  const inBadgeText = checkedIn
    ? `IN: ${formatIstShortTime(todayRec?.checkInAt)}`
    : checkedOut
      ? `OUT: ${formatIstShortTime(todayRec?.checkOutAt)}`
      : 'NOT LOGGED IN';

  const timerDisplay = activeBreak?.startAt
    ? `${isLunchActive ? '🍽️' : '☕'} ${formatElapsedHms(activeBreak.startAt, nowMs)}`
    : checkedIn
      ? formatElapsedHms(activeStartIso, nowMs)
      : '--:--';

  const breakMins = Number(statusData?.breakMinutes) || 0;
  const lunchMins = Number(statusData?.lunchMinutes) || 0;

  const isWfh = String(workMode).toLowerCase().includes('home');

  return (
    <View style={styles.card}>
      {/* Top Status Pills */}
      <View style={styles.pillsRow}>
        <View style={styles.pillNeutral}>
          <Text style={styles.pillNeutralText}>🕒 {inBadgeText}</Text>
        </View>

        <TouchableOpacity
          disabled={checkedIn || checkedOut}
          onPress={() => setWorkMode((m) => (m === 'Office' ? 'Work From Home' : 'Office'))}
          style={[styles.pillMode, isWfh ? styles.pillWfh : styles.pillOffice]}
          activeOpacity={0.75}
        >
          <Text style={[styles.pillModeText, isWfh ? { color: '#1d4ed8' } : { color: '#047857' }]}>
            {isWfh ? '🏠 WFH' : '🏢 OFFICE'}{!checkedIn && !checkedOut ? ' ⇄' : ''}
          </Text>
        </TouchableOpacity>

        <View style={[styles.pillTimer, activeBreak && styles.pillTimerBreak]}>
          <Text style={[styles.pillTimerText, activeBreak && { color: '#b45309' }]}>
            ⏱️ {timerDisplay}
          </Text>
        </View>

        {(breakMins > 0 || lunchMins > 0) && (
          <View style={styles.pillBreakSum}>
            <Text style={styles.pillBreakSumText}>☕ {breakMins}m • 🍽️ {lunchMins}m</Text>
          </View>
        )}
      </View>

      {/* Main Split IN / CHECK OUT Row */}
      <View style={styles.splitBar}>
        <TouchableOpacity
          disabled={checkedIn || checkedOut || actionLoading || attendanceAccessDisabled}
          onPress={() => {
            if (attendanceAccessDisabled) return;
            if (checkInLockedForAutoLogout) {
              setUnlockModalOpen(true);
              return;
            }
            runPunchWithGpsCamera('in');
          }}
          style={[
            styles.inBtn,
            (checkedIn || checkedOut)
              ? styles.inBtnDisabled
              : (checkInLockedForAutoLogout || attendanceAccessDisabled)
                ? { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fca5a5' }
                : styles.inBtnActive,
          ]}
          activeOpacity={0.85}
        >
          <Text
            style={[
              styles.inBtnText,
              (checkedIn || checkedOut) && { color: '#94a3b8' },
              (checkInLockedForAutoLogout || attendanceAccessDisabled) && { color: '#b91c1c', fontSize: 11 },
            ]}
          >
            {checkedOut
              ? '✓ CHECKED OUT'
              : attendanceAccessDisabled
                ? '🔒 NO ACCESS'
                : checkInLockedForAutoLogout
                  ? (autoLogoutLock?.unlockRequest?.status === 'approved' ? '⏳ 1 PM+ HALF-DAY' : '🔒 LOCKED (AUTO LOGOUT)')
                  : isHalfDayUnlocked
                    ? '✓ IN (HALF DAY)'
                    : '✓ IN'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          disabled={!checkedIn || actionLoading}
          onPress={() => runPunchWithGpsCamera('out')}
          style={[styles.outBtn, checkedIn ? styles.outBtnActive : styles.outBtnDisabled]}
          activeOpacity={0.85}
        >
          <Text style={[styles.outBtnText, !checkedIn && { color: '#94a3b8' }]}>
            ↪ CHECK OUT
          </Text>
        </TouchableOpacity>
      </View>

      {/* Bottom Break ON/OFF & Lunch ON/OFF / Full Logs Row */}
      <View style={styles.breakRow}>
        <TouchableOpacity
          disabled={!checkedIn || actionLoading || isLunchActive}
          onPress={() => handleBreakToggle('Break')}
          style={[
            styles.breakBtn,
            isBreakActive && styles.breakBtnActive,
            (!checkedIn || isLunchActive) && { opacity: 0.45 },
          ]}
          activeOpacity={0.8}
        >
          <Text style={[styles.breakBtnText, isBreakActive && { color: '#ffffff' }]}>
            ☕ BREAK • {isBreakActive ? 'ON' : 'OFF'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          disabled={!checkedIn || actionLoading || isBreakActive}
          onPress={() => handleBreakToggle('Lunch')}
          style={[
            styles.breakBtn,
            isLunchActive && styles.lunchBtnActive,
            (!checkedIn || isBreakActive) && { opacity: 0.45 },
          ]}
          activeOpacity={0.8}
        >
          <Text style={[styles.breakBtnText, isLunchActive && { color: '#ffffff' }]}>
            ☀️ LUNCH • {isLunchActive ? 'ON' : 'OFF'}
          </Text>
        </TouchableOpacity>

        {onOpenFullAttendance && (
          <TouchableOpacity onPress={onOpenFullAttendance} style={styles.logsBtn} activeOpacity={0.75}>
            <Text style={styles.logsBtnText}>Logs →</Text>
          </TouchableOpacity>
        )}
      </View>

      {!checkedIn && !checkedOut && autoLogoutLock?.isLocked && (
        <View style={{
          marginTop: 8,
          padding: 9,
          borderRadius: 10,
          backgroundColor: autoLogoutLock.canCheckInNow ? '#ecfdf5' : '#fef2f2',
          borderWidth: 1,
          borderColor: autoLogoutLock.canCheckInNow ? '#86efac' : '#fecaca',
          gap: 6,
        }}>
          <Text style={{ fontSize: 11.5, fontWeight: '700', color: autoLogoutLock.canCheckInNow ? '#065f46' : '#991b1b' }}>
            {autoLogoutLock.canCheckInNow ? '🟡 ' : '🔒 '}
            {autoLogoutLock.lockReason}
          </Text>
          {!autoLogoutLock.canCheckInNow && (
            <TouchableOpacity
              onPress={() => setUnlockModalOpen(true)}
              style={{ alignSelf: 'flex-start', backgroundColor: '#dc2626', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
            >
              <Text style={{ color: '#ffffff', fontSize: 11.5, fontWeight: '800' }}>
                {(!autoLogoutLock.unlockRequest || autoLogoutLock.unlockRequest.status === 'rejected')
                  ? '📄 Upload Letter & Email'
                  : '👁️ View Approval Status'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <AutoLogoutUnlockModal
        visible={unlockModalOpen}
        onClose={() => setUnlockModalOpen(false)}
        currentUser={currentUser}
        autoLogoutLock={autoLogoutLock}
        onSubmitted={loadStatus}
      />

      {/* GPS Selfie Confirmation Modal */}
      <Modal visible={Boolean(previewPunch)} transparent animationType="slide" onRequestClose={() => setPreviewPunch(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {previewPunch?.mode === 'out' ? 'Check-Out Selfie & GPS Proof' : 'Check-In Selfie & GPS Proof'}
            </Text>
            {previewPunch?.photoBase64 && (
              <Image
                source={{ uri: `data:image/jpeg;base64,${previewPunch.photoBase64}` }}
                style={styles.previewImg}
                resizeMode="cover"
              />
            )}
            <Text style={styles.addrText}>📍 {previewPunch?.address || previewPunch?.headline}</Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => runPunchWithGpsCamera(previewPunch?.mode || 'in')}
                style={styles.retakeBtn}
                disabled={actionLoading}
              >
                <Text style={styles.retakeBtnText}>🔄 Retake</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleConfirmPunch}
                style={[styles.confirmBtn, previewPunch?.mode === 'out' && { backgroundColor: '#e11d48' }]}
                disabled={actionLoading}
              >
                {actionLoading ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Text style={styles.confirmBtnText}>
                    {previewPunch?.mode === 'out' ? '✅ Confirm Check Out' : '✅ Confirm Check In'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
            <TouchableOpacity onPress={() => setPreviewPunch(null)} style={{ marginTop: 10, alignItems: 'center' }}>
              <Text style={{ color: '#64748b', fontWeight: '700', fontSize: 13 }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  pillNeutral: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  pillNeutralText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  pillMode: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillOffice: {
    backgroundColor: '#dcfce7',
    borderColor: '#a7f3d0',
  },
  pillWfh: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
  },
  pillModeText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  pillTimer: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
  },
  pillTimerBreak: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  pillTimerText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#2563eb',
  },
  pillBreakSum: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#fed7aa',
    backgroundColor: '#fff7ed',
  },
  pillBreakSumText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#c2410c',
  },
  splitBar: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 4,
    marginBottom: 8,
  },
  inBtn: {
    flex: 1,
    height: 40,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inBtnActive: {
    backgroundColor: '#10b981',
  },
  inBtnDisabled: {
    backgroundColor: 'transparent',
  },
  inBtnText: {
    color: '#ffffff',
    fontWeight: '900',
    fontSize: 13,
    letterSpacing: 0.4,
  },
  outBtn: {
    flex: 1,
    height: 40,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outBtnActive: {
    backgroundColor: '#f41c4e',
  },
  outBtnDisabled: {
    backgroundColor: 'transparent',
  },
  outBtnText: {
    color: '#ffffff',
    fontWeight: '900',
    fontSize: 13,
    letterSpacing: 0.4,
  },
  breakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  breakBtn: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  breakBtnActive: {
    backgroundColor: '#f59e0b',
    borderColor: '#f59e0b',
  },
  lunchBtnActive: {
    backgroundColor: '#ea580c',
    borderColor: '#ea580c',
  },
  breakBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#475569',
  },
  logsBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  logsBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2563eb',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.75)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 10,
  },
  previewImg: {
    width: '100%',
    height: 280,
    borderRadius: 12,
    marginBottom: 10,
    backgroundColor: '#0f172a',
  },
  addrText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
    marginBottom: 12,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 8,
  },
  retakeBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    alignItems: 'center',
  },
  retakeBtnText: {
    fontWeight: '800',
    color: '#0f172a',
    fontSize: 13,
  },
  confirmBtn: {
    flex: 2,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#16a34a',
    alignItems: 'center',
  },
  confirmBtnText: {
    fontWeight: '900',
    color: '#ffffff',
    fontSize: 13,
  },
});
