import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Share,
  Alert,
} from 'react-native';
import apiClient from '../../services/api';
import CalendarRangeModal, { formatShortDate } from '../../components/common/CalendarRangeModal';

const getTodayYMD = (offsetDays = 0) => {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000 + offsetDays * 86400000);
  return ist.toISOString().slice(0, 10);
};

const shiftYMD = (ymd, deltaDays) => {
  const [y, m, d] = (ymd || getTodayYMD()).split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1) + deltaDays * 86400000);
  return dt.toISOString().slice(0, 10);
};

const shiftYM = (ym, deltaMonths) => {
  const [y, m] = (ym || getTodayYMD().slice(0, 7)).split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1 + deltaMonths, 1));
  return dt.toISOString().slice(0, 7);
};

const METRICS = [
  { key: 'leadsAssigned', label: 'Leads Assigned', short: 'Leads', color: '#2563eb', bg: '#eff6ff', group: 'funnel' },
  { key: 'callsDone', label: 'Calls Done', short: 'Calls', color: '#7c3aed', bg: '#f5f3ff', group: 'funnel' },
  { key: 'linkShared', label: 'Link Shared', short: 'Links', color: '#0284c7', bg: '#f0f9ff', group: 'funnel' },
  { key: 'appliedCount', label: 'Applied', short: 'Applied', color: '#059669', bg: '#ecfdf5', group: 'funnel', hint: 'Auto + Editable' },
  { key: 'notResponseCount', label: 'Not Response', short: 'No Resp', color: '#d97706', bg: '#fffbeb', group: 'funnel' },
  { key: 'rejectedCount', label: 'Rejected', short: 'Rejected', color: '#dc2626', bg: '#fef2f2', group: 'funnel', hint: 'Auto + Editable' },
  { key: 'todayCloserCount', label: 'Today Closer', short: 'Closer', color: '#16a34a', bg: '#f0fdf4', group: 'outcome', hint: 'Auto + Editable' },
  { key: 'todayDocCloserCount', label: 'Today Document Submitted', short: 'Doc Submitted', color: '#0d9488', bg: '#f0fdfa', group: 'outcome' },
  { key: 'interviewSchedulesCount', label: 'Interview Schedules', short: 'Interviews', color: '#4f46e5', bg: '#eef2ff', group: 'outcome', hint: 'Auto + Editable' },
];

const BRANCH_FILTERS = [
  { key: 'all', label: 'All Branches' },
  { key: 'Krishnagiri', label: 'Krishnagiri' },
  { key: 'Bengaluru', label: 'Bengaluru' },
  { key: 'Tirupattur', label: 'Tirupattur' },
  { key: 'Work From Home', label: 'WFH' },
];

const formatWhatsApp = (r) => {
  const lines = [
    `📋 HR Daily Report (${r.date || getTodayYMD()})`,
    `👤 HR: ${r.hrName || 'HR'} (${r.branch || 'Branch'})`,
    '',
    `• Leads Assigned: ${Number(r.leadsAssigned || 0)}`,
    `• Calls Done: ${Number(r.callsDone || 0)}`,
    `• Link Shared: ${Number(r.linkShared || 0)}`,
    `• Applied: ${Number(r.appliedCount || 0)}`,
    `• Not Response: ${Number(r.notResponseCount || 0)}`,
    `• Rejected: ${Number(r.rejectedCount || 0)}`,
    '',
    `🏆 Closures & Schedules:`,
    `• Today Closer: ${Number(r.todayCloserCount || 0)}`,
    `• Today Document Submitted: ${Number(r.todayDocCloserCount || 0)}`,
    `• Interview Schedules: ${Number(r.interviewSchedulesCount || 0)}`,
  ];
  if (r.notes) lines.push('', `📝 Note: ${r.notes}`);
  return lines.join('\n');
};

const EMPTY_FORM = {
  leadsAssigned: '0',
  callsDone: '0',
  linkShared: '0',
  appliedCount: '0',
  notResponseCount: '0',
  rejectedCount: '0',
  todayCloserCount: '0',
  todayDocCloserCount: '0',
  interviewSchedulesCount: '0',
  notes: '',
};

