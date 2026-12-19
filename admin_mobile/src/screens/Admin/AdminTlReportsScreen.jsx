import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Share,
  Alert,
} from 'react-native';
import apiClient from '../../services/api';
import CalendarRangeModal, { formatShortDate } from '../../components/common/CalendarRangeModal';

const getTodayStr = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formatWhatsAppText = (report) => {
  const members = report.members || [];
  const total =
    report.totalApplied !== undefined
      ? report.totalApplied
      : members.reduce((s, m) => s + (m.isAbsent ? 0 : Number(m.appliedCount || 0)), 0);

  let text = `Today applied ${total} candidate\n\n`;
  members.forEach((m) => {
    text += m.isAbsent ? `${m.name}: Absent\n` : `${m.name}: ${m.appliedCount || 0}\n`;
  });
  text += '\n';
  const closers = Number(report.totalClosers ?? report.closersCount ?? 0);
  if (closers > 0) {
    text += `Today Closers: ${closers}\n`;
  } else {
    text += `Today No Closer\n`;
  }
  if (report.interviewSchedules && report.interviewSchedules.length > 0) {
    text += `\nInterview Scheduled ${report.interviewScheduleLabel || 'Today'}:\n`;
    report.interviewSchedules.forEach((s) => {
      text += `${s.name}: ${s.count}\n`;
    });
  }
  return text.trim();
};

const BRANCH_FILTERS = [
  { key: 'all', label: 'All Branches' },
  { key: 'krishnagiri', label: 'Krishnagiri' },
  { key: 'bangalore', label: 'Bengaluru' },
];

