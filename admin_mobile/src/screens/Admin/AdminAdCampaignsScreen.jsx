import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
  RefreshControl,
  Dimensions
} from 'react-native';
import { theme } from '../../styles/theme';
import { apiClient } from '../../services/api';

const { width } = Dimensions.get('window');

const PERIOD_OPTIONS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last_7_days', label: 'Last 7 Days' },
  { id: 'this_month', label: 'This Month' },
  { id: 'all', label: 'All Time' }
];

const PLATFORMS = [
  'Meta (FB/Insta)',
  'Google Ads',
  'Instagram',
  'WhatsApp Ads',
  'LinkedIn',
  'Other'
];

export default function AdminAdCampaignsScreen({ currentUser }) {
  const [campaigns, setCampaigns] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [summary, setSummary] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [period, setPeriod] = useState('today');
  const [selectedBranch, setSelectedBranch] = useState('all');

  // Calendar Modal States (Matching Select Date / Range)
  const [calendarModalVisible, setCalendarModalVisible] = useState(false);
  const [calendarTab, setCalendarTab] = useState('single'); // 'single' | 'range'
  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const [selectedSingleDate, setSelectedSingleDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [rangeStartDate, setRangeStartDate] = useState(null);
  const [rangeEndDate, setRangeEndDate] = useState(null);
  const [customRangeApplied, setCustomRangeApplied] = useState(false);
  const [activeDateLabel, setActiveDateLabel] = useState('');
  const [dateCounts, setDateCounts] = useState({});

  // Modals
  const [logModalVisible, setLogModalVisible] = useState(false);
  const [suggestModalVisible, setSuggestModalVisible] = useState(false);

  // Log Form State
  const [formDate, setFormDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [formBranch, setFormBranch] = useState('Krishnagiri');
  const [formBankName, setFormBankName] = useState('');
  const [formJobTitle, setFormJobTitle] = useState('');
  const [formAccountName, setFormAccountName] = useState('Admin Meta Ads');
  const [formPlatform, setFormPlatform] = useState('Meta (FB/Insta)');
  const [formSpend, setFormSpend] = useState('');
  const [formTotalAmount, setFormTotalAmount] = useState('');
  const [formBalanceAmount, setFormBalanceAmount] = useState('');
  const [formLeads, setFormLeads] = useState('');
  const [formApps, setFormApps] = useState('');
  const [formConversions, setFormConversions] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Suggest Form State
  const [sugBranch, setSugBranch] = useState('All');
  const [sugBankName, setSugBankName] = useState('');
  const [sugJobTitle, setSugJobTitle] = useState('');
  const [sugBudget, setSugBudget] = useState('1500');
  const [sugLeads, setSugLeads] = useState('50');
  const [sugPriority, setSugPriority] = useState('High');
  const [sugReason, setSugReason] = useState('');

  // Fetch Meta Data (Companies & Jobs)
  useEffect(() => {
    apiClient.get('/api/companies').then(res => setCompanies(Array.isArray(res.data) ? res.data : [])).catch(() => {});
    apiClient.get('/api/jobs').then(res => setJobs(Array.isArray(res.data) ? res.data : [])).catch(() => {});
  }, []);

  const fetchDateCounts = useCallback(async () => {
    try {
      const res = await apiClient.get('/api/ads/date-counts', {
        params: selectedBranch !== 'all' ? { branch: selectedBranch } : {}
      });
      setDateCounts(res.data || {});
    } catch (e) {
      // ignore
    }
  }, [selectedBranch]);

  useEffect(() => {
    fetchDateCounts();
  }, [fetchDateCounts]);

  const fetchData = useCallback(async () => {
    try {
      const params = {};
      if (customRangeApplied && rangeStartDate) {
        params.startDate = rangeStartDate;
        params.endDate = rangeEndDate || rangeStartDate;
      } else if (period) {
        params.period = period;
      }
      if (selectedBranch !== 'all') params.branch = selectedBranch;

      const [adsRes, sumRes, sugRes] = await Promise.all([
        apiClient.get('/api/ads', { params }),
        apiClient.get('/api/ads/summary', { params }),
        apiClient.get('/api/ads/suggestions')
      ]);

      const rawAds = Array.isArray(adsRes.data) ? adsRes.data : [];
      let filteredAds = rawAds;
      if (customRangeApplied && rangeStartDate) {
        const start = rangeStartDate;
        const end = rangeEndDate || rangeStartDate;
        filteredAds = rawAds.filter(c => c.date >= start && c.date <= end);
      }
      setCampaigns(filteredAds);

      let sum = sumRes.data;
      if (customRangeApplied || (!sum || sum.totalCampaigns === 0 && filteredAds.length > 0)) {
        let tSpend = 0;
        let tLeads = 0;
        let tApps = 0;
        let tConv = 0;
        filteredAds.forEach(c => {
          tSpend += Number(c.adSpend || 0);
          tLeads += Number(c.leadsCount || 0);
          tApps += Number(c.applicationsCount || 0);
          tConv += Number(c.conversionsCount || 0);
        });
        const cpl = tLeads > 0 ? Number((tSpend / tLeads).toFixed(2)) : 0;
        const cpa = tApps > 0 ? Number((tSpend / tApps).toFixed(2)) : 0;
        sum = {
          totalCampaigns: filteredAds.length,
          totalSpend: tSpend,
          totalLeads: tLeads,
          totalApplications: tApps,
          totalConversions: tConv,
          avgCpl: cpl,
          avgCpa: cpa
        };
      }
      setSummary(sum || null);
      setSuggestions(Array.isArray(sugRes.data) ? sugRes.data : []);
    } catch (err) {
      console.warn('Error fetching ads mobile data:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [period, selectedBranch, customRangeApplied, rangeStartDate, rangeEndDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
    fetchDateCounts();
  };

  const handlePresetSelect = (id) => {
    setCustomRangeApplied(false);
    setRangeStartDate(null);
    setRangeEndDate(null);
    setActiveDateLabel('');
    setPeriod(id);
  };

  // Calendar Navigation & Helpers
  const prevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const monthTitle = `${monthNames[currentMonth.getMonth()]} ${currentMonth.getFullYear()}`;

  const getCalendarDays = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const days = [];
    for (let i = 0; i < firstDayIndex; i++) {
      days.push({ dayNumber: null, dateKey: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({ dayNumber: d, dateKey });
    }
    return days;
  };

  const isDaySelected = (dateKey) => {
    if (!dateKey) return false;
    if (calendarTab === 'single') {
      return selectedSingleDate === dateKey;
    }
    return rangeStartDate === dateKey || rangeEndDate === dateKey;
  };

  const isDayInRange = (dateKey) => {
    if (!dateKey || calendarTab !== 'range' || !rangeStartDate || !rangeEndDate) return false;
    return dateKey > rangeStartDate && dateKey < rangeEndDate;
  };

  const handleDayClick = (dateKey) => {
    if (!dateKey) return;
    if (calendarTab === 'single') {
      setSelectedSingleDate(dateKey);
    } else {
      if (!rangeStartDate || (rangeStartDate && rangeEndDate)) {
        setRangeStartDate(dateKey);
        setRangeEndDate(null);
      } else {
        if (dateKey < rangeStartDate) {
          setRangeStartDate(dateKey);
        } else {
          setRangeEndDate(dateKey);
        }
      }
    }
  };

  const applyCalendarSelection = () => {
    if (calendarTab === 'single') {
      if (!selectedSingleDate) return;
      setCustomRangeApplied(true);
      setRangeStartDate(selectedSingleDate);
      setRangeEndDate(selectedSingleDate);
      setPeriod('custom');
      const parts = selectedSingleDate.split('-');
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      setActiveDateLabel(d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }));
    } else {
      if (!rangeStartDate) return;
      setCustomRangeApplied(true);
      const end = rangeEndDate || rangeStartDate;
      setRangeEndDate(end);
      setPeriod('custom');
      const startParts = rangeStartDate.split('-');
      const endParts = end.split('-');
      const dStart = new Date(Number(startParts[0]), Number(startParts[1]) - 1, Number(startParts[2]));
      const dEnd = new Date(Number(endParts[0]), Number(endParts[1]) - 1, Number(endParts[2]));
      const startStr = dStart.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      const endStr = dEnd.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      setActiveDateLabel(startStr === endStr ? startStr : `${startStr} - ${endStr}`);
    }
    setCalendarModalVisible(false);
  };

  const applyPresetInModal = (presetId) => {
    const now = new Date();
    const formatYMD = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const todayStr = formatYMD(now);

    if (presetId === 'today') {
      setCalendarTab('single');
      setSelectedSingleDate(todayStr);
      setRangeStartDate(todayStr);
      setRangeEndDate(todayStr);
      setCurrentMonth(now);
    } else if (presetId === 'yesterday') {
      const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      const yStr = formatYMD(y);
      setCalendarTab('single');
      setSelectedSingleDate(yStr);
      setRangeStartDate(yStr);
      setRangeEndDate(yStr);
      setCurrentMonth(y);
    } else if (presetId === 'last_7_days') {
      const s = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      const sStr = formatYMD(s);
      setCalendarTab('range');
      setRangeStartDate(sStr);
      setRangeEndDate(todayStr);
      setCurrentMonth(now);
    } else if (presetId === 'this_month') {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      setCalendarTab('range');
      setRangeStartDate(formatYMD(first));
      setRangeEndDate(formatYMD(last));
      setCurrentMonth(now);
    }
  };

  const resetCalendarFilter = () => {
    setCustomRangeApplied(false);
    setRangeStartDate(null);
    setRangeEndDate(null);
    setActiveDateLabel('');
    setPeriod('today');
    setCalendarModalVisible(false);
  };

  const isHrUser = ['hr', 'wfh_hr', 'agent'].includes(String(currentUser?.role || '').toLowerCase());

  // Submit Log Ad
  const handleSaveAd = async () => {
    if (!formBankName || !formJobTitle || !formAccountName) {
      Alert.alert('Required Fields', 'Please fill in Bank Name, Job Title, and Ad Run by Name.');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.post('/api/ads', {
        date: formDate,
        branch: formBranch,
        bankName: formBankName,
        jobTitle: formJobTitle,
        accountName: formAccountName,
        platform: formPlatform,
        adSpend: isHrUser ? 0 : Number(formSpend || 0),
        totalAmount: isHrUser ? 0 : Number(formTotalAmount || 0),
        balanceAmount: isHrUser ? 0 : Number(formBalanceAmount || 0),
        leadsCount: Number(formLeads || 0),
        applicationsCount: Number(formApps || 0),
        conversionsCount: Number(formConversions || 0),
        status: 'Active',
        createdByName: currentUser?.name || 'Admin',
        createdByRole: currentUser?.role || 'admin'
      });

      setLogModalVisible(false);
      fetchData();
      Alert.alert('Success', 'Ad Campaign logged successfully!');
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to log ad campaign');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (camp, newStatus) => {
    if (!camp?.id || camp.status === newStatus) return;
    try {
      await apiClient.put(`/api/ads/${camp.id}`, {
        status: newStatus,
        updatedByRole: currentUser?.role || 'admin',
        updatedByName: currentUser?.name || 'User',
      });
      setCampaigns(prev =>
        prev.map(c => (c.id === camp.id ? { ...c, status: newStatus } : c))
      );
      Alert.alert('Status Updated', `${camp.bankName || 'Ad'} status changed to ${newStatus}`);
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to update status');
    }
  };

  // Submit Suggestion
  const handleSaveSuggestion = async () => {
    if (!sugBankName || !sugJobTitle) {
      Alert.alert('Required Fields', 'Please fill in Bank Name and Job Title.');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.post('/api/ads/suggestions', {
        targetBranch: sugBranch,
        bankName: sugBankName,
        jobTitle: sugJobTitle,
        recommendedBudget: Number(sugBudget || 1000),
        targetLeads: Number(sugLeads || 50),
        priority: sugPriority,
        reason: sugReason,
        suggestedBy: currentUser?.name || 'Admin'
      });

      setSuggestModalVisible(false);
      fetchData();
      Alert.alert('Success', 'Recommendation sent to Branch Managers!');
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to send suggestion');
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Campaign
  const handleDeleteAd = (id) => {
    Alert.alert(
      'Delete Campaign',
      'Are you sure you want to delete this ad record?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiClient.delete(`/api/ads/${id}`);
              fetchData();
            } catch (e) {
              Alert.alert('Error', 'Failed to delete');
            }
          }
        }
      ]
    );
  };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Action Bar */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          style={styles.suggestBtn}
          onPress={() => setSuggestModalVisible(true)}
          activeOpacity={0.8}
        >
          <Text style={styles.suggestBtnText}>✨ Suggest to Manager</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.logBtn}
          onPress={() => setLogModalVisible(true)}
          activeOpacity={0.8}
        >
          <Text style={styles.logBtnText}>+ Log Ad Run</Text>
        </TouchableOpacity>
      </View>

      {/* Period Filter Scroll */}
      <View style={styles.filterSection}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.periodScroll}>
          {PERIOD_OPTIONS.map((f) => {
            const active = !customRangeApplied && period === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                style={[styles.periodPill, active && styles.periodPillActive]}
                onPress={() => handlePresetSelect(f.id)}
              >
                <Text style={[styles.periodPillText, active && styles.periodPillTextActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}

          {/* Calendar Picker Trigger Pill */}
          <TouchableOpacity
            style={[styles.periodPill, styles.calendarTriggerPill, customRangeApplied && styles.periodPillActive]}
            onPress={() => {
              fetchDateCounts();
              setCalendarModalVisible(true);
            }}
          >
            <Text style={[styles.periodPillText, customRangeApplied && styles.periodPillTextActive]}>
              📅 {customRangeApplied && activeDateLabel ? activeDateLabel : 'Calendar'}
            </Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Branch Toggle */}
        <View style={styles.branchRow}>
          {['all', 'Krishnagiri', 'Bengaluru'].map((b) => {
            const active = selectedBranch === b;
            return (
              <TouchableOpacity
                key={b}
                style={[styles.branchTab, active && styles.branchTabActive]}
                onPress={() => setSelectedBranch(b)}
              >
                <Text style={[styles.branchTabText, active && styles.branchTabTextActive]}>
                  {b === 'all' ? '🏢 All Branches' : b}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* KPI Cards Carousel / Grid */}
      <View style={styles.kpiContainer}>
        <View style={styles.kpiRow}>
          <View style={[styles.kpiCard, { borderLeftColor: '#059669' }]}>
            <Text style={styles.kpiLabel}>Total Spend</Text>
            <Text style={[styles.kpiVal, { color: '#059669' }]}>
              ₹{summary ? Number(summary.totalSpend || 0).toLocaleString('en-IN') : 0}
            </Text>
          </View>

          <View style={[styles.kpiCard, { borderLeftColor: '#2563eb' }]}>
            <Text style={styles.kpiLabel}>Leads Gen.</Text>
            <Text style={[styles.kpiVal, { color: '#2563eb' }]}>
              {summary ? summary.totalLeads : 0}
            </Text>
          </View>

          <View style={[styles.kpiCard, { borderLeftColor: '#7c3aed' }]}>
            <Text style={styles.kpiLabel}>Applications</Text>
            <Text style={[styles.kpiVal, { color: '#7c3aed' }]}>
              {summary ? summary.totalApplications : 0}
            </Text>
          </View>
        </View>

        <View style={styles.kpiRow}>
          <View style={[styles.kpiCard, { borderLeftColor: '#d97706' }]}>
            <Text style={styles.kpiLabel}>Conversions</Text>
            <Text style={[styles.kpiVal, { color: '#d97706' }]}>
              {summary ? summary.totalConversions : 0}
            </Text>
          </View>

          <View style={[styles.kpiCard, { borderLeftColor: '#db2777' }]}>
            <Text style={styles.kpiLabel}>Avg. CPL</Text>
            <Text style={[styles.kpiVal, { color: '#db2777' }]}>
              ₹{summary ? summary.avgCpl : 0}
            </Text>
          </View>

          <View style={[styles.kpiCard, { borderLeftColor: '#ea580c' }]}>
            <Text style={styles.kpiLabel}>Cost / App</Text>
            <Text style={[styles.kpiVal, { color: '#ea580c' }]}>
              ₹{summary ? summary.avgCpa : 0}
            </Text>
          </View>
        </View>
      </View>

      {/* Active Suggestions to Managers */}
      {suggestions.length > 0 && (
        <View style={styles.sugSection}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>💡 Sent Suggestions ({suggestions.length})</Text>
          </View>
          {suggestions.map((s) => (
            <View key={s.id} style={styles.sugCard}>
              <View style={styles.sugTopRow}>
                <Text style={styles.sugBank}>{s.bankName}</Text>
                <View style={styles.sugBadge}>
                  <Text style={styles.sugBadgeText}>{s.targetBranch} Branch</Text>
                </View>
              </View>
              <Text style={styles.sugJob}>{s.jobTitle}</Text>
              <Text style={styles.sugMeta}>
                Budget: ₹{s.recommendedBudget} • Target: {s.targetLeads} leads • {s.priority} Priority
              </Text>
              {s.reason ? <Text style={styles.sugReason}>"{s.reason}"</Text> : null}
            </View>
          ))}
        </View>
      )}

      {/* Campaigns List */}
      <View style={styles.campaignsSection}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>📢 Running Campaigns ({campaigns.length})</Text>
        </View>

        {loading ? (
          <ActivityIndicator size="small" color="#2563eb" style={{ marginVertical: 20 }} />
        ) : campaigns.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No Campaigns Found</Text>
            <Text style={styles.emptySub}>No ad campaigns logged for {period.replace(/_/g, ' ')}.</Text>
          </View>
        ) : (
          campaigns.map((camp) => {
            const isKrishnagiri = String(camp.branch || '').toLowerCase().includes('krishnagiri');
            return (
              <View key={camp.id} style={styles.campCard}>
                <View style={styles.campHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Text style={styles.campBank}>{camp.bankName}</Text>
                      <View style={[styles.branchPill, { backgroundColor: isKrishnagiri ? '#dcfce7' : '#fee2e2' }]}>
                        <Text style={[styles.branchPillText, { color: isKrishnagiri ? '#15803d' : '#b91c1c' }]}>
                          {camp.branch}
                        </Text>
                      </View>
                      <View style={styles.platformPill}>
                        <Text style={styles.platformPillText}>{camp.platform}</Text>
                      </View>
                    </View>
                    <Text style={styles.campJob}>{camp.jobTitle}</Text>
                    <Text style={styles.campRunBy}>👤 Run by: {camp.accountName} • {camp.date}</Text>
                  </View>

                  <TouchableOpacity
                    style={styles.delBtn}
                    onPress={() => handleDeleteAd(camp.id)}
                  >
                    <Text style={styles.delBtnText}>✕</Text>
                  </TouchableOpacity>
                </View>

                {/* Metrics Grid */}
                <View style={styles.metricsGrid}>
                  <View style={styles.metricBox}>
                    <Text style={styles.metricLabel}>Spend</Text>
                    <Text style={[styles.metricVal, { color: '#059669' }]}>₹{camp.adSpend}</Text>
                  </View>
                  <View style={styles.metricBox}>
                    <Text style={styles.metricLabel}>Leads</Text>
                    <Text style={[styles.metricVal, { color: '#2563eb' }]}>{camp.leadsCount}</Text>
                  </View>
                  <View style={styles.metricBox}>
                    <Text style={styles.metricLabel}>Applied</Text>
                    <Text style={[styles.metricVal, { color: '#7c3aed' }]}>{camp.applicationsCount}</Text>
                  </View>
                  <View style={styles.metricBox}>
                    <Text style={styles.metricLabel}>Closed</Text>
                    <Text style={[styles.metricVal, { color: '#d97706' }]}>{camp.conversionsCount}</Text>
                  </View>
                  <View style={styles.metricBox}>
                    <Text style={styles.metricLabel}>Cost/Lead</Text>
                    <Text style={[styles.metricVal, { color: '#db2777' }]}>₹{camp.cpl || 0}</Text>
                  </View>
                </View>

                {/* Status Update Row */}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#f1f5f9', flexWrap: 'wrap' }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: '#64748b', marginRight: 4 }}>Status:</Text>
                  {['Active', 'Paused', 'Completed'].map(st => {
                    const active = (camp.status || 'Active') === st;
                    const bg = active ? (st === 'Active' ? '#dcfce7' : st === 'Paused' ? '#fef3c7' : '#e0e7ff') : '#f8fafc';
                    const txt = active ? (st === 'Active' ? '#15803d' : st === 'Paused' ? '#b45309' : '#4338ca') : '#64748b';
                    const bdr = active ? (st === 'Active' ? '#86efac' : st === 'Paused' ? '#fcd34d' : '#a5b4fc') : '#e2e8f0';
                    return (
                      <TouchableOpacity
                        key={st}
                        onPress={() => handleStatusUpdate(camp, st)}
                        style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: bg, borderWidth: 1, borderColor: bdr }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: active ? '800' : '600', color: txt }}>{st}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* ===================================== */}
      {/* MODAL 1: Log Ad Campaign */}
      {/* ===================================== */}
      <Modal visible={logModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>+ Log Ad Campaign</Text>

            <ScrollView style={{ maxHeight: 400 }}>
              <Text style={styles.inputLabel}>Date (YYYY-MM-DD)</Text>
              <TextInput style={styles.input} value={formDate} onChangeText={setFormDate} />

              <Text style={styles.inputLabel}>Branch</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                {['Krishnagiri', 'Bengaluru'].map(b => (
                  <TouchableOpacity
                    key={b}
                    style={[styles.modalBranchBtn, formBranch === b && styles.modalBranchBtnActive]}
                    onPress={() => setFormBranch(b)}
                  >
                    <Text style={[styles.modalBranchText, formBranch === b && styles.modalBranchTextActive]}>{b}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Bank / Company Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Axis Bank, Bandhan Bank"
                value={formBankName}
                onChangeText={setFormBankName}
              />

              <Text style={styles.inputLabel}>Job Title *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Relationship Executive"
                value={formJobTitle}
                onChangeText={setFormJobTitle}
              />

              <Text style={styles.inputLabel}>Ad Run By Name (Account) *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Admin Meta Ads, Manager Krishnagiri"
                value={formAccountName}
                onChangeText={setFormAccountName}
              />

              <Text style={styles.inputLabel}>Platform</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                {PLATFORMS.map(p => (
                  <TouchableOpacity
                    key={p}
                    style={[styles.modalBranchBtn, formPlatform === p && styles.modalBranchBtnActive]}
                    onPress={() => setFormPlatform(p)}
                  >
                    <Text style={[styles.modalBranchText, formPlatform === p && styles.modalBranchTextActive]}>{p}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                {!isHrUser && (
                  <View style={{ flex: 1 }}>
                    <Text style={styles.inputLabel}>Ad Spend (₹) *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="1500"
                      keyboardType="numeric"
                      value={formSpend}
                      onChangeText={(v) => {
                        setFormSpend(v);
                        if (formTotalAmount !== '' && !isNaN(Number(formTotalAmount))) {
                          setFormBalanceAmount(String(Math.max(0, Number(formTotalAmount) - Number(v || 0))));
                        }
                      }}
                    />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Leads Gen. *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="50"
                    keyboardType="numeric"
                    value={formLeads}
                    onChangeText={setFormLeads}
                  />
                </View>
              </View>

              {!isHrUser && (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.inputLabel}>Total Amount (₹)</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="5000"
                      keyboardType="numeric"
                      value={formTotalAmount}
                      onChangeText={(v) => {
                        setFormTotalAmount(v);
                        if (v !== '' && !isNaN(Number(v))) {
                          setFormBalanceAmount(String(Math.max(0, Number(v) - Number(formSpend || 0))));
                        }
                      }}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.inputLabel}>Balance Amount (₹)</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="3500"
                      keyboardType="numeric"
                      value={formBalanceAmount}
                      onChangeText={setFormBalanceAmount}
                    />
                  </View>
                </View>
              )}

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Applications</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="20"
                    keyboardType="numeric"
                    value={formApps}
                    onChangeText={setFormApps}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Conversions (Closed)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="5"
                    keyboardType="numeric"
                    value={formConversions}
                    onChangeText={setFormConversions}
                  />
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setLogModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSaveAd}
                disabled={submitting}
              >
                <Text style={styles.saveBtnText}>{submitting ? 'Saving...' : 'Save Ad'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ===================================== */}
      {/* MODAL 2: Suggest Ad to Manager */}
      {/* ===================================== */}
      <Modal visible={suggestModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>✨ Suggest Ad to Branch Managers</Text>

            <ScrollView style={{ maxHeight: 400 }}>
              <Text style={styles.inputLabel}>Target Branch</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                {['All', 'Krishnagiri', 'Bengaluru'].map(b => (
                  <TouchableOpacity
                    key={b}
                    style={[styles.modalBranchBtn, sugBranch === b && styles.modalBranchBtnActive]}
                    onPress={() => setSugBranch(b)}
                  >
                    <Text style={[styles.modalBranchText, sugBranch === b && styles.modalBranchTextActive]}>{b}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Bank Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Axis Bank, HDFC Bank"
                value={sugBankName}
                onChangeText={setSugBankName}
              />

              <Text style={styles.inputLabel}>Job Title *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Relationship Executive"
                value={sugJobTitle}
                onChangeText={setSugJobTitle}
              />

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Rec. Budget (₹)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="1500"
                    keyboardType="numeric"
                    value={sugBudget}
                    onChangeText={setSugBudget}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Target Leads</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="50"
                    keyboardType="numeric"
                    value={sugLeads}
                    onChangeText={setSugLeads}
                  />
                </View>
              </View>

              <Text style={styles.inputLabel}>Priority</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                {['Urgent', 'High', 'Medium'].map(p => (
                  <TouchableOpacity
                    key={p}
                    style={[styles.modalBranchBtn, sugPriority === p && styles.modalBranchBtnActive]}
                    onPress={() => setSugPriority(p)}
                  >
                    <Text style={[styles.modalBranchText, sugPriority === p && styles.modalBranchTextActive]}>{p}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Reason / Target Notes</Text>
              <TextInput
                style={[styles.input, { height: 60 }]}
                multiline
                placeholder="e.g. High vacancy requirement for Axis Bank Gold Loan"
                value={sugReason}
                onChangeText={setSugReason}
              />
            </ScrollView>

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setSuggestModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: '#f59e0b' }]}
                onPress={handleSaveSuggestion}
                disabled={submitting}
              >
                <Text style={styles.saveBtnText}>{submitting ? 'Sending...' : 'Send Recommendation'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Select Date / Range Calendar Modal (Matching Reference) */}
      <Modal
        visible={calendarModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setCalendarModalVisible(false)}
      >
        <View style={styles.calModalOverlay}>
          <View style={styles.calModalCard}>
            {/* Header */}
            <View style={styles.calModalHeader}>
              <View style={styles.calModalTitleRow}>
                <Text style={styles.calHeaderIcon}>📅</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.calModalTitle}>Select Date / Range</Text>
                  <Text style={styles.calModalSubtitle}>Filter ads & stats by specific day or range</Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.calCloseBtn}
                onPress={() => setCalendarModalVisible(false)}
                activeOpacity={0.7}
              >
                <Text style={styles.calCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Mode Switcher Tabs */}
            <View style={styles.calTabsContainer}>
              <TouchableOpacity
                style={[styles.calTab, calendarTab === 'single' && styles.calTabActive]}
                onPress={() => setCalendarTab('single')}
                activeOpacity={0.8}
              >
                <Text style={[styles.calTabText, calendarTab === 'single' && styles.calTabTextActive]}>
                  Single Date
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.calTab, calendarTab === 'range' && styles.calTabActive]}
                onPress={() => setCalendarTab('range')}
                activeOpacity={0.8}
              >
                <Text style={[styles.calTabText, calendarTab === 'range' && styles.calTabTextActive]}>
                  Date Range
                </Text>
              </TouchableOpacity>
            </View>

            {/* Month Navigation */}
            <View style={styles.calMonthNav}>
              <TouchableOpacity style={styles.calNavBtn} onPress={prevMonth} activeOpacity={0.7}>
                <Text style={styles.calNavBtnText}>‹</Text>
              </TouchableOpacity>
              <Text style={styles.calMonthTitle}>{monthTitle}</Text>
              <TouchableOpacity style={styles.calNavBtn} onPress={nextMonth} activeOpacity={0.7}>
                <Text style={styles.calNavBtnText}>›</Text>
              </TouchableOpacity>
            </View>

            {/* Days of Week Header */}
            <View style={styles.calWeekHeader}>
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                <Text key={d} style={styles.calWeekDayText}>{d}</Text>
              ))}
            </View>

            {/* Days Grid */}
            <View style={styles.calGrid}>
              {getCalendarDays().map((item, idx) => {
                if (!item.dayNumber) {
                  return <View key={`blank-${idx}`} style={styles.calDayCell} />;
                }
                const isSelected = isDaySelected(item.dateKey);
                const isInRange = isDayInRange(item.dateKey);
                const count = dateCounts[item.dateKey];

                return (
                  <TouchableOpacity
                    key={item.dateKey}
                    style={[
                      styles.calDayCell,
                      isInRange && styles.calDayInRange,
                      isSelected && styles.calDaySelected
                    ]}
                    onPress={() => handleDayClick(item.dateKey)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.calDayNumber, isSelected && styles.calDayNumberSelected]}>
                      {item.dayNumber}
                    </Text>
                    {count !== undefined && count > 0 && (
                      <View style={[styles.calBadge, isSelected && styles.calBadgeSelected]}>
                        <Text style={[styles.calBadgeText, isSelected && styles.calBadgeTextSelected]}>
                          {count}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Quick Presets Row at Bottom */}
            <View style={styles.calPresetsRow}>
              {[
                { label: 'Today', id: 'today' },
                { label: 'Yesterday', id: 'yesterday' },
                { label: 'Last 7 Days', id: 'last_7_days' },
                { label: 'This Month', id: 'this_month' }
              ].map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={styles.calPresetBtn}
                  onPress={() => applyPresetInModal(p.id)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.calPresetBtnText}>{p.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Footer Buttons */}
            <View style={styles.calFooter}>
              <TouchableOpacity
                style={styles.calResetBtn}
                onPress={resetCalendarFilter}
                activeOpacity={0.7}
              >
                <Text style={styles.calResetText}>Clear</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.calApplyBtn}
                onPress={applyCalendarSelection}
                activeOpacity={0.8}
              >
                <Text style={styles.calApplyText}>Apply Filter</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    padding: 14
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12
  },
  suggestBtn: {
    flex: 1,
    backgroundColor: '#f59e0b',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    shadowColor: '#f59e0b',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2
  },
  suggestBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13
  },
  logBtn: {
    flex: 1,
    backgroundColor: '#2563eb',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2
  },
  logBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13
  },
  filterSection: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  periodScroll: {
    gap: 6,
    paddingBottom: 8
  },
  periodPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  periodPillActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#2563eb'
  },
  periodPillText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600'
  },
  periodPillTextActive: {
    color: '#2563eb',
    fontWeight: '800'
  },
  branchRow: {
    flexDirection: 'row',
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8
  },
  branchTab: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  branchTabActive: {
    backgroundColor: '#2563eb',
    borderColor: '#1d4ed8'
  },
  branchTabText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '700'
  },
  branchTabTextActive: {
    color: '#ffffff',
    fontWeight: '800'
  },
  kpiContainer: {
    marginBottom: 12
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderLeftWidth: 3.5,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  kpiLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748b',
    textTransform: 'uppercase'
  },
  kpiVal: {
    fontSize: 14,
    fontWeight: '900',
    marginTop: 2
  },
  sugSection: {
    backgroundColor: '#fef3c7',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#fde68a'
  },
  sectionHeaderRow: {
    marginBottom: 8
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a'
  },
  sugCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#fed7aa'
  },
  sugTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  sugBank: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a'
  },
  sugBadge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6
  },
  sugBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#b45309'
  },
  sugJob: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563eb',
    marginTop: 2
  },
  sugMeta: {
    fontSize: 10,
    fontWeight: '600',
    color: '#475569',
    marginTop: 4
  },
  sugReason: {
    fontSize: 10,
    fontStyle: 'italic',
    color: '#64748b',
    marginTop: 4
  },
  campaignsSection: {
    marginBottom: 20
  },
  campCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  campHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between'
  },
  campBank: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a'
  },
  branchPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6
  },
  branchPillText: {
    fontSize: 10,
    fontWeight: '800'
  },
  platformPill: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6
  },
  platformPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#2563eb'
  },
  campJob: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginTop: 2
  },
  campRunBy: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2
  },
  delBtn: {
    padding: 4,
    borderRadius: 6,
    backgroundColor: '#fee2e2'
  },
  delBtnText: {
    color: '#dc2626',
    fontWeight: '800',
    fontSize: 11
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8
  },
  metricBox: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 6,
    padding: 4,
    alignItems: 'center'
  },
  metricLabel: {
    fontSize: 8,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase'
  },
  metricVal: {
    fontSize: 12,
    fontWeight: '900',
    marginTop: 1
  },
  emptyCard: {
    padding: 24,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1'
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 6
  },
  emptySub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 16
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 12
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 4,
    marginTop: 6
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 13,
    backgroundColor: '#ffffff'
  },
  modalBranchBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  modalBranchBtnActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#2563eb'
  },
  modalBranchText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569'
  },
  modalBranchTextActive: {
    color: '#2563eb',
    fontWeight: '800'
  },
  modalBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 12
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f1f5f9'
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569'
  },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#2563eb'
  },
  saveBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff'
  },
  // Calendar Modal Styles (Matching Reference)
  calModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16
  },
  calModalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    width: '100%',
    maxWidth: 375,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10
  },
  calModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16
  },
  calModalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1
  },
  calHeaderIcon: {
    fontSize: 24
  },
  calModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a'
  },
  calModalSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2
  },
  calCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center'
  },
  calCloseBtnText: {
    fontSize: 15,
    color: '#64748b',
    fontWeight: '700'
  },
  calTabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16
  },
  calTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center'
  },
  calTabActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2
  },
  calTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b'
  },
  calTabTextActive: {
    color: '#0f172a',
    fontWeight: '800'
  },
  calMonthNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14
  },
  calNavBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center'
  },
  calNavBtnText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#334155',
    lineHeight: 20
  },
  calMonthTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a'
  },
  calWeekHeader: {
    flexDirection: 'row',
    marginBottom: 8
  },
  calWeekDayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b'
  },
  calGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16
  },
  calDayCell: {
    width: `${100 / 7}%`,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    marginVertical: 2
  },
  calDaySelected: {
    borderWidth: 2,
    borderColor: '#2563eb',
    backgroundColor: '#eff6ff'
  },
  calDayInRange: {
    backgroundColor: '#f1f5f9',
    borderRadius: 0
  },
  calDayNumber: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1e293b'
  },
  calDayNumberSelected: {
    color: '#2563eb',
    fontWeight: '800'
  },
  calBadge: {
    backgroundColor: '#dbeafe',
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 1,
    marginTop: 2,
    minWidth: 16,
    alignItems: 'center'
  },
  calBadgeSelected: {
    backgroundColor: '#2563eb'
  },
  calBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#1d4ed8'
  },
  calBadgeTextSelected: {
    color: '#ffffff'
  },
  calPresetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    marginBottom: 14
  },
  calPresetBtn: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    alignItems: 'center'
  },
  calPresetBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569'
  },
  calFooter: {
    flexDirection: 'row',
    gap: 10
  },
  calResetBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    alignItems: 'center'
  },
  calResetText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748b'
  },
  calApplyBtn: {
    flex: 2,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#2563eb',
    alignItems: 'center'
  },
  calApplyText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff'
  },
  calendarTriggerPill: {
    borderColor: '#93c5fd',
    backgroundColor: '#f0fdf4'
  }
});
