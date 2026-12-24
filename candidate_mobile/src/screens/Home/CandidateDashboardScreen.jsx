import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
  Alert,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchCandidateApplications, sendCallRequest } from '../../services/applicationService';

const DOC_SUB_STAGES = [
  'document submission',
  'document submitted',
  'documents submitted',
  'documents submission',
  'document verification',
  'crm applied',
  'crm not applied',
  'l1 finished',
  'l1 fininshed',
  'l1 result waiting',
  'l1 reject',
  'l1 rejected',
  'l2 finished',
  'l2 fininshed',
  'l2 result waiting',
  'l2 reject',
  'l2 rejected',
  'enrollment waiting',
  'enrollement waiting',
];

export const CandidateDashboardScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [candidateMobile, setCandidateMobile] = useState('');
  const [candidateName, setCandidateName] = useState('');
  const [inputMobile, setInputMobile] = useState('');
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [requestingAppId, setRequestingAppId] = useState('');
  const [callReqFeedback, setCallReqFeedback] = useState({});

  // Auto-load saved candidate mobile on mount
  useEffect(() => {
    loadSavedMobileAndApps();
  }, []);

  const loadSavedMobileAndApps = async () => {
    try {
      const savedMobile = await AsyncStorage.getItem('candidate_mobile');
      const savedName = await AsyncStorage.getItem('candidate_name');
      if (savedName) setCandidateName(savedName);
      if (savedMobile) {
        setCandidateMobile(savedMobile);
        setInputMobile(savedMobile);
        fetchApps(savedMobile);
      }
    } catch (e) {
      console.log('Error reading storage:', e);
    }
  };

  const fetchApps = async (mob) => {
    const cleanMob = String(mob || '').replace(/\D/g, '');
    if (!cleanMob || cleanMob.length < 10) return;

    setLoading(true);
    try {
      const apps = await fetchCandidateApplications(cleanMob);
      setApplications(apps);
      if (apps.length > 0 && apps[0].candidateName && !candidateName) {
        setCandidateName(apps[0].candidateName);
      }
    } catch (err) {
      console.error('Error fetching applications:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleSearch = async () => {
    const clean = inputMobile.replace(/\D/g, '');
    if (clean.length < 10) {
      Alert.alert('Invalid Number', 'Please enter a valid 10-digit mobile number.');
      return;
    }
    setCandidateMobile(clean);
    await AsyncStorage.setItem('candidate_mobile', clean);
    fetchApps(clean);
  };

  const handleClear = async () => {
    setCandidateMobile('');
    setInputMobile('');
    setCandidateName('');
    setApplications([]);
    setCallReqFeedback({});
    await AsyncStorage.removeItem('candidate_mobile');
    await AsyncStorage.removeItem('candidate_name');
  };

  const handleCallRequest = async (app) => {
    const appId = app?.id || app?._id;
    if (!appId) return;
    setRequestingAppId(appId);
    setCallReqFeedback((prev) => ({ ...prev, [appId]: null }));
    try {
      const result = await sendCallRequest(appId, 'Requested a callback from Candidate Mobile App');
      if (!result.success) {
        setCallReqFeedback((prev) => ({
          ...prev,
          [appId]: { type: 'error', text: result.error || 'Unable to send call request.' },
        }));
        return;
      }
      if (result.callRequest) {
        setApplications((prev) =>
          prev.map((item) =>
            (item.id || item._id) === appId ? { ...item, callRequest: result.callRequest } : item
          )
        );
      }
      setCallReqFeedback((prev) => ({
        ...prev,
        [appId]: {
          type: 'success',
          text: result.alreadyPending
            ? 'Call request is already active. Your HR will call you shortly.'
            : 'Call Request sent! Your HR has been notified.',
        },
      }));
    } finally {
      setRequestingAppId('');
    }
  };

  const getStatusStyle = (status) => {
    const s = String(status || '').toLowerCase().trim();
    if (['rejected', 'not interested', 'cancelled'].includes(s) || s.includes('reject')) {
      return { bg: '#FEE2E2', text: '#B91C1C', icon: '✕' };
    }
    if (s.includes('drop')) {
      return { bg: '#FFEDD5', text: '#C2410C', icon: '⚠️' };
    }
    if (['joined in manipal training', 'joined in cracket training', 'joined in cracked training', 'closed', 'joined manipal', 'joined', 'hired', 'converted'].includes(s)) {
      return { bg: '#DCFCE7', text: '#047857', icon: '🎉' };
    }
    if (['selected', 'final selected', 'loan process finished'].includes(s) || (s.includes('select') && !s.includes('l1') && !s.includes('l2'))) {
      return { bg: '#DCFCE7', text: '#15803D', icon: '✅' };
    }
    if (s === 'enrollment') {
      return { bg: '#E0E7FF', text: '#4338CA', icon: '📝' };
    }
    if (DOC_SUB_STAGES.includes(s) || s.includes('document')) {
      return { bg: '#CFFAFE', text: '#0E7490', icon: '📄' };
    }
    if (s.includes('interview') || s.includes('l1') || s.includes('l2')) {
      return { bg: '#FEF3C7', text: '#B45309', icon: '📅' };
    }
    if (s === 'shortlisted' || s === 'hr screening') {
      return { bg: '#E0F2FE', text: '#0369A1', icon: '★' };
    }
    return { bg: '#EFF6FF', text: '#1D4ED8', icon: '●' };
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0A1128" translucent />
      {/* Header Bar */}
      <View
        style={[
          styles.header,
          { paddingTop: Math.max(insets.top, StatusBar.currentHeight || 0, 36) + 8 },
        ]}
      >
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Home'))}
          activeOpacity={0.8}
        >
          <Text style={styles.backBtnText}>←</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Check Application Status</Text>
          <Text style={styles.headerSub}>
            {candidateName ? `Candidate: ${candidateName}` : 'Enter your 10-digit phone number'}
          </Text>
        </View>

        {candidateMobile ? (
          <TouchableOpacity style={styles.switchBtn} onPress={handleClear}>
            <Text style={styles.switchBtnText}>Clear</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              if (candidateMobile) fetchApps(candidateMobile);
              else setRefreshing(false);
            }}
          />
        }
      >
        {/* Mobile Number Search / Input Card */}
        <View style={styles.searchCard}>
          <Text style={styles.searchTitle}>Track Using Mobile Number</Text>
          <Text style={styles.searchSub}>
            Enter the 10-digit mobile number used when applying. No login or password required.
          </Text>
          <View style={styles.searchRow}>
            <TextInput
              style={styles.mobileInput}
              placeholder="e.g. 9876543210"
              placeholderTextColor="#94A3B8"
              keyboardType="phone-pad"
              maxLength={10}
              value={inputMobile}
              onChangeText={setInputMobile}
            />
            <TouchableOpacity style={styles.trackBtn} onPress={handleSearch} disabled={loading}>
              <Text style={styles.trackBtnText}>{loading ? 'Searching...' : 'Track'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* KPI Summary (shown when candidate has applications) */}
        {candidateMobile && applications.length > 0 ? (
          <View style={styles.kpiRow}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiVal}>{applications.length}</Text>
              <Text style={styles.kpiLabel}>Applied</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={[styles.kpiVal, { color: '#B45309' }]}>
                {applications.reduce((sum, a) => sum + (Array.isArray(a.interviews) ? a.interviews.length : 0), 0)}
              </Text>
              <Text style={styles.kpiLabel}>Interviews</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={[styles.kpiVal, { color: '#15803D' }]}>
                {applications.filter((a) => {
                  const s = (a.status || '').toLowerCase();
                  return s.includes('selected') || s.includes('joined') || s.includes('closed') || s.includes('finished');
                }).length}
              </Text>
              <Text style={styles.kpiLabel}>Selected</Text>
            </View>
          </View>
        ) : null}

        {/* Applications List */}
        {loading ? (
          <ActivityIndicator size="large" color="#0284C7" style={{ marginTop: 30 }} />
        ) : applications.length > 0 ? (
          <View style={{ marginTop: 8 }}>
            <Text style={styles.sectionHeader}>Applications on Record ({applications.length})</Text>
            {applications.map((app) => {
              const appId = app.id || app._id;
              const statusStyle = getStatusStyle(app.status);
              const isCallPending = app.callRequest?.status === 'Pending';
              const fb = callReqFeedback[appId];
              return (
                <View key={appId} style={styles.appCard}>
                  <View style={styles.appHeader}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={styles.appTitle}>{app.jobTitle || 'Job Role'}</Text>
                      <Text style={styles.appCompany}>
                        {app.companyName || 'FIC Partner Company'} • {new Date(app.appliedAt || app.createdAt || Date.now()).toLocaleDateString('en-IN')}
                      </Text>
                      <View style={styles.metaTagRow}>
                        {app.applicationNumber ? (
                          <View style={styles.idPill}>
                            <Text style={styles.idPillText}>ID: {app.applicationNumber}</Text>
                          </View>
                        ) : null}
                        {app.referredHrName && app.referredHrName !== 'Direct' ? (
                          <Text style={styles.hrTag}>👤 HR: {app.referredHrName}</Text>
                        ) : null}
                      </View>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
                      <Text style={[styles.statusText, { color: statusStyle.text }]}>
                        {statusStyle.icon} {app.status || 'Applied'}
                      </Text>
                    </View>
                  </View>

                  {app.rejectionReason ? (
                    <View style={styles.rejectNoteBox}>
                      <Text style={styles.rejectNoteText}>Update Note: {app.rejectionReason}</Text>
                    </View>
                  ) : null}

                  {app.adminNotes ? (
                    <View style={styles.adminNoteBox}>
                      <Text style={styles.adminNoteText}>Recruiter Note: {app.adminNotes}</Text>
                    </View>
                  ) : null}

                  {app.offerLetterUrl ? (
                    <View style={styles.offerBox}>
                      <View style={{ flex: 1, paddingRight: 8 }}>
                        <Text style={styles.offerTitle}>🎉 Offer Details Ready</Text>
                        <Text style={styles.offerSub}>
                          {app.offeredCtc ? `CTC: ${app.offeredCtc} ` : ''}
                          {app.offerJoiningDate ? `• Joining: ${app.offerJoiningDate}` : ''}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.offerBtn}
                        onPress={() => Linking.openURL(app.offerLetterUrl)}
                      >
                        <Text style={styles.offerBtnText}>View Offer</Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}

                  {/* Candidate Call Request Action (Notifies referring HR directly) */}
                  <View style={styles.callReqSection}>
                    {isCallPending ? (
                      <View style={styles.callPendingBanner}>
                        <Text style={styles.callPendingText}>
                          ✅ Call Requested — Waiting for HR Callback
                        </Text>
                        {app.callRequest?.createdAt ? (
                          <Text style={styles.callPendingTime}>
                            {new Date(app.callRequest.createdAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </Text>
                        ) : null}
                      </View>
                    ) : (
                      <View style={styles.callReqRow}>
                        <Text style={styles.callReqHint}>
                          {app.callRequest?.status === 'Called' && app.callRequest?.resolvedAt
                            ? `Called on ${new Date(app.callRequest.resolvedAt).toLocaleDateString('en-IN')}`
                            : 'Need a status update from your HR?'}
                        </Text>
                        <TouchableOpacity
                          style={[styles.callReqBtn, requestingAppId === appId && { backgroundColor: '#94A3B8' }]}
                          onPress={() => handleCallRequest(app)}
                          disabled={requestingAppId === appId}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.callReqBtnText}>
                            {requestingAppId === appId ? 'Sending...' : '📞 Call Request'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {fb?.text && !isCallPending ? (
                      <Text style={[styles.fbText, fb.type === 'error' ? { color: '#DC2626' } : { color: '#059669' }]}>
                        {fb.text}
                      </Text>
                    ) : null}
                  </View>

                  {(app.interviews || []).map((int) => (
                    <View key={int.id} style={styles.interviewBox}>
                      <Text style={styles.interviewTitle}>
                        📅 Interview Scheduled: {int.round}
                      </Text>
                      <Text style={styles.interviewLine}>
                        Date & Time: {int.date} {int.time ? `at ${int.time}` : ''}
                      </Text>
                      <Text style={styles.interviewLine}>Mode: {int.mode}</Text>
                      <Text style={styles.interviewLine}>Interviewer: {int.interviewer}</Text>
                      {int.meetingLink ? (
                        <TouchableOpacity onPress={() => Linking.openURL(int.meetingLink)}>
                          <Text style={[styles.interviewLine, { color: '#2563EB', textDecorationLine: 'underline' }]}>
                            Meeting Link: {int.meetingLink}
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                      {int.location ? (
                        <Text style={styles.interviewLine}>Location: {int.location}</Text>
                      ) : null}
                    </View>
                  ))}
                </View>
              );
            })}
          </View>
        ) : candidateMobile ? (
          <View style={styles.emptyCard}>
            <Text style={{ fontSize: 36, marginBottom: 8 }}>📋</Text>
            <Text style={styles.emptyTitle}>No Applications Found</Text>
            <Text style={styles.emptySub}>
              No applications found for mobile number +91 {candidateMobile}.
            </Text>
            <TouchableOpacity
              style={styles.browseBtn}
              onPress={() => navigation.navigate('Home')}
            >
              <Text style={styles.browseBtnText}>Browse Available Jobs</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={{ fontSize: 36, marginBottom: 8 }}>💼</Text>
            <Text style={styles.emptyTitle}>View Your Applications</Text>
            <Text style={styles.emptySub}>
              Enter your mobile number above to see all the jobs you have applied for, interview schedules, and request a call from your HR.
            </Text>
            <TouchableOpacity
              style={styles.browseBtn}
              onPress={() => navigation.navigate('Home')}
            >
              <Text style={styles.browseBtnText}>Browse Open Jobs</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF7F2',
  },
  header: {
    backgroundColor: '#0A1128',
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  headerSub: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  switchBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  switchBtnText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '700',
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  searchCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  searchTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  searchSub: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 12,
    lineHeight: 16,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  mobileInput: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
    fontWeight: '600',
  },
  trackBtn: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
  },
  trackBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  kpiVal: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
  },
  kpiLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 2,
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  appCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  appHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  appTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 20,
  },
  appCompany: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    fontWeight: '600',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  appFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
  },
  appNumber: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
  },
  appDate: {
    fontSize: 11,
    color: '#94A3B8',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  browseBtn: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  browseBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  backBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  backBtnText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  metaTagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  idPill: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  idPillText: {
    color: '#1E40AF',
    fontSize: 11,
    fontWeight: '700',
  },
  hrTag: {
    color: '#047857',
    fontSize: 11.5,
    fontWeight: '700',
  },
  rejectNoteBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 8,
    padding: 9,
    marginTop: 6,
  },
  rejectNoteText: {
    fontSize: 12,
    color: '#B91C1C',
    fontWeight: '600',
  },
  adminNoteBox: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 8,
    padding: 9,
    marginTop: 6,
  },
  adminNoteText: {
    fontSize: 12,
    color: '#B45309',
    fontWeight: '600',
  },
  offerBox: {
    backgroundColor: '#ECFDF5',
    borderColor: '#6EE7B7',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  offerTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#065F46',
  },
  offerSub: {
    fontSize: 11.5,
    color: '#047857',
    marginTop: 2,
  },
  offerBtn: {
    backgroundColor: '#059669',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
  },
  offerBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  callReqSection: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  callReqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  callReqHint: {
    fontSize: 11.5,
    color: '#64748B',
    flex: 1,
  },
  callReqBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9,
  },
  callReqBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  callPendingBanner: {
    backgroundColor: '#ECFDF5',
    borderColor: '#6EE7B7',
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  callPendingText: {
    color: '#047857',
    fontSize: 12,
    fontWeight: '700',
  },
  callPendingTime: {
    color: '#059669',
    fontSize: 11,
    fontWeight: '600',
  },
  fbText: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 6,
  },
  interviewBox: {
    marginTop: 10,
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  interviewTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1D4ED8',
    marginBottom: 4,
  },
  interviewLine: {
    fontSize: 12,
    color: '#1E3A8A',
    marginTop: 2,
    fontWeight: '500',
  },
});