export default function AdminTlReportsScreen({ onClose }) {
  const [selectedDate, setSelectedDate] = useState(getTodayStr(0));
  const [dateMode, setDateMode] = useState('single'); // 'single' | 'range'
  const [rangeStart, setRangeStart] = useState('');
  const [rangeEnd, setRangeEnd] = useState('');
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [calendarDateCounts, setCalendarDateCounts] = useState({});
  const [branchFilter, setBranchFilter] = useState('all');
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (dateMode === 'range' && rangeStart && rangeEnd) {
        params.append('startDate', rangeStart);
        params.append('endDate', rangeEnd);
      } else if (selectedDate) {
        params.append('date', selectedDate);
      }
      if (branchFilter && branchFilter !== 'all') params.append('branch', branchFilter);
      const res = await apiClient.get(`/api/tl-reports?${params.toString()}`);
      setReports(Array.isArray(res.data) ? res.data : res.data?.reports || []);
    } catch (err) {
      Alert.alert('Error', 'Failed to load TL daily reports');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, dateMode, rangeStart, rangeEnd, branchFilter]);

  const fetchCalendarCounts = useCallback(async (ym) => {
    if (!ym) return;
    try {
      const params = new URLSearchParams();
      params.append('month', ym);
      if (branchFilter && branchFilter !== 'all') params.append('branch', branchFilter);
      const res = await apiClient.get(`/api/tl-reports?${params.toString()}`);
      const list = Array.isArray(res.data) ? res.data : res.data?.reports || [];
      const counts = {};
      list.forEach((r) => {
        if (r?.date) counts[r.date] = (counts[r.date] || 0) + 1;
      });
      setCalendarDateCounts((prev) => ({ ...prev, ...counts }));
    } catch {
      // ignore
    }
  }, [branchFilter]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchReports();
    setRefreshing(false);
  }, [fetchReports]);

  const shiftDate = (days) => {
    const parts = selectedDate.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    d.setDate(d.getDate() + days);
    setSelectedDate(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    );
  };

  const handleShare = async (report) => {
    const text = formatWhatsAppText(report);
    try {
      await Share.share({ message: text });
    } catch (err) {
      // ignore cancel
    }
  };

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>📋 TL Daily Team Reports</Text>
          <Text style={styles.headerSub}>Daily applied candidates, absents & closers</Text>
        </View>
        {onClose && (
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeBtnText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Calendar Date / Range Selector */}
      <View style={styles.dateBar}>
        <TouchableOpacity
          style={styles.calendarTriggerBtn}
          onPress={() => setCalendarVisible(true)}
          activeOpacity={0.75}
        >
          <Text style={styles.dateCenterText} numberOfLines={1}>
            📅{' '}
            {dateMode === 'range' && rangeStart && rangeEnd
              ? `${formatShortDate(rangeStart)} → ${formatShortDate(rangeEnd)}`
              : `${formatShortDate(selectedDate)}${selectedDate === getTodayStr(0) ? ' (Today)' : ''}`}
          </Text>
          <View style={styles.calendarChangePill}>
            <Text style={styles.calendarChangePillText}>Select Date / Range ▾</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Branch Filter Chips */}
      <View style={styles.filterRow}>
        {BRANCH_FILTERS.map((f) => {
          const active = branchFilter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setBranchFilter(f.key)}
            >
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Reports List */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loadingText}>Loading TL reports...</Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {reports.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyEmoji}>📭</Text>
              <Text style={styles.emptyTitle}>No TL Reports Found</Text>
              <Text style={styles.emptySub}>
                No team leaders submitted a daily report for{' '}
                {dateMode === 'range' && rangeStart && rangeEnd
                  ? `${formatShortDate(rangeStart)} → ${formatShortDate(rangeEnd)}`
                  : selectedDate}.
              </Text>
            </View>
          ) : (
            reports.map((report, idx) => {
              const members = report.members || [];
              const totalApplied =
                report.totalApplied !== undefined
                  ? report.totalApplied
                  : members.reduce((s, m) => s + (m.isAbsent ? 0 : Number(m.appliedCount || 0)), 0);
              const closers = Number(report.totalClosers ?? report.closersCount ?? 0);

              return (
                <View key={report._id || report.id || idx} style={styles.reportCard}>
                  {/* Card Header */}
                  <View style={styles.cardHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.tlName}>{report.teamLeaderName || 'Team Leader'}</Text>
                      <Text style={styles.branchText}>
                        🏢 {(report.branch || 'Branch').toUpperCase()} • {report.date}
                      </Text>
                    </View>
                    <View style={styles.appliedPill}>
                      <Text style={styles.appliedPillText}>
                        {totalApplied} Applied
                      </Text>
                    </View>
                  </View>

                  {/* Members Breakdown */}
                  <View style={styles.membersBox}>
                    {members.map((m, mIdx) => (
                      <View key={mIdx} style={styles.memberLine}>
                        <Text style={styles.memberName}>{m.name}</Text>
                        {m.isAbsent ? (
                          <View style={styles.absentBadge}>
                            <Text style={styles.absentBadgeText}>Absent</Text>
                          </View>
                        ) : (
                          <Text style={styles.memberCount}>{m.appliedCount || 0}</Text>
                        )}
                      </View>
                    ))}
                  </View>

                  {/* Closers */}
                  <View style={styles.closersRow}>
                    <Text style={styles.closersLabel}>
                      {closers > 0 ? `🏆 Today Closers: ${closers}` : 'Today No Closer'}
                    </Text>
                  </View>

                  {/* Interview Scheduled */}
                  {report.interviewSchedules && report.interviewSchedules.length > 0 && (
                    <View style={styles.interviewBox}>
                      <Text style={styles.interviewHeader}>
                        📅 Interview Scheduled {report.interviewScheduleLabel || 'Today'}:
                      </Text>
                      {report.interviewSchedules.map((s, sIdx) => (
                        <Text key={sIdx} style={styles.interviewItem}>
                          • {s.name}: {s.count}
                        </Text>
                      ))}
                    </View>
                  )}

                  {/* Notes */}
                  {!!report.notes && (
                    <Text style={styles.notesText}>📝 {report.notes}</Text>
                  )}

                  {/* Share Button */}
                  <TouchableOpacity
                    style={styles.shareBtn}
                    onPress={() => handleShare(report)}
                  >
                    <Text style={styles.shareBtnText}>📤 Share / Copy WhatsApp Format</Text>
                  </TouchableOpacity>
                </View>
              );
            })
          )}
        </ScrollView>
      )}
      <CalendarRangeModal
        visible={calendarVisible}
        onClose={() => setCalendarVisible(false)}
        mode={dateMode}
        selectedDate={selectedDate}
        rangeStart={rangeStart}
        rangeEnd={rangeEnd}
        dateCounts={calendarDateCounts}
        onMonthChange={fetchCalendarCounts}
        subtitle="Filter TL reports by specific day or range"
        itemLabel="TL Report(s)"
        onApply={({ mode, selectedDate: sDate, rangeStart: rStart, rangeEnd: rEnd }) => {
          setDateMode(mode === 'range' ? 'range' : 'single');
          if (mode === 'range') {
            setRangeStart(rStart);
            setRangeEnd(rEnd);
          } else {
            setSelectedDate(sDate);
            setRangeStart('');
            setRangeEnd('');
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9' },
  header: {
    backgroundColor: '#1e3a8a',
    paddingTop: 18,
    paddingBottom: 16,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  headerSub: { color: '#bfdbfe', fontSize: 12, marginTop: 2 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },

  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  dateArrowBtn: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  dateArrowText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  dateCenterBtn: { paddingHorizontal: 10, paddingVertical: 4 },
  dateCenterText: { fontSize: 13, fontWeight: '800', color: '#1e3a8a', flex: 1 },
  calendarTriggerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  calendarChangePill: {
    backgroundColor: '#eff6ff',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  calendarChangePillText: { fontSize: 11, fontWeight: '800', color: '#1d4ed8' },

  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
  },
  filterChipActive: { backgroundColor: '#2563eb' },
  filterChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterChipTextActive: { color: '#fff' },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingText: { marginTop: 10, color: '#64748b', fontSize: 13 },

  listContent: { padding: 14, paddingBottom: 36 },
  emptyCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 28,
    alignItems: 'center',
    marginTop: 20,
  },
  emptyEmoji: { fontSize: 36, marginBottom: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  emptySub: { fontSize: 13, color: '#64748b', textAlign: 'center', marginTop: 4 },

  reportCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  tlName: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  branchText: { fontSize: 12, color: '#64748b', marginTop: 2, fontWeight: '600' },
  appliedPill: {
    backgroundColor: '#dbeafe',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  appliedPillText: { color: '#1d4ed8', fontSize: 13, fontWeight: '800' },

  membersBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  memberLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  memberName: { fontSize: 14, fontWeight: '600', color: '#1e293b' },
  memberCount: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  absentBadge: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  absentBadgeText: { color: '#dc2626', fontSize: 11, fontWeight: '700' },

  closersRow: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#fefce8',
    borderRadius: 8,
    marginBottom: 8,
  },
  closersLabel: { fontSize: 13, fontWeight: '700', color: '#854d0e' },

  interviewBox: {
    backgroundColor: '#f5f3ff',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  interviewHeader: { fontSize: 13, fontWeight: '700', color: '#5b21b6', marginBottom: 4 },
  interviewItem: { fontSize: 13, color: '#4c1d95', marginLeft: 4, marginTop: 2 },

  notesText: { fontSize: 12, color: '#475569', fontStyle: 'italic', marginBottom: 10 },

  shareBtn: {
    backgroundColor: '#25D366',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 4,
  },
  shareBtnText: { color: '#fff', fontWeight: '800', fontSize: 13 },
});
