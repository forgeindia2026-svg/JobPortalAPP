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
} from 'react-native';
import apiClient from '../../services/api';
import { ACTIVE_API_URL } from '../../constants/config';

const DESIGNATIONS = [
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Developer',
  'Mobile App Developer',
  'UI/UX Designer',
  'QA / Tester',
  'DevOps Engineer',
  'IT Support',
];
const BRANCHES = ['Krishnagiri', 'Bengaluru', 'Tirupattur', 'Work From Home'];

const getCurrentMonthIst = () => {
  const ist = new Date(Date.now() + 330 * 60 * 1000);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}`;
};

const getIstYmdOffset = (baseYmd = '', offsetDays = 0) => {
  let baseMs;
  if (baseYmd && /^\d{4}-\d{2}-\d{2}$/.test(baseYmd)) {
    const [y, m, d] = baseYmd.split('-').map(Number);
    baseMs = Date.UTC(y, m - 1, d);
  } else {
    const istNow = new Date(Date.now() + 330 * 60 * 1000);
    baseMs = Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate());
  }
  const shifted = new Date(baseMs + offsetDays * 86400000);
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}-${String(shifted.getUTCDate()).padStart(2, '0')}`;
};

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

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

export default function ItTeamAdminScreen({ currentUser, userRole = 'admin', branch = '' }) {
  const isBranchManager = userRole === 'branch_manager';
  const lockedBranch = isBranchManager ? normalizeBranch(branch || currentUser?.branch || '') : '';

  const [subTab, setSubTab] = useState('reports'); // 'reports' | 'members'
  const [selectedMonth] = useState(getCurrentMonthIst());
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'today' | 'yesterday' | 'last7' | 'thisMonth' | 'custom'
  const [customDate, setCustomDate] = useState(''); // 'YYYY-MM-DD'
  const [selectedEmployee, setSelectedEmployee] = useState('all'); // 'all' | userId/name key
  const [employeePickerVisible, setEmployeePickerVisible] = useState(false);
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState('');
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [calendarViewDate, setCalendarViewDate] = useState(() => new Date());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [reportsData, setReportsData] = useState({ reports: [], stats: {} });
  const [members, setMembers] = useState([]);

  const [memberModal, setMemberModal] = useState(null);
  const [reviewModal, setReviewModal] = useState(null);
  const [previewImg, setPreviewImg] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const bQuery = lockedBranch ? `&branch=${encodeURIComponent(lockedBranch)}` : '';
      const [repRes, memRes] = await Promise.all([
        apiClient.get(`/api/it-team/reports?month=all${bQuery}`).catch(() => ({ data: {} })),
        apiClient.get(`/api/it-team/members${lockedBranch ? `?branch=${encodeURIComponent(lockedBranch)}` : ''}`).catch(() => ({ data: [] })),
      ]);
      setReportsData(repRes?.data || { reports: [], stats: {} });
      setMembers(Array.isArray(memRes?.data) ? memRes.data : []);
    } catch (err) {
      console.log('IT Admin load error:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [lockedBranch]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  const handleSaveMember = async () => {
    if (!memberModal?.name || !memberModal?.email || (!memberModal?.id && !memberModal?.password)) {
      Alert.alert('Validation', 'Name, Email, and Password are required.');
      return;
    }
    setSaving(true);
    try {
      if (memberModal.id) {
        await apiClient.put(`/api/it-team/members/${memberModal.id}`, memberModal);
      } else {
        await apiClient.post('/api/it-team/members', memberModal);
      }
      setMemberModal(null);
      Alert.alert('Saved ✅', 'IT Team account saved!');
      await loadData();
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMember = (m) => {
    Alert.alert('Delete Account', `Remove ${m.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/api/it-team/members/${m.id || m._id}`);
            await loadData();
          } catch (err) {
            Alert.alert('Error', err.message);
          }
        },
      },
    ]);
  };

  const handleSaveReview = async () => {
    if (!reviewModal) return;
    setSaving(true);
    try {
      await apiClient.put(`/api/it-team/reports/${reviewModal.id || reviewModal._id}`, {
        reviewStatus: reviewModal.reviewStatus,
        adminFeedback: reviewModal.adminFeedback,
        reviewedBy: currentUser?.name || userRole,
      });
      setReviewModal(null);
      Alert.alert('Saved', 'Report review updated!');
      await loadData();
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const todayYmd = useMemo(
    () => reportsData.todayDate || getIstYmdOffset('', 0),
    [reportsData.todayDate]
  );
  const yesterdayYmd = useMemo(() => getIstYmdOffset(todayYmd, -1), [todayYmd]);
  const last7StartYmd = useMemo(() => getIstYmdOffset(todayYmd, -6), [todayYmd]);
  const thisMonthPrefix = useMemo(() => todayYmd.slice(0, 7), [todayYmd]);

  const getReportEmployeeKey = (r) => {
    const uid = String(r?.itUserId || '').trim();
    if (uid) return `id:${uid}`;
    return `name:${String(r?.itUserName || '').trim().toLowerCase()}`;
  };

  const doesReportMatchEmployee = useCallback(
    (r) => {
      if (selectedEmployee === 'all') return true;
      if (selectedEmployee.startsWith('id:')) {
        const targetId = selectedEmployee.slice(3);
        if (String(r?.itUserId || '').trim() === targetId) return true;
        const memberObj = (members || []).find((m) => String(m.id || m._id || '').trim() === targetId);
        if (memberObj && String(r?.itUserName || '').trim().toLowerCase() === String(memberObj.name || '').trim().toLowerCase()) {
          return true;
        }
        return false;
      }
      return getReportEmployeeKey(r) === selectedEmployee;
    },
    [selectedEmployee, members]
  );

  const doesReportMatchDate = useCallback(
    (r) => {
      const rDate = String(r?.date || '').trim() || String(r?.createdAt || '').slice(0, 10);
      if (dateFilter === 'today') return rDate === todayYmd;
      if (dateFilter === 'yesterday') return rDate === yesterdayYmd;
      if (dateFilter === 'last7') return Boolean(rDate) && rDate >= last7StartYmd && rDate <= todayYmd;
      if (dateFilter === 'thisMonth') return rDate.startsWith(thisMonthPrefix);
      if (dateFilter === 'custom' && customDate) return rDate === customDate;
      return true;
    },
    [dateFilter, todayYmd, yesterdayYmd, last7StartYmd, thisMonthPrefix, customDate]
  );

  const reportCountsByDate = useMemo(() => {
    const map = {};
    (reportsData.reports || []).forEach((r) => {
      if (!doesReportMatchEmployee(r)) return;
      const d = String(r?.date || '').trim() || String(r?.createdAt || '').slice(0, 10);
      if (d) map[d] = (map[d] || 0) + 1;
    });
    return map;
  }, [reportsData.reports, doesReportMatchEmployee]);

  const dateFilterCounts = useMemo(() => {
    const counts = { all: 0, today: 0, yesterday: 0, last7: 0, thisMonth: 0, custom: 0 };
    (reportsData.reports || []).forEach((r) => {
      if (!doesReportMatchEmployee(r)) return;
      const rDate = String(r?.date || '').trim() || String(r?.createdAt || '').slice(0, 10);
      counts.all += 1;
      if (rDate === todayYmd) counts.today += 1;
      if (rDate === yesterdayYmd) counts.yesterday += 1;
      if (rDate && rDate >= last7StartYmd && rDate <= todayYmd) counts.last7 += 1;
      if (rDate.startsWith(thisMonthPrefix)) counts.thisMonth += 1;
      if (customDate && rDate === customDate) counts.custom += 1;
    });
    return counts;
  }, [reportsData.reports, doesReportMatchEmployee, todayYmd, yesterdayYmd, last7StartYmd, thisMonthPrefix, customDate]);

  const employeeOptions = useMemo(() => {
    const byKey = new Map();
    (members || []).forEach((m) => {
      const uid = String(m.id || m._id || '').trim();
      const key = uid ? `id:${uid}` : `name:${String(m.name || '').trim().toLowerCase()}`;
      if (!byKey.has(key)) {
        byKey.set(key, {
          key,
          name: m.name || 'IT Member',
          sub: m.designation || m.branch || '',
          count: 0,
        });
      }
    });
    (reportsData.reports || []).forEach((r) => {
      const key = getReportEmployeeKey(r);
      if (!byKey.has(key)) {
        byKey.set(key, {
          key,
          name: r.itUserName || 'IT Member',
          sub: r.designation || r.branch || '',
          count: 0,
        });
      }
      if (doesReportMatchDate(r)) {
        const entry = byKey.get(key);
        entry.count += 1;
      }
    });
    return Array.from(byKey.values()).sort((a, b) => (b.count - a.count) || String(a.name).localeCompare(String(b.name)));
  }, [members, reportsData.reports, doesReportMatchDate]);

  const selectedEmployeeLabel = useMemo(() => {
    if (selectedEmployee === 'all') return 'All Employees';
    const found = employeeOptions.find((e) => e.key === selectedEmployee);
    return found ? found.name : 'Selected';
  }, [selectedEmployee, employeeOptions]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (reportsData.reports || []).filter((r) => {
      if (!doesReportMatchDate(r)) return false;
      if (!doesReportMatchEmployee(r)) return false;
      if (!q) return true;
      return (
        String(r.itUserName || '').toLowerCase().includes(q) ||
        String(r.projectName || '').toLowerCase().includes(q) ||
        String(r.tasksCompleted || '').toLowerCase().includes(q) ||
        String(r.branch || '').toLowerCase().includes(q)
      );
    });
  }, [reportsData.reports, searchQuery, doesReportMatchDate, doesReportMatchEmployee]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (members || []).filter((m) => {
      const mKey = String(m.id || m._id || '').trim()
        ? `id:${String(m.id || m._id || '').trim()}`
        : `name:${String(m.name || '').trim().toLowerCase()}`;
      if (selectedEmployee !== 'all' && mKey !== selectedEmployee) return false;
      if (!q) return true;
      return (
        String(m.name || '').toLowerCase().includes(q) ||
        String(m.designation || '').toLowerCase().includes(q) ||
        String(m.email || '').toLowerCase().includes(q)
      );
    });
  }, [members, searchQuery, selectedEmployee]);

  const renderCalendarDays = () => {
    const year = calendarViewDate.getFullYear();
    const month = calendarViewDate.getMonth();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const cells = [];
    for (let i = 0; i < firstDayIndex; i++) {
      cells.push(<View key={`empty-${i}`} style={styles.dayCellEmpty} />);
    }
    for (let d = 1; d <= totalDays; d++) {
      const ymd = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const count = reportCountsByDate[ymd] || 0;
      const isSelected = dateFilter === 'custom' && customDate === ymd;
      const isTodayCell = ymd === todayYmd;
      cells.push(
        <TouchableOpacity
          key={ymd}
          style={[styles.dayCell, isTodayCell && styles.dayCellToday, isSelected && styles.dayCellSelected]}
          onPress={() => {
            setCustomDate(ymd);
            setDateFilter('custom');
            setCalendarVisible(false);
          }}
          activeOpacity={0.7}
        >
          <Text style={[styles.dayCellText, isTodayCell && { color: '#1d4ed8' }, isSelected && { color: '#fff' }]}>
            {d}
          </Text>
          {count > 0 ? (
            <View style={[styles.dayBadge, isSelected && { backgroundColor: '#fff' }]}>
              <Text style={[styles.dayBadgeText, isSelected && { color: '#1d4ed8' }]}>{count}</Text>
            </View>
          ) : null}
        </TouchableOpacity>
      );
    }
    return cells;
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}
    >
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>👨‍💻 IT Team & Daily Reports</Text>
          <Text style={styles.sub}>{lockedBranch || 'All Branches'} • {selectedMonth}</Text>
        </View>
        <TouchableOpacity
          onPress={() => setMemberModal({
            name: '',
            email: '',
            mobile: '',
            password: '',
            designation: 'Full Stack Developer',
            branch: lockedBranch || 'Krishnagiri',
            baseSalary: '',
          })}
          style={styles.addBtn}
        >
          <Text style={styles.addBtnText}>+ Add IT</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.switchRow}>
        <TouchableOpacity onPress={() => setSubTab('reports')} style={[styles.switchBtn, subTab === 'reports' && styles.switchBtnActive]}>
          <Text style={[styles.switchText, subTab === 'reports' && styles.switchTextActive]}>📝 Daily Reports ({filteredReports.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setSubTab('members')} style={[styles.switchBtn, subTab === 'members' && styles.switchBtnActive]}>
          <Text style={[styles.switchText, subTab === 'members' && styles.switchTextActive]}>👨‍💻 Accounts ({filteredMembers.length})</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.kpiRow}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            setDateFilter('all');
            setSelectedEmployee('all');
            setCustomDate('');
          }}
          style={[styles.kpiBox, { backgroundColor: '#fff' }, dateFilter === 'all' && selectedEmployee === 'all' && { borderColor: '#2563eb' }]}
        >
          <Text style={styles.kpiVal}>{reportsData.stats?.totalItMembers || members.length}</Text>
          <Text style={styles.kpiLbl}>IT Staff</Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            setSubTab('reports');
            setDateFilter('today');
          }}
          style={[styles.kpiBox, { backgroundColor: '#ecfdf5' }, dateFilter === 'today' && { borderColor: '#059669', borderWidth: 1.5 }]}
        >
          <Text style={styles.kpiVal}>{reportsData.stats?.submittedTodayCount || 0}</Text>
          <Text style={styles.kpiLbl}>Today In</Text>
        </TouchableOpacity>
        <View style={[styles.kpiBox, { backgroundColor: '#fffbeb' }]}>
          <Text style={styles.kpiVal}>{reportsData.stats?.pendingTodayCount || 0}</Text>
          <Text style={styles.kpiLbl}>Pending</Text>
        </View>
      </View>

      {subTab === 'reports' && (
        <>
          {/* Quick Date Filter Pills (All, Today, Yesterday, Last 7D, This Month, Custom) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterPillsRow}
          >
            <TouchableOpacity
              style={[styles.datePill, dateFilter === 'all' && styles.datePillActive]}
              onPress={() => setDateFilter('all')}
              activeOpacity={0.75}
            >
              <Text style={[styles.datePillText, dateFilter === 'all' && styles.datePillTextActive]}>
                All ({dateFilterCounts.all})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.datePill, dateFilter === 'today' && styles.datePillActiveGreen]}
              onPress={() => setDateFilter('today')}
              activeOpacity={0.75}
            >
              <Text style={[styles.datePillText, dateFilter === 'today' && styles.datePillTextActive]}>
                Today ({dateFilterCounts.today})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.datePill, dateFilter === 'yesterday' && styles.datePillActiveAmber]}
              onPress={() => setDateFilter('yesterday')}
              activeOpacity={0.75}
            >
              <Text style={[styles.datePillText, dateFilter === 'yesterday' && styles.datePillTextActive]}>
                Yesterday ({dateFilterCounts.yesterday})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.datePill, dateFilter === 'last7' && styles.datePillActive]}
              onPress={() => setDateFilter('last7')}
              activeOpacity={0.75}
            >
              <Text style={[styles.datePillText, dateFilter === 'last7' && styles.datePillTextActive]}>
                Last 7D ({dateFilterCounts.last7})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.datePill, dateFilter === 'thisMonth' && styles.datePillActive]}
              onPress={() => setDateFilter('thisMonth')}
              activeOpacity={0.75}
            >
              <Text style={[styles.datePillText, dateFilter === 'thisMonth' && styles.datePillTextActive]}>
                This Month ({dateFilterCounts.thisMonth})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.datePill, dateFilter === 'custom' && styles.datePillActive]}
              onPress={() => setCalendarVisible(true)}
              activeOpacity={0.75}
            >
              <Text style={[styles.datePillText, dateFilter === 'custom' && styles.datePillTextActive]}>
                📅 {dateFilter === 'custom' && customDate ? `${customDate} (${dateFilterCounts.custom})` : 'Pick Date'}
              </Text>
            </TouchableOpacity>
          </ScrollView>

          {/* Employee Name Quick Filter Dropdown + Clear */}
          <View style={styles.empFilterRow}>
            <TouchableOpacity
              style={[styles.empPickerBtn, selectedEmployee !== 'all' && styles.empPickerBtnActive]}
              onPress={() => {
                setEmployeeSearchQuery('');
                setEmployeePickerVisible(true);
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.empPickerText, selectedEmployee !== 'all' && { color: '#1d4ed8' }]} numberOfLines={1}>
                👤 Employee: {selectedEmployeeLabel}
              </Text>
              <Text style={[styles.empPickerChevron, selectedEmployee !== 'all' && { color: '#1d4ed8' }]}>▾</Text>
            </TouchableOpacity>
            {selectedEmployee !== 'all' ? (
              <TouchableOpacity
                onPress={() => setSelectedEmployee('all')}
                style={styles.clearEmpBtn}
                activeOpacity={0.8}
              >
                <Text style={styles.clearEmpText}>✕ All</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Horizontal Quick Employee Name Chips */}
          {employeeOptions.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.empChipsRow}
            >
              <TouchableOpacity
                style={[styles.empChip, selectedEmployee === 'all' && styles.empChipActive]}
                onPress={() => setSelectedEmployee('all')}
                activeOpacity={0.75}
              >
                <Text style={[styles.empChipText, selectedEmployee === 'all' && styles.empChipTextActive]}>
                  All Staff ({employeeOptions.length})
                </Text>
              </TouchableOpacity>
              {employeeOptions.map((emp) => {
                const active = selectedEmployee === emp.key;
                return (
                  <TouchableOpacity
                    key={emp.key}
                    style={[styles.empChip, active && styles.empChipActive]}
                    onPress={() => setSelectedEmployee(emp.key)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.empChipText, active && styles.empChipTextActive]}>
                      {emp.name} ({emp.count})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : null}
        </>
      )}

      <TextInput style={styles.searchInput} placeholder="Search member, project, tasks..." value={searchQuery} onChangeText={setSearchQuery} />

      {loading ? (
        <ActivityIndicator size="large" color="#2563eb" style={{ marginTop: 32 }} />
      ) : subTab === 'reports' ? (
        filteredReports.length === 0 ? (
          <Text style={styles.empty}>No IT daily reports found.</Text>
        ) : (
          filteredReports.map((r, i) => (
            <View key={r.id || i} style={styles.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.cardTitle}>#{i + 1} • {r.itUserName} ({r.date})</Text>
                <View style={{ backgroundColor: r.reviewStatus === 'Reviewed' ? '#dcfce7' : '#eff6ff', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: r.reviewStatus === 'Reviewed' ? '#15803d' : '#1d4ed8' }}>{r.reviewStatus || 'Submitted'}</Text>
                </View>
              </View>
              <Text style={styles.sub}>{r.projectName} • {r.taskStatus} • {r.branch}</Text>
              <Text style={{ fontSize: 13, color: '#1e293b', marginTop: 6 }}>{r.tasksCompleted}</Text>
              {r.adminFeedback ? <Text style={{ fontSize: 12, color: '#047857', fontWeight: '700', marginTop: 4 }}>Feedback: {r.adminFeedback}</Text> : null}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                {r.demoOrCommitLink ? (
                  <TouchableOpacity onPress={() => Linking.openURL(r.demoOrCommitLink)} style={styles.chipBtn}>
                    <Text style={styles.chipBtnText}>🔗 Link</Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity onPress={() => setReviewModal({ ...r, reviewStatus: r.reviewStatus || 'Reviewed', adminFeedback: r.adminFeedback || '' })} style={[styles.chipBtn, { backgroundColor: '#eff6ff' }]}>
                  <Text style={[styles.chipBtnText, { color: '#1d4ed8' }]}>✅ Review</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )
      ) : (
        filteredMembers.length === 0 ? (
          <Text style={styles.empty}>No IT Team accounts created yet. Tap "+ Add IT".</Text>
        ) : (
          filteredMembers.map((m, i) => (
            <View key={m.id || i} style={styles.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.cardTitle}>#{i + 1} • {m.name}</Text>
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#1d4ed8' }}>{m.referralCode || 'IT'}</Text>
              </View>
              <Text style={styles.sub}>{m.designation || 'Developer'} • {m.branch} • ₹{(Number(m.baseSalary) || 0).toLocaleString('en-IN')}</Text>
              <Text style={styles.sub}>{m.email} • {m.mobile}</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <TouchableOpacity onPress={() => setMemberModal({ ...m, password: '', baseSalary: String(m.baseSalary || '') })} style={styles.chipBtn}>
                  <Text style={styles.chipBtnText}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDeleteMember(m)} style={[styles.chipBtn, { backgroundColor: '#fef2f2' }]}>
                  <Text style={[styles.chipBtnText, { color: '#dc2626' }]}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )
      )}

      {/* Add / Edit IT Member Modal */}
      <Modal visible={Boolean(memberModal)} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalBox}>
            <Text style={styles.modalTitle}>{memberModal?.id ? 'Edit IT Member' : 'Add IT Member Account'}</Text>
            <TextInput style={styles.input} placeholder="Full Name *" value={memberModal?.name || ''} onChangeText={(v) => setMemberModal((p) => ({ ...p, name: v }))} />
            <TextInput style={styles.input} placeholder="Email *" keyboardType="email-address" value={memberModal?.email || ''} onChangeText={(v) => setMemberModal((p) => ({ ...p, email: v }))} />
            <TextInput style={styles.input} placeholder="Mobile" keyboardType="phone-pad" value={memberModal?.mobile || ''} onChangeText={(v) => setMemberModal((p) => ({ ...p, mobile: v }))} />
            <TextInput style={styles.input} placeholder={memberModal?.id ? 'New Password (optional)' : 'Password *'} secureTextEntry value={memberModal?.password || ''} onChangeText={(v) => setMemberModal((p) => ({ ...p, password: v }))} />
            <TextInput style={styles.input} placeholder="Monthly Base Salary (₹)" keyboardType="numeric" value={memberModal?.baseSalary || ''} onChangeText={(v) => setMemberModal((p) => ({ ...p, baseSalary: v }))} />
            <Text style={styles.lbl}>Designation</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              {DESIGNATIONS.map((d) => (
                <TouchableOpacity key={d} onPress={() => setMemberModal((p) => ({ ...p, designation: d }))} style={[styles.chip, memberModal?.designation === d && styles.chipActive]}>
                  <Text style={[styles.chipText, memberModal?.designation === d && styles.chipTextActive]}>{d}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {!lockedBranch && (
              <>
                <Text style={styles.lbl}>Branch</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                  {BRANCHES.map((b) => (
                    <TouchableOpacity key={b} onPress={() => setMemberModal((p) => ({ ...p, branch: b }))} style={[styles.chip, memberModal?.branch === b && styles.chipActive]}>
                      <Text style={[styles.chipText, memberModal?.branch === b && styles.chipTextActive]}>{b}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity onPress={() => setMemberModal(null)} style={[styles.modalBtn, { backgroundColor: '#e2e8f0' }]}>
                <Text style={{ fontWeight: '700', color: '#334155' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity disabled={saving} onPress={handleSaveMember} style={[styles.modalBtn, { backgroundColor: '#2563eb' }]}>
                <Text style={{ fontWeight: '800', color: '#fff' }}>{saving ? 'Saving...' : 'Save'}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Review Modal */}
      <Modal visible={Boolean(reviewModal)} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Review Report • {reviewModal?.itUserName}</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
              {['Reviewed', 'Needs Changes', 'Submitted'].map((st) => (
                <TouchableOpacity key={st} onPress={() => setReviewModal((p) => ({ ...p, reviewStatus: st }))} style={[styles.chip, reviewModal?.reviewStatus === st && styles.chipActive]}>
                  <Text style={[styles.chipText, reviewModal?.reviewStatus === st && styles.chipTextActive]}>{st}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput style={styles.input} placeholder="Admin feedback..." value={reviewModal?.adminFeedback || ''} onChangeText={(v) => setReviewModal((p) => ({ ...p, adminFeedback: v }))} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity onPress={() => setReviewModal(null)} style={[styles.modalBtn, { backgroundColor: '#e2e8f0' }]}>
                <Text style={{ fontWeight: '700', color: '#334155' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity disabled={saving} onPress={handleSaveReview} style={[styles.modalBtn, { backgroundColor: '#059669' }]}>
                <Text style={{ fontWeight: '800', color: '#fff' }}>Save Review</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(previewImg)} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { alignItems: 'center' }]}>
            {previewImg ? <Image source={{ uri: previewImg }} style={{ width: '100%', height: 320, resizeMode: 'contain' }} /> : null}
            <TouchableOpacity onPress={() => setPreviewImg('')} style={[styles.addBtn, { marginTop: 12 }]}>
              <Text style={styles.addBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Employee Name Picker Modal */}
      <Modal visible={employeePickerVisible} transparent animationType="fade" onRequestClose={() => setEmployeePickerVisible(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setEmployeePickerVisible(false)}>
          <View style={styles.modalBox} onStartShouldSetResponder={() => true}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <Text style={[styles.modalTitle, { marginBottom: 0 }]}>👤 Select Employee</Text>
              <TouchableOpacity onPress={() => setEmployeePickerVisible(false)}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: '#64748b' }}>✕</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.input}
              placeholder="Search employee name..."
              value={employeeSearchQuery}
              onChangeText={setEmployeeSearchQuery}
            />
            <ScrollView style={{ maxHeight: 340 }}>
              <TouchableOpacity
                style={[styles.empModalItem, selectedEmployee === 'all' && styles.empModalItemActive]}
                onPress={() => {
                  setSelectedEmployee('all');
                  setEmployeePickerVisible(false);
                }}
              >
                <Text style={[styles.empModalName, selectedEmployee === 'all' && { color: '#1d4ed8' }]}>All Employees</Text>
                <Text style={styles.empModalCount}>{(reportsData.reports || []).filter(doesReportMatchDate).length} Reports</Text>
              </TouchableOpacity>
              {employeeOptions
                .filter((e) => !employeeSearchQuery.trim() || e.name.toLowerCase().includes(employeeSearchQuery.trim().toLowerCase()))
                .map((emp) => {
                  const active = selectedEmployee === emp.key;
                  return (
                    <TouchableOpacity
                      key={emp.key}
                      style={[styles.empModalItem, active && styles.empModalItemActive]}
                      onPress={() => {
                        setSelectedEmployee(emp.key);
                        setEmployeePickerVisible(false);
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.empModalName, active && { color: '#1d4ed8' }]}>{emp.name}</Text>
                        {emp.sub ? <Text style={{ fontSize: 11, color: '#64748b' }}>{emp.sub}</Text> : null}
                      </View>
                      <View style={styles.empModalBadge}>
                        <Text style={styles.empModalBadgeText}>{emp.count}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Date Picker Calendar Modal */}
      <Modal visible={calendarVisible} transparent animationType="fade" onRequestClose={() => setCalendarVisible(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setCalendarVisible(false)}>
          <View style={styles.modalBox} onStartShouldSetResponder={() => true}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <Text style={[styles.modalTitle, { marginBottom: 0 }]}>📅 Select Report Date</Text>
              <TouchableOpacity onPress={() => setCalendarVisible(false)}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: '#64748b' }}>✕</Text>
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <TouchableOpacity
                onPress={() => setCalendarViewDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
                style={styles.calNavBtn}
              >
                <Text style={styles.calNavText}>◀</Text>
              </TouchableOpacity>
              <Text style={{ fontSize: 14, fontWeight: '800', color: '#0f172a' }}>
                {MONTH_NAMES[calendarViewDate.getMonth()]} {calendarViewDate.getFullYear()}
              </Text>
              <TouchableOpacity
                onPress={() => setCalendarViewDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
                style={styles.calNavBtn}
              >
                <Text style={styles.calNavText}>▶</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.calWeekRow}>
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((wd) => (
                <Text key={wd} style={styles.calWeekLbl}>{wd}</Text>
              ))}
            </View>
            <View style={styles.calGrid}>{renderCalendarDays()}</View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <TouchableOpacity
                onPress={() => {
                  setDateFilter('today');
                  setCustomDate('');
                  setCalendarVisible(false);
                }}
                style={[styles.modalBtn, { backgroundColor: '#ecfdf5' }]}
              >
                <Text style={{ fontWeight: '800', color: '#047857', fontSize: 12 }}>Today</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setDateFilter('yesterday');
                  setCustomDate('');
                  setCalendarVisible(false);
                }}
                style={[styles.modalBtn, { backgroundColor: '#fffbeb' }]}
              >
                <Text style={{ fontWeight: '800', color: '#b45309', fontSize: 12 }}>Yesterday</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setDateFilter('all');
                  setCustomDate('');
                  setCalendarVisible(false);
                }}
                style={[styles.modalBtn, { backgroundColor: '#f1f5f9' }]}
              >
                <Text style={{ fontWeight: '800', color: '#334155', fontSize: 12 }}>Show All</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 14, paddingBottom: 32 },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 10 },
  title: { fontSize: 18, fontWeight: '900', color: '#0f172a' },
  sub: { fontSize: 12, color: '#64748b' },
  addBtn: { backgroundColor: '#2563eb', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  addBtnText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  switchRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  switchBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center' },
  switchBtnActive: { backgroundColor: '#eff6ff', borderColor: '#2563eb' },
  switchText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  switchTextActive: { color: '#1d4ed8' },
  kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  kpiBox: { flex: 1, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  kpiVal: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  kpiLbl: { fontSize: 11, color: '#64748b', fontWeight: '700', marginTop: 2 },
  searchInput: { backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', paddingHorizontal: 12, paddingVertical: 9, marginBottom: 12 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  chipBtn: { backgroundColor: '#f1f5f9', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  chipBtnText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#cbd5e1' },
  chipActive: { backgroundColor: '#1e293b', borderColor: '#1e293b' },
  chipText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  chipTextActive: { color: '#fff' },
  empty: { textAlign: 'center', color: '#94a3b8', padding: 28 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 16 },
  modalBox: { backgroundColor: '#fff', borderRadius: 16, padding: 16 },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 12 },
  lbl: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, marginBottom: 10, fontSize: 14 },
  modalBtn: { flex: 1, paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
  filterPillsRow: { gap: 6, paddingBottom: 8 },
  datePill: { backgroundColor: '#fff', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: '#cbd5e1' },
  datePillActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  datePillActiveGreen: { backgroundColor: '#059669', borderColor: '#059669' },
  datePillActiveAmber: { backgroundColor: '#d97706', borderColor: '#d97706' },
  datePillText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  datePillTextActive: { color: '#fff' },
  empFilterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  empPickerBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 },
  empPickerBtnActive: { borderColor: '#2563eb', backgroundColor: '#eff6ff' },
  empPickerText: { flex: 1, fontSize: 12.5, fontWeight: '700', color: '#0f172a' },
  empPickerChevron: { fontSize: 13, fontWeight: '800', color: '#64748b', marginLeft: 6 },
  clearEmpBtn: { backgroundColor: '#fee2e2', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 9 },
  clearEmpText: { fontSize: 12, fontWeight: '800', color: '#dc2626' },
  empChipsRow: { gap: 6, paddingBottom: 10 },
  empChip: { backgroundColor: '#f1f5f9', borderRadius: 14, paddingHorizontal: 11, paddingVertical: 5, borderWidth: 1, borderColor: '#e2e8f0' },
  empChipActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  empChipText: { fontSize: 11.5, fontWeight: '700', color: '#334155' },
  empChipTextActive: { color: '#fff' },
  empModalItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  empModalItemActive: { backgroundColor: '#eff6ff' },
  empModalName: { fontSize: 13.5, fontWeight: '700', color: '#0f172a' },
  empModalCount: { fontSize: 12, fontWeight: '700', color: '#64748b' },
  empModalBadge: { backgroundColor: '#dbeafe', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  empModalBadgeText: { fontSize: 11.5, fontWeight: '800', color: '#1d4ed8' },
  calNavBtn: { backgroundColor: '#f1f5f9', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  calNavText: { fontSize: 13, fontWeight: '800', color: '#334155' },
  calWeekRow: { flexDirection: 'row', marginBottom: 4 },
  calWeekLbl: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', color: '#64748b' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCellEmpty: { width: '14.28%', height: 40 },
  dayCell: { width: '14.28%', height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  dayCellToday: { backgroundColor: '#eff6ff' },
  dayCellSelected: { backgroundColor: '#2563eb' },
  dayCellText: { fontSize: 12.5, fontWeight: '700', color: '#0f172a' },
  dayBadge: { backgroundColor: '#dbeafe', borderRadius: 6, paddingHorizontal: 4, marginTop: 1 },
  dayBadgeText: { fontSize: 9, fontWeight: '800', color: '#1d4ed8' },
});
