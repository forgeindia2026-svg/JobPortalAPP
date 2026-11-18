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

  const fetchData = useCallback(async () => {
    try {
      const params = {};
      if (period) params.period = period;
      if (selectedBranch !== 'all') params.branch = selectedBranch;

      const [adsRes, sumRes, sugRes] = await Promise.all([
        apiClient.get('/api/ads', { params }),
        apiClient.get('/api/ads/summary', { params }),
        apiClient.get('/api/ads/suggestions')
      ]);

      setCampaigns(Array.isArray(adsRes.data) ? adsRes.data : []);
      setSummary(sumRes.data || null);
      setSuggestions(Array.isArray(sugRes.data) ? sugRes.data : []);
    } catch (err) {
      console.warn('Error fetching ads mobile data:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [period, selectedBranch]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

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
        adSpend: Number(formSpend || 0),
        leadsCount: Number(formLeads || 0),
        applicationsCount: Number(formApps || 0),
        conversionsCount: Number(formConversions || 0),
        status: 'Active',
        createdByName: currentUser?.name || 'Admin',
        createdByRole: 'admin'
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
            const active = period === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                style={[styles.periodPill, active && styles.periodPillActive]}
                onPress={() => setPeriod(f.id)}
              >
                <Text style={[styles.periodPillText, active && styles.periodPillTextActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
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
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Ad Spend (₹) *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="1500"
                    keyboardType="numeric"
                    value={formSpend}
                    onChangeText={setFormSpend}
                  />
                </View>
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
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12
  },
  kpiCard: {
    width: (width - 44) / 3,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 10,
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
  }
});
