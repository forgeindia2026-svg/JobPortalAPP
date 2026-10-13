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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchCandidateApplications } from '../../services/applicationService';

export const CandidateDashboardScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [candidateMobile, setCandidateMobile] = useState('');
  const [candidateName, setCandidateName] = useState('');
  const [inputMobile, setInputMobile] = useState('');
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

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
    await AsyncStorage.removeItem('candidate_mobile');
    await AsyncStorage.removeItem('candidate_name');
  };

  const getStatusStyle = (status) => {
    const s = (status || '').toLowerCase();
    if (s.includes('selected')) return { bg: '#DCFCE7', text: '#15803D' };
    if (s.includes('interview')) return { bg: '#FEF3C7', text: '#B45309' };
    if (s.includes('shortlisted')) return { bg: '#E0F2FE', text: '#0369A1' };
    if (s.includes('rejected')) return { bg: '#FEE2E2', text: '#B91C1C' };
    return { bg: '#EFF6FF', text: '#1D4ED8' };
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
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>My Applications</Text>
          <Text style={styles.headerSub}>
            {candidateName ? `Welcome back, ${candidateName}` : 'Track your applied job statuses'}
          </Text>
        </View>

        {candidateMobile ? (
          <TouchableOpacity style={styles.switchBtn} onPress={handleClear}>
            <Text style={styles.switchBtnText}>Change Number</Text>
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
              <Text style={styles.kpiLabel}>Total Applied</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={[styles.kpiVal, { color: '#B45309' }]}>
                {applications.filter((a) => (a.status || '').toLowerCase().includes('interview')).length}
              </Text>
              <Text style={styles.kpiLabel}>Interviews</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={[styles.kpiVal, { color: '#15803D' }]}>
                {applications.filter((a) => (a.status || '').toLowerCase().includes('selected')).length}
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
              const statusStyle = getStatusStyle(app.status);
              return (
                <View key={app.id || app._id} style={styles.appCard}>
                  <View style={styles.appHeader}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={styles.appTitle}>{app.jobTitle || 'Job Role'}</Text>
                      <Text style={styles.appCompany}>{app.companyName || 'FIC Partner Company'}</Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
                      <Text style={[styles.statusText, { color: statusStyle.text }]}>
                        {app.status || 'Applied'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.appFooter}>
                    <Text style={styles.appNumber}>
                      App #{app.applicationNumber || app.id?.slice(-8) || 'N/A'}
                    </Text>
                    <Text style={styles.appDate}>
                      {new Date(app.appliedAt || app.createdAt || Date.now()).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </Text>
                  </View>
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
              onPress={() => navigation.navigate('JobsTab')}
            >
              <Text style={styles.browseBtnText}>Browse Available Jobs</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={{ fontSize: 36, marginBottom: 8 }}>💼</Text>
            <Text style={styles.emptyTitle}>View Your Applications</Text>
            <Text style={styles.emptySub}>
              Enter your mobile number above to see all the jobs you have applied for, interview schedules, and application numbers.
            </Text>
            <TouchableOpacity
              style={styles.browseBtn}
              onPress={() => navigation.navigate('JobsTab')}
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
});
