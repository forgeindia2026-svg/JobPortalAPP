import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Share,
} from 'react-native';
import apiClient from '../../services/api';
import hrService from '../../services/hrService';
import applicationService from '../../services/applicationService';
import {
  getValidApplications,
  isApplicationSelected,
  isApplicationClosed,
  filterApplicationsByDate,
  filterSelectedApplicationsByDate,
  filterClosedApplicationsByDate,
} from '../../constants/leaderboardHelper';

const getCurrentMonthIst = () => {
  const ist = new Date(Date.now() + 330 * 60 * 1000);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}`;
};

const normalizeBranch = (raw = '') => {
  const s = String(raw || '').trim().toLowerCase();
  if (!s || s === 'head office' || s === 'main' || s === 'all' || s === 'other' || s.includes('krishnagiri')) {
    return 'Krishnagiri';
  }
  if (s.includes('bengaluru') || s.includes('bangalore') || s.includes('bangaluru')) {
    return 'Bengaluru';
  }
  return raw.trim().charAt(0).toUpperCase() + raw.trim().slice(1).toLowerCase();
};

const formatIstTime = (iso) => {
  if (!iso) return '--:--';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '--:--';
  return d
    .toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    .toUpperCase();
};

const DATE_FILTERS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last_7_days', label: 'Last 7 Days' },
  { id: 'this_month', label: 'This Month' },
  { id: 'overall', label: 'Overall' },
];

export default function AdminBranchReportsScreen() {
  const [dateFilter, setDateFilter] = useState('today');
  const [bms, setBms] = useState([]);
  const [tls, setTls] = useState([]);
  const [hrs, setHrs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [attSummaries, setAttSummaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const month = getCurrentMonthIst();
      const [bmRes, tlRes, hrData, appsData, attRes] = await Promise.all([
        apiClient.get('/api/users/branch-managers').catch(() => ({ data: [] })),
        apiClient.get('/api/users/team-leaders').catch(() => ({ data: [] })),
        hrService.getHrs().catch(() => []),
        applicationService.getAll().catch(() => []),
        apiClient.get(`/api/hr-ops/attendance/list?month=${month}&roleGroup=managers`).catch(() => ({ data: {} })),
      ]);

      setBms(Array.isArray(bmRes.data) ? bmRes.data : []);
      setTls(Array.isArray(tlRes.data) ? tlRes.data : []);
      setHrs(Array.isArray(hrData) ? hrData : []);
      setApplications(Array.isArray(appsData) ? appsData : []);
      setAttSummaries(Array.isArray(attRes.data?.hrSummaries) ? attRes.data.hrSummaries : []);
    } catch (err) {
      console.log('BM reports load error:', err?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  const branchCards = useMemo(() => {
    const validApps = getValidApplications(applications);
    const filteredApps = filterApplicationsByDate(validApps, dateFilter);
    const filteredSelApps = filterSelectedApplicationsByDate(validApps, dateFilter);
    const filteredCloApps = filterClosedApplicationsByDate(validApps, dateFilter);

    const hrBranchMap = new Map();
    hrs.forEach((h) => {
      const br = normalizeBranch(h.branch || (h.role === 'wfh_hr' ? 'Work From Home' : ''));
      if (h.referralCode) hrBranchMap.set(String(h.referralCode).toLowerCase().trim(), br);
      if (Array.isArray(h.agentCodes)) {
        h.agentCodes.forEach((c) => hrBranchMap.set(String(c).toLowerCase().trim(), br));
      }
    });

    const getAppBranch = (app) => {
      const ref = String(app?.referredBy || '').toLowerCase().trim();
      if (ref && hrBranchMap.has(ref)) return hrBranchMap.get(ref);
      return normalizeBranch(app?.branch || app?.branchName || '');
    };

    const branchMap = new Map();
    const ensureBranch = (branchName) => {
      if (!branchMap.has(branchName)) {
        branchMap.set(branchName, {
          branchName,
          managers: [],
          tlCount: 0,
          hrCount: 0,
          appliedCount: 0,
          selectedCount: 0,
          closedCount: 0,
        });
      }
      return branchMap.get(branchName);
    };

    bms.forEach((bm) => {
      const br = normalizeBranch(bm.branch || '');
      const entry = ensureBranch(br);
      const att = attSummaries.find((a) => a.hrId === bm.id || String(a.name || '').toLowerCase() === String(bm.name || '').toLowerCase());
      entry.managers.push({
        id: bm.id || bm._id,
        name: bm.name || 'Branch Manager',
        mobile: bm.mobile || '',
        email: bm.email || '',
        todayStatus: att?.todayStatus || 'Not Logged In',
        checkInAt: att?.todayCheckInAt || '',
        checkOutAt: att?.todayCheckOutAt || '',
        effectiveDays: att?.effectiveDays || 0,
      });
    });

    tls.forEach((tl) => {
      const br = normalizeBranch(tl.branch || '');
      ensureBranch(br).tlCount += 1;
    });

    hrs.forEach((hr) => {
      const br = normalizeBranch(hr.branch || (hr.role === 'wfh_hr' ? 'Work From Home' : ''));
      ensureBranch(br).hrCount += 1;
    });

    filteredApps.forEach((app) => {
      const br = getAppBranch(app);
      ensureBranch(br).appliedCount += 1;
    });

    filteredSelApps.filter(isApplicationSelected).forEach((app) => {
      const br = getAppBranch(app);
      ensureBranch(br).selectedCount += 1;
    });

    filteredCloApps.filter(isApplicationClosed).forEach((app) => {
      const br = getAppBranch(app);
      ensureBranch(br).closedCount += 1;
    });

    return Array.from(branchMap.values()).sort((a, b) => b.appliedCount - a.appliedCount);
  }, [bms, tls, hrs, applications, attSummaries, dateFilter]);

  const handleShare = async (card) => {
    const label = DATE_FILTERS.find((d) => d.id === dateFilter)?.label || dateFilter;
    const mgrNames = card.managers.length > 0 ? card.managers.map((m) => `${m.name} (${m.todayStatus})`).join(', ') : 'Unassigned';
    const msg = `🏢 *Branch Manager Report — ${card.branchName}* (${label})\n\n` +
      `👤 Manager(s): ${mgrNames}\n` +
      `👔 Team Leaders: ${card.tlCount} | 👥 HRs: ${card.hrCount}\n` +
      `📄 Applied: ${card.appliedCount}\n` +
      `🎯 Selected: ${card.selectedCount}\n` +
      `🤝 Closed: ${card.closedCount}`;
    try {
      await Share.share({ message: msg });
    } catch {}
  };

  const totalApplied = branchCards.reduce((s, c) => s + c.appliedCount, 0);
  const totalSelected = branchCards.reduce((s, c) => s + c.selectedCount, 0);
  const totalClosed = branchCards.reduce((s, c) => s + c.closedCount, 0);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🏢 Branch Manager Reports</Text>
        <Text style={styles.headerSub}>Branch managers attendance, team strength & pipeline summary</Text>
      </View>

      {/* Date Filter Pills */}
      <View style={styles.filterWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {DATE_FILTERS.map((f) => {
            const active = dateFilter === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                onPress={() => setDateFilter(f.id)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{f.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loadingText}>Loading Branch Manager reports...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2563eb']} />}
        >
          {/* Overall Summary Row */}
          <View style={styles.summaryRow}>
            <View style={[styles.summaryBox, { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }]}>
              <Text style={[styles.summaryVal, { color: '#1d4ed8' }]}>{totalApplied}</Text>
              <Text style={styles.summaryLbl}>Applied</Text>
            </View>
            <View style={[styles.summaryBox, { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0' }]}>
              <Text style={[styles.summaryVal, { color: '#047857' }]}>{totalSelected}</Text>
              <Text style={styles.summaryLbl}>Selected</Text>
            </View>
            <View style={[styles.summaryBox, { backgroundColor: '#eef2ff', borderColor: '#c7d2fe' }]}>
              <Text style={[styles.summaryVal, { color: '#4338ca' }]}>{totalClosed}</Text>
              <Text style={styles.summaryLbl}>Closed</Text>
            </View>
          </View>

          {branchCards.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={{ fontSize: 32, marginBottom: 6 }}>🏢</Text>
              <Text style={styles.emptyTitle}>No Branch Reports Found</Text>
              <Text style={styles.emptySub}>Add Branch Managers or applications to view branch reports.</Text>
            </View>
          ) : (
            branchCards.map((card) => (
              <View key={card.branchName} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.branchTitle}>📍 {card.branchName} Branch</Text>
                    <Text style={styles.teamSub}>
                      👔 {card.tlCount} Team Leaders  •  👥 {card.hrCount} HRs
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => handleShare(card)} style={styles.shareChip}>
                    <Text style={styles.shareChipText}>📤 Share</Text>
                  </TouchableOpacity>
                </View>

                {/* Branch Manager Status */}
                {card.managers.length > 0 ? (
                  <View style={styles.mgrListBox}>
                    {card.managers.map((m) => (
                      <View key={m.id} style={styles.mgrRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.mgrName}>👔 {m.name}</Text>
                          {m.mobile ? <Text style={styles.mgrMeta}>📱 {m.mobile}</Text> : null}
                          <Text style={styles.mgrMeta}>
                            In: {formatIstTime(m.checkInAt)} • Out: {formatIstTime(m.checkOutAt)} • {m.effectiveDays}d
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.statusBadge,
                            {
                              backgroundColor:
                                m.todayStatus === 'Checked In'
                                  ? '#dcfce7'
                                  : m.todayStatus === 'Checked Out'
                                    ? '#dbeafe'
                                    : '#f1f5f9',
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusBadgeText,
                              {
                                color:
                                  m.todayStatus === 'Checked In'
                                    ? '#15803d'
                                    : m.todayStatus === 'Checked Out'
                                      ? '#1d4ed8'
                                      : '#64748b',
                              },
                            ]}
                          >
                            {m.todayStatus}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                ) : (
                  <View style={styles.mgrListBox}>
                    <Text style={styles.mgrMeta}>No Branch Manager assigned to this branch</Text>
                  </View>
                )}

                {/* Branch Metrics Row */}
                <View style={styles.metricsRow}>
                  <View style={styles.metricPill}>
                    <Text style={[styles.metricVal, { color: '#1d4ed8' }]}>{card.appliedCount}</Text>
                    <Text style={styles.metricLbl}>Applied</Text>
                  </View>
                  <View style={styles.metricPill}>
                    <Text style={[styles.metricVal, { color: '#047857' }]}>{card.selectedCount}</Text>
                    <Text style={styles.metricLbl}>Selected</Text>
                  </View>
                  <View style={styles.metricPill}>
                    <Text style={[styles.metricVal, { color: '#4338ca' }]}>{card.closedCount}</Text>
                    <Text style={styles.metricLbl}>Closed</Text>
                  </View>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  headerSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  filterWrap: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  filterRow: { flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
  },
  filterChipActive: { backgroundColor: '#0f172a' },
  filterChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterChipTextActive: { color: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingText: { marginTop: 10, color: '#64748b', fontSize: 13 },
  listContent: { padding: 14, paddingBottom: 32 },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  summaryBox: {
    flex: 1,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
  },
  summaryVal: { fontSize: 20, fontWeight: '900' },
  summaryLbl: { fontSize: 11, fontWeight: '700', color: '#475569', marginTop: 2 },
  emptyCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  emptySub: { fontSize: 12.5, color: '#64748b', textAlign: 'center', marginTop: 4 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  branchTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  teamSub: { fontSize: 12, color: '#64748b', fontWeight: '600', marginTop: 2 },
  shareChip: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  shareChipText: { fontSize: 11.5, fontWeight: '800', color: '#047857' },
  mgrListBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    gap: 8,
  },
  mgrRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  mgrName: { fontSize: 13.5, fontWeight: '800', color: '#1e293b' },
  mgrMeta: { fontSize: 11.5, color: '#64748b', marginTop: 1 },
  statusBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  statusBadgeText: { fontSize: 11, fontWeight: '800' },
  metricsRow: { flexDirection: 'row', gap: 8 },
  metricPill: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  metricVal: { fontSize: 16, fontWeight: '900' },
  metricLbl: { fontSize: 10.5, fontWeight: '700', color: '#64748b', marginTop: 1 },
});