export default function HrDailyReportScreen({ currentUser = {}, userRole = 'admin' }) {
  const isHr = userRole === 'hr' || userRole === 'wfh_hr';
  const [selectedDate, setSelectedDate] = useState(() => getTodayYMD(0));
  const [dateMode, setDateMode] = useState('single'); // 'single' | 'range'
  const [rangeStart, setRangeStart] = useState('');
  const [rangeEnd, setRangeEnd] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(() => getTodayYMD(0).slice(0, 7));
  const [viewMode, setViewMode] = useState('daily');
  const [branchFilter, setBranchFilter] = useState('all');
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [calendarDateCounts, setCalendarDateCounts] = useState({});

  const [reports, setReports] = useState([]);
  const [hrSummary, setHrSummary] = useState([]);
  const [totals, setTotals] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);
  const [totalCountsOpen, setTotalCountsOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (isHr) {
        const [draftRes, histRes] = await Promise.all([
          apiClient.get(`/api/hr-reports/auto-draft?hrId=${encodeURIComponent(currentUser.id || '')}&date=${selectedDate}`),
          apiClient.get(`/api/hr-reports?hrId=${encodeURIComponent(currentUser.id || '')}&month=${selectedMonth}`),
        ]);
        const draftJson = draftRes?.data || {};
        const histJson = histRes?.data || {};
        setReports(Array.isArray(histJson.reports) ? histJson.reports : []);
        setTotals(histJson.totals || {});
        setHrSummary(Array.isArray(histJson.hrSummary) ? histJson.hrSummary : []);

        const src = draftJson.existingReport || draftJson.draft;
        setAlreadySubmitted(Boolean(draftJson.existingReport));
        if (src) {
          setForm({
            leadsAssigned: String(Number(src.leadsAssigned || 0)),
            callsDone: String(Number(src.callsDone || 0)),
            linkShared: String(Number(src.linkShared || 0)),
            appliedCount: String(Number(src.appliedCount || 0)),
            notResponseCount: String(Number(src.notResponseCount || 0)),
            rejectedCount: String(Number(src.rejectedCount || 0)),
            todayCloserCount: String(Number(src.todayCloserCount || 0)),
            todayDocCloserCount: String(Number(src.todayDocCloserCount || 0)),
            interviewSchedulesCount: String(Number(src.interviewSchedulesCount || 0)),
            notes: src.notes || '',
          });
        }
      } else {
        const params = new URLSearchParams();
        if (viewMode === 'daily') {
          if (dateMode === 'range' && rangeStart && rangeEnd) {
            params.append('startDate', rangeStart);
            params.append('endDate', rangeEnd);
          } else {
            params.append('date', selectedDate);
          }
        } else {
          params.append('month', selectedMonth);
        }
        if (branchFilter !== 'all') params.append('branch', branchFilter);
        if (userRole === 'team_leader' && currentUser?.id) params.append('teamLeaderId', currentUser.id);
        const res = await apiClient.get(`/api/hr-reports?${params.toString()}`);
        const data = res?.data || {};
        setReports(Array.isArray(data.reports) ? data.reports : []);
        setTotals(data.totals || {});
        setHrSummary(Array.isArray(data.hrSummary) ? data.hrSummary : []);
      }
    } catch {
      Alert.alert('Error', 'Failed to load HR Reports');
    } finally {
      setLoading(false);
    }
  }, [isHr, currentUser?.id, selectedDate, dateMode, rangeStart, rangeEnd, selectedMonth, viewMode, branchFilter, userRole]);

  const fetchCalendarCounts = useCallback(async (ym) => {
    if (isHr || !ym) return;
    try {
      const params = new URLSearchParams();
      params.append('month', ym);
      if (branchFilter !== 'all') params.append('branch', branchFilter);
      if (userRole === 'team_leader' && currentUser?.id) params.append('teamLeaderId', currentUser.id);
      const res = await apiClient.get(`/api/hr-reports?${params.toString()}`);
      const list = Array.isArray(res?.data?.reports) ? res.data.reports : [];
      const counts = {};
      list.forEach((r) => {
        if (r?.date) counts[r.date] = (counts[r.date] || 0) + 1;
      });
      setCalendarDateCounts((prev) => ({ ...prev, ...counts }));
    } catch {
      // ignore calendar badge fetch failure
    }
  }, [isHr, branchFilter, userRole, currentUser?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const handleSaveReport = async () => {
    setSaving(true);
    try {
      const payload = {
        date: selectedDate,
        hrId: currentUser.id,
        hrName: currentUser.name,
        referralCode: currentUser.referralCode || '',
        branch: currentUser.branch || '',
        teamLeaderId: currentUser.teamLeaderId || '',
        teamLeaderName: currentUser.teamLeaderName || '',
        leadsAssigned: Number(form.leadsAssigned || 0),
        callsDone: Number(form.callsDone || 0),
        linkShared: Number(form.linkShared || 0),
        appliedCount: Number(form.appliedCount || 0),
        notResponseCount: Number(form.notResponseCount || 0),
        rejectedCount: Number(form.rejectedCount || 0),
        todayCloserCount: Number(form.todayCloserCount || 0),
        todayDocCloserCount: Number(form.todayDocCloserCount || 0),
        interviewSchedulesCount: Number(form.interviewSchedulesCount || 0),
        notes: form.notes || '',
      };
      await apiClient.post('/api/hr-reports', payload);
      Alert.alert('Success', 'Daily Report submitted to Admin!');
      setAlreadySubmitted(true);
      await loadData();
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.error || 'Failed to save report');
    } finally {
      setSaving(false);
    }
  };

  const handleExportMonthCsv = async () => {
    try {
      const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
      const lines = [];

      if (!isHr && hrSummary.length > 0) {
        lines.push(`"HR MONTH-END SUMMARY (${selectedMonth})"`);
        lines.push([
          'HR Name', 'Branch', 'Days', 'Leads Assigned', 'Calls Done',
          'Link Shared', 'Applied', 'Not Response', 'Rejected',
          'Today Closer', 'Today Document Submitted', 'Interview Schedules',
        ].map(escapeCsv).join(','));
        hrSummary.forEach((h) => {
          lines.push([
            h.hrName, h.branch, h.daysSubmitted || 0,
            h.leadsAssigned || 0, h.callsDone || 0, h.linkShared || 0,
            h.appliedCount || 0, h.notResponseCount || 0, h.rejectedCount || 0,
            h.todayCloserCount || 0, h.todayDocCloserCount || 0, h.interviewSchedulesCount || 0,
          ].map(escapeCsv).join(','));
        });
        lines.push([
          'GRAND TOTAL', '', totals.reportCount || reports.length,
          totals.leadsAssigned || 0, totals.callsDone || 0, totals.linkShared || 0,
          totals.appliedCount || 0, totals.notResponseCount || 0, totals.rejectedCount || 0,
          totals.todayCloserCount || 0, totals.todayDocCloserCount || 0, totals.interviewSchedulesCount || 0,
        ].map(escapeCsv).join(','));
        lines.push('');
      }

      const periodLabel = viewMode === 'daily' && !isHr
        ? (dateMode === 'range' && rangeStart && rangeEnd ? `${rangeStart} to ${rangeEnd}` : selectedDate)
        : selectedMonth;
      lines.push(`"DAILY ENTRIES (${periodLabel})"`);
      lines.push([
        'Date', 'HR Name', 'Branch', 'Leads', 'Calls', 'Link Shared',
        'Applied', 'Not Response', 'Rejected', 'Closer', 'Doc Submitted', 'Interviews', 'Notes',
      ].map(escapeCsv).join(','));
      reports.forEach((r) => {
        lines.push([
          r.date, r.hrName, r.branch,
          r.leadsAssigned || 0, r.callsDone || 0, r.linkShared || 0,
          r.appliedCount || 0, r.notResponseCount || 0, r.rejectedCount || 0,
          r.todayCloserCount || 0, r.todayDocCloserCount || 0, r.interviewSchedulesCount || 0,
          r.notes || '',
        ].map(escapeCsv).join(','));
      });

      await Share.share({
        title: `HR_MonthEnd_Report_${selectedMonth}.csv`,
        message: lines.join('\n'),
      });
    } catch (err) {
      Alert.alert('Export Error', err.message || 'Unable to export report');
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* HEADER & EXPORT (Month stepper only when HR self-view or Admin Month Summary) */}
      <View style={styles.topCard}>
        <View style={styles.rowBetween}>
          <Text style={styles.title}>{isHr ? '📝 My HR Daily & Monthly Report' : '📊 HR Reports'}</Text>
          <TouchableOpacity
            onPress={handleExportMonthCsv}
            disabled={reports.length === 0 && hrSummary.length === 0}
            style={[styles.exportBtn, (reports.length === 0 && hrSummary.length === 0) && { opacity: 0.45 }]}
          >
            <Text style={styles.exportBtnTxt}>📥 Export CSV</Text>
          </TouchableOpacity>
        </View>
        {(isHr || viewMode === 'month_summary') && (
          <View style={styles.monthRow}>
            <TouchableOpacity onPress={() => setSelectedMonth((m) => shiftYM(m, -1))} style={styles.stepBtn}>
              <Text style={styles.stepBtnTxt}>◀</Text>
            </TouchableOpacity>
            <Text style={styles.monthLabel}>📅 Month: {selectedMonth}</Text>
            <TouchableOpacity onPress={() => setSelectedMonth((m) => shiftYM(m, 1))} style={styles.stepBtn}>
              <Text style={styles.stepBtnTxt}>▶</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* HR DAILY FORM */}
      {isHr && (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <TouchableOpacity
                onPress={() => {
                  const next = shiftYMD(selectedDate, -1);
                  setSelectedDate(next);
                  setSelectedMonth(next.slice(0, 7));
                }}
                style={styles.stepBtn}
              >
                <Text style={styles.stepBtnTxt}>◀</Text>
              </TouchableOpacity>
              <Text style={styles.datePill}>{selectedDate}</Text>
              <TouchableOpacity
                disabled={selectedDate >= getTodayYMD(0)}
                onPress={() => {
                  const next = shiftYMD(selectedDate, 1);
                  if (next <= getTodayYMD(0)) {
                    setSelectedDate(next);
                    setSelectedMonth(next.slice(0, 7));
                  }
                }}
                style={[styles.stepBtn, selectedDate >= getTodayYMD(0) && { opacity: 0.4 }]}
              >
                <Text style={styles.stepBtnTxt}>▶</Text>
              </TouchableOpacity>
            </View>
            <View style={[styles.badge, { backgroundColor: alreadySubmitted ? '#dcfce7' : '#fef3c7' }]}>
              <Text style={{ fontSize: 10.5, fontWeight: '800', color: alreadySubmitted ? '#166534' : '#92400e' }}>
                {alreadySubmitted ? '✅ Submitted' : '⏳ Auto Draft'}
              </Text>
            </View>
          </View>

          <Text style={styles.sectionHeading}>📞 Lead, Call & Application Funnel</Text>
          <View style={styles.grid}>
            {METRICS.filter((m) => m.group === 'funnel').map((m) => (
              <View key={m.key} style={[styles.inputBox, { backgroundColor: m.bg }]}>
                <Text style={[styles.inputLbl, { color: m.color }]}>{m.label}</Text>
                <TextInput
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#94a3b8"
                  value={form[m.key]}
                  onFocus={() => {
                    if (form[m.key] === '0') setForm((p) => ({ ...p, [m.key]: '' }));
                  }}
                  onBlur={() => {
                    if (String(form[m.key] || '').trim() === '') setForm((p) => ({ ...p, [m.key]: '0' }));
                  }}
                  onChangeText={(txt) => setForm((p) => ({ ...p, [m.key]: txt.replace(/[^0-9]/g, '').replace(/^0+(\d)/, '$1') }))}
                  style={styles.input}
                />
              </View>
            ))}
          </View>

          <Text style={styles.sectionHeading}>🏆 Today Closers, Document Submitted & Schedules</Text>
          <View style={styles.grid}>
            {METRICS.filter((m) => m.group === 'outcome').map((m) => (
              <View key={m.key} style={[styles.inputBox, { backgroundColor: m.bg }]}>
                <Text style={[styles.inputLbl, { color: m.color }]}>{m.label}</Text>
                <TextInput
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#94a3b8"
                  value={form[m.key]}
                  onFocus={() => {
                    if (form[m.key] === '0') setForm((p) => ({ ...p, [m.key]: '' }));
                  }}
                  onBlur={() => {
                    if (String(form[m.key] || '').trim() === '') setForm((p) => ({ ...p, [m.key]: '0' }));
                  }}
                  onChangeText={(txt) => setForm((p) => ({ ...p, [m.key]: txt.replace(/[^0-9]/g, '').replace(/^0+(\d)/, '$1') }))}
                  style={styles.input}
                />
              </View>
            ))}
          </View>

          <TextInput
            placeholder="Optional notes / remarks..."
            value={form.notes}
            onChangeText={(txt) => setForm((p) => ({ ...p, notes: txt }))}
            style={styles.notesInput}
          />

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#86efac', flex: 0.45 }]}
              onPress={() =>
                Share.share({
                  message: formatWhatsApp({
                    date: selectedDate,
                    hrName: currentUser.name,
                    branch: currentUser.branch,
                    ...form,
                  }),
                })
              }
            >
              <Text style={{ color: '#15803d', fontWeight: '800', fontSize: 12 }}>📋 WhatsApp</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={saving}
              style={[styles.actionBtn, { backgroundColor: '#2563eb', flex: 0.55 }]}
              onPress={handleSaveReport}
            >
              <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12.5 }}>
                {saving ? 'Saving...' : alreadySubmitted ? 'Update Report' : 'Submit Report'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ADMIN VIEW TOGGLE & FILTERS */}
      {!isHr && (
        <View style={styles.card}>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
            <TouchableOpacity
              onPress={() => setViewMode('daily')}
              style={[styles.pillTab, viewMode === 'daily' && styles.pillTabActive]}
            >
              <Text style={[styles.pillTabTxt, viewMode === 'daily' && { color: '#fff' }]}>
                📆 Daily / Range
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setViewMode('month_summary')}
              style={[styles.pillTab, viewMode === 'month_summary' && styles.pillTabActive]}
            >
              <Text style={[styles.pillTabTxt, viewMode === 'month_summary' && { color: '#fff' }]}>
                📊 Month Summary
              </Text>
            </TouchableOpacity>
          </View>

          {viewMode === 'daily' && (
            <TouchableOpacity
              onPress={() => setCalendarVisible(true)}
              style={styles.calendarTriggerBtn}
              activeOpacity={0.75}
            >
              <Text style={styles.calendarTriggerText}>
                📅{' '}
                {dateMode === 'range' && rangeStart && rangeEnd
                  ? `${formatShortDate(rangeStart)} → ${formatShortDate(rangeEnd)}`
                  : `${formatShortDate(selectedDate)}${selectedDate === getTodayYMD(0) ? ' (Today)' : ''}`}
              </Text>
              <View style={styles.calendarTriggerBadge}>
                <Text style={styles.calendarTriggerBadgeTxt}>Select Date / Range ▾</Text>
              </View>
            </TouchableOpacity>
          )}

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {BRANCH_FILTERS.map((b) => (
                <TouchableOpacity
                  key={b.key}
                  onPress={() => setBranchFilter(b.key)}
                  style={[styles.branchChip, branchFilter === b.key && styles.branchChipActive]}
                >
                  <Text style={[styles.branchChipTxt, branchFilter === b.key && { color: '#fff' }]}>{b.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>
      )}

      {/* TOTAL COUNTS KPI GRID (Collapsible) */}
      <View style={styles.card}>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => setTotalCountsOpen((prev) => !prev)}
          style={styles.totalHeaderRow}
        >
          <Text style={[styles.sectionHeading, { marginTop: 0, marginBottom: 0, flex: 1 }]}>
            📈 Total Counts ({viewMode === 'daily' && !isHr
              ? (dateMode === 'range' && rangeStart && rangeEnd ? `${formatShortDate(rangeStart)} - ${formatShortDate(rangeEnd)}` : selectedDate)
              : selectedMonth}) • {totals.reportCount || reports.length} Report(s)
          </Text>
          <View style={styles.collapseToggleBtn}>
            <Text style={styles.collapseToggleTxt}>{totalCountsOpen ? '^' : '⌄'}</Text>
          </View>
        </TouchableOpacity>
        {totalCountsOpen && (
          <View style={[styles.grid, { marginTop: 10 }]}>
            {METRICS.map((m) => (
              <View key={m.key} style={[styles.kpiBox, { backgroundColor: m.bg }]}>
                <Text style={[styles.kpiLbl, { color: m.color }]}>{m.label}</Text>
                <Text style={styles.kpiVal}>{Number(totals[m.key] || 0)}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* CONTENT LIST */}
      {loading ? (
        <ActivityIndicator size="large" color="#2563eb" style={{ marginTop: 20 }} />
      ) : !isHr && viewMode === 'month_summary' ? (
        <View style={{ gap: 10 }}>
          {hrSummary.length === 0 ? (
            <Text style={styles.emptyTxt}>No HR reports found for {selectedMonth}.</Text>
          ) : (
            hrSummary.map((h, idx) => (
              <View key={h.hrId || idx} style={styles.card}>
                <Text style={styles.reportCardName}>#{idx + 1} • {h.hrName}</Text>
                <Text style={styles.reportCardMeta}>
                  📍 {h.branch || 'Branch'} • {h.daysSubmitted || 0} day(s)
                </Text>
                <View style={styles.metricGrid3Col}>
                  {METRICS.map((m) => (
                    <View key={m.key} style={[styles.metricBox3Col, { backgroundColor: m.bg, borderColor: `${m.color}33` }]}>
                      <Text style={[styles.metricBoxLbl, { color: m.color }]} numberOfLines={1} adjustsFontSizeToFit>
                        {m.short}
                      </Text>
                      <Text style={styles.metricBoxVal}>{Number(h[m.key] || 0)}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ))
          )}
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {reports.length === 0 ? (
            <Text style={styles.emptyTxt}>No daily reports submitted for this period.</Text>
          ) : (
            reports.map((r, idx) => (
              <View key={r.id || idx} style={styles.card}>
                <Text style={styles.reportCardName}>
                  {isHr ? `#${idx + 1} • ${r.date}` : `#${idx + 1} • ${r.hrName}`}
                </Text>
                <Text style={styles.reportCardMeta}>
                  📅 {r.date} {r.branch ? `• 📍 ${r.branch}` : ''}
                </Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, marginBottom: 10 }}>
                  <TouchableOpacity
                    onPress={() => Share.share({ message: formatWhatsApp(r) })}
                    style={styles.shareOutlineBtn}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.shareOutlineTxt}>📋 Share / Copy</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.metricGrid3Col}>
                  {METRICS.map((m) => (
                    <View key={m.key} style={[styles.metricBox3Col, { backgroundColor: m.bg, borderColor: `${m.color}33` }]}>
                      <Text style={[styles.metricBoxLbl, { color: m.color }]} numberOfLines={1} adjustsFontSizeToFit>
                        {m.short}
                      </Text>
                      <Text style={styles.metricBoxVal}>{Number(r[m.key] || 0)}</Text>
                    </View>
                  ))}
                </View>
                {r.notes ? <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 8 }}>📝 {r.notes}</Text> : null}
              </View>
            ))
          )}
        </View>
      )}
      {/* CALENDAR MODAL FOR ADMIN / TL */}
      {!isHr && (
        <CalendarRangeModal
          visible={calendarVisible}
          onClose={() => setCalendarVisible(false)}
          mode={dateMode}
          selectedDate={selectedDate}
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          dateCounts={calendarDateCounts}
          onMonthChange={fetchCalendarCounts}
          subtitle="Filter HR reports by specific day or range"
          itemLabel="HR Report(s)"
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
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9' },
  content: { padding: 12, paddingBottom: 40, gap: 12 },
  topCard: { backgroundColor: '#ffffff', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  card: { backgroundColor: '#ffffff', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  title: { fontSize: 15.5, fontWeight: '800', color: '#0f172a' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  monthRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, flexWrap: 'wrap' },
  monthLabel: { fontSize: 12.5, fontWeight: '800', color: '#0f172a', paddingHorizontal: 4 },
  stepBtn: { backgroundColor: '#f1f5f9', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: '#cbd5e1' },
  stepBtnTxt: { fontSize: 12, fontWeight: '800', color: '#334155' },
  exportBtn: { marginLeft: 'auto', backgroundColor: '#059669', borderRadius: 8, paddingHorizontal: 11, paddingVertical: 6 },
  exportBtnTxt: { color: '#ffffff', fontSize: 11.5, fontWeight: '800' },
  datePill: { fontSize: 12.5, fontWeight: '800', color: '#1e293b' },
  calendarTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 8,
    gap: 8,
  },
  calendarTriggerText: { fontSize: 12.5, fontWeight: '800', color: '#0f172a', flex: 1 },
  calendarTriggerBadge: { backgroundColor: '#eff6ff', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4, borderWidth: 1, borderColor: '#bfdbfe' },
  calendarTriggerBadgeTxt: { fontSize: 11, fontWeight: '800', color: '#1d4ed8' },
  badge: { borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  sectionHeading: { fontSize: 12, fontWeight: '800', color: '#334155', marginTop: 10, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  inputBox: { width: '48%', flexGrow: 1, borderRadius: 10, padding: 8, borderWidth: 1, borderColor: '#e2e8f0' },
  inputLbl: { fontSize: 10.5, fontWeight: '800', marginBottom: 4 },
  input: { backgroundColor: '#ffffff', borderRadius: 6, borderWidth: 1, borderColor: '#cbd5e1', paddingHorizontal: 8, paddingVertical: 4, fontSize: 14, fontWeight: '800', color: '#0f172a' },
  notesInput: { marginTop: 10, backgroundColor: '#f8fafc', borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1', paddingHorizontal: 10, paddingVertical: 7, fontSize: 12.5 },
  actionBtn: { borderRadius: 10, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
  pillTab: { flex: 1, backgroundColor: '#f1f5f9', borderRadius: 8, paddingVertical: 7, alignItems: 'center' },
  pillTabActive: { backgroundColor: '#2563eb' },
  pillTabTxt: { fontSize: 12, fontWeight: '800', color: '#475569' },
  branchChip: { backgroundColor: '#f1f5f9', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: '#cbd5e1' },
  branchChipActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  branchChipTxt: { fontSize: 11, fontWeight: '700', color: '#475569' },
  kpiBox: { width: '48%', flexGrow: 1, borderRadius: 10, padding: 9, borderWidth: 1, borderColor: '#e2e8f0' },
  kpiLbl: { fontSize: 10.5, fontWeight: '800' },
  kpiVal: { fontSize: 17, fontWeight: '900', color: '#0f172a', marginTop: 2 },
  miniPill: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  totalHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  collapseToggleBtn: { width: 28, height: 28, borderRadius: 8, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center', justifyContent: 'center' },
  collapseToggleTxt: { fontSize: 14, fontWeight: '900', color: '#334155', lineHeight: 16 },
  reportCardName: { fontSize: 15, fontWeight: '900', color: '#0f172a' },
  reportCardMeta: { fontSize: 11.5, fontWeight: '600', color: '#64748b', marginTop: 3 },
  shareOutlineBtn: { backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#86efac', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, alignSelf: 'flex-start' },
  shareOutlineTxt: { fontSize: 11.5, fontWeight: '800', color: '#15803d' },
  metricGrid3Col: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8, marginTop: 6 },
  metricBox3Col: { width: '31.5%', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 8, borderWidth: 1 },
  metricBoxLbl: { fontSize: 10.5, fontWeight: '800', marginBottom: 3 },
  metricBoxVal: { fontSize: 17, fontWeight: '900', color: '#0f172a' },
  emptyTxt: { textAlign: 'center', color: '#64748b', fontSize: 12.5, paddingVertical: 18 },
});
