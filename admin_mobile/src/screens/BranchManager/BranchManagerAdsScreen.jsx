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

export default function BranchManagerAdsScreen({ currentUser }) {
  const managerBranch = currentUser?.branch
    ? (/(bengaluru|bangalore)/i.test(currentUser.branch) ? 'Bengaluru' : 'Krishnagiri')
    : 'Krishnagiri';

  const [campaigns, setCampaigns] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [summary, setSummary] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [period, setPeriod] = useState('today');
  const [logModalVisible, setLogModalVisible] = useState(false);

  // Form State
  const [formDate, setFormDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [formBankName, setFormBankName] = useState('');
  const [formJobTitle, setFormJobTitle] = useState('');
  const [formAccountName, setFormAccountName] = useState(`${currentUser?.name || 'Manager'} (Meta Ads)`);
  const [formPlatform, setFormPlatform] = useState('Meta (FB/Insta)');
  const [formSpend, setFormSpend] = useState('');
  const [formTotalAmount, setFormTotalAmount] = useState('');
  const [formBalanceAmount, setFormBalanceAmount] = useState('');
  const [formLeads, setFormLeads] = useState('');
  const [formApps, setFormApps] = useState('');
  const [formConversions, setFormConversions] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiClient.get('/api/companies').then(res => setCompanies(Array.isArray(res.data) ? res.data : [])).catch(() => {});
    apiClient.get('/api/jobs').then(res => setJobs(Array.isArray(res.data) ? res.data : [])).catch(() => {});
  }, []);

  const fetchData = useCallback(async () => {
    try {
      const params = { branch: managerBranch };
      if (period) params.period = period;

      const [adsRes, sumRes, sugRes] = await Promise.all([
        apiClient.get('/api/ads', { params }),
        apiClient.get('/api/ads/summary', { params }),
        apiClient.get('/api/ads/suggestions', { params: { branch: managerBranch } })
      ]);

      setCampaigns(Array.isArray(adsRes.data) ? adsRes.data : []);
      setSummary(sumRes.data || null);
      setSuggestions(Array.isArray(sugRes.data) ? sugRes.data : []);
    } catch (err) {
      console.warn('Error fetching manager ads:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [period, managerBranch]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const handleLaunchFromSuggestion = (sug) => {
    const d = new Date();
    setFormDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    setFormBankName(sug.bankName || '');
    setFormJobTitle(sug.jobTitle || '');
    setFormAccountName(`${currentUser?.name || 'Branch Manager'} (Ad Run)`);
    setFormPlatform('Meta (FB/Insta)');
    setFormSpend(sug.recommendedBudget ? String(sug.recommendedBudget) : '1500');
    setFormLeads('');
    setFormApps('');
    setFormConversions('');
    setLogModalVisible(true);

    apiClient.put(`/api/ads/suggestions/${sug.id}/status`, {
      status: 'Running',
      acceptedBy: currentUser?.name || 'Manager'
    }).then(() => fetchData()).catch(() => {});
  };

  const handleSaveAd = async () => {
    if (!formBankName || !formJobTitle) {
      Alert.alert('Required Fields', 'Please enter Bank Name and Job Title.');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.post('/api/ads', {
        date: formDate,
        branch: managerBranch,
        bankName: formBankName,
        jobTitle: formJobTitle,
        accountName: formAccountName,
        platform: formPlatform,
        adSpend: Number(formSpend || 0),
        totalAmount: Number(formTotalAmount || 0),
        balanceAmount: Number(formBalanceAmount || 0),
        leadsCount: Number(formLeads || 0),
        applicationsCount: Number(formApps || 0),
        conversionsCount: Number(formConversions || 0),
        status: 'Active',
        createdByName: currentUser?.name || 'Branch Manager',
        createdByRole: 'branch_manager'
      });

      setLogModalVisible(false);
      fetchData();
      Alert.alert('Success', 'Campaign logged successfully!');
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to log ad');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Top Banner */}
      <View style={styles.topCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.branchTitle}>{managerBranch} Branch Ads</Text>
          <Text style={styles.branchSub}>Track daily ad spend, leads, apps, and conversion ROI.</Text>
        </View>

        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setLogModalVisible(true)}
        >
          <Text style={styles.addBtnText}>+ Log Ad</Text>
        </TouchableOpacity>
      </View>

      {/* Admin Recommendations Box */}
      {suggestions.length > 0 && (
        <View style={styles.sugContainer}>
          <Text style={styles.sugHeader}>💡 Recommended by Admin for {managerBranch}</Text>
          {suggestions.map((s) => (
            <View key={s.id} style={styles.sugItem}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sugBank}>{s.bankName}</Text>
                <Text style={styles.sugJob}>{s.jobTitle}</Text>
                <Text style={styles.sugDetails}>
                  Budget: ₹{s.recommendedBudget} • Target: {s.targetLeads} leads
                </Text>
                {s.reason ? <Text style={styles.sugReason}>"{s.reason}"</Text> : null}
              </View>

              <TouchableOpacity
                style={styles.launchBtn}
                onPress={() => handleLaunchFromSuggestion(s)}
              >
                <Text style={styles.launchBtnText}>⚡ Run Ad</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {/* Period Filter Scroll */}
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

      {/* Summary KPI Box */}
      <View style={styles.kpiRow}>
        <View style={[styles.kpiBox, { borderLeftColor: '#059669' }]}>
          <Text style={styles.kpiLabel}>Spend</Text>
          <Text style={[styles.kpiVal, { color: '#059669' }]}>
            ₹{summary ? Number(summary.totalSpend || 0).toLocaleString('en-IN') : 0}
          </Text>
        </View>
        <View style={[styles.kpiBox, { borderLeftColor: '#2563eb' }]}>
          <Text style={styles.kpiLabel}>Leads</Text>
          <Text style={[styles.kpiVal, { color: '#2563eb' }]}>
            {summary ? summary.totalLeads : 0}
          </Text>
        </View>
        <View style={[styles.kpiBox, { borderLeftColor: '#7c3aed' }]}>
          <Text style={styles.kpiLabel}>Applied</Text>
          <Text style={[styles.kpiVal, { color: '#7c3aed' }]}>
            {summary ? summary.totalApplications : 0}
          </Text>
        </View>
        <View style={[styles.kpiBox, { borderLeftColor: '#d97706' }]}>
          <Text style={styles.kpiLabel}>Closed</Text>
          <Text style={[styles.kpiVal, { color: '#d97706' }]}>
            {summary ? summary.totalConversions : 0}
          </Text>
        </View>
      </View>

      {/* Campaigns List */}
      <View style={styles.listContainer}>
        <Text style={styles.listHeader}>Branch Campaigns ({campaigns.length})</Text>

        {loading ? (
          <ActivityIndicator size="small" color="#2563eb" style={{ marginVertical: 20 }} />
        ) : campaigns.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>No ads recorded for this period.</Text>
            <TouchableOpacity
              style={styles.emptyBtn}
              onPress={() => setLogModalVisible(true)}
            >
              <Text style={styles.emptyBtnText}>+ Log Today's Ad</Text>
            </TouchableOpacity>
          </View>
        ) : (
          campaigns.map((camp) => (
            <View key={camp.id} style={styles.campCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.campBank}>{camp.bankName}</Text>
                <View style={styles.pill}>
                  <Text style={styles.pillText}>{camp.platform}</Text>
                </View>
              </View>

              <Text style={styles.campJob}>{camp.jobTitle}</Text>
              <Text style={styles.campSub}>👤 {camp.accountName} • {camp.date}</Text>

              <View style={styles.statsGrid}>
                <View style={styles.statCell}>
                  <Text style={styles.statLabel}>Spend</Text>
                  <Text style={[styles.statVal, { color: '#059669' }]}>₹{camp.adSpend}</Text>
                </View>
                <View style={styles.statCell}>
                  <Text style={styles.statLabel}>Leads</Text>
                  <Text style={[styles.statVal, { color: '#2563eb' }]}>{camp.leadsCount}</Text>
                </View>
                <View style={styles.statCell}>
                  <Text style={styles.statLabel}>Applied</Text>
                  <Text style={[styles.statVal, { color: '#7c3aed' }]}>{camp.applicationsCount}</Text>
                </View>
                <View style={styles.statCell}>
                  <Text style={styles.statLabel}>Closed</Text>
                  <Text style={[styles.statVal, { color: '#d97706' }]}>{camp.conversionsCount}</Text>
                </View>
                <View style={styles.statCell}>
                  <Text style={styles.statLabel}>CPL</Text>
                  <Text style={[styles.statVal, { color: '#db2777' }]}>₹{camp.cpl || 0}</Text>
                </View>
              </View>
            </View>
          ))
        )}
      </View>

      {/* Modal: Log Ad */}
      <Modal visible={logModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>+ Log {managerBranch} Ad Run</Text>

            <ScrollView style={{ maxHeight: 380 }}>
              <Text style={styles.inputLabel}>Date (YYYY-MM-DD)</Text>
              <TextInput style={styles.input} value={formDate} onChangeText={setFormDate} />

              <Text style={styles.inputLabel}>Bank / Company *</Text>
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
                placeholder="e.g. Manager Account, FIC Meta"
                value={formAccountName}
                onChangeText={setFormAccountName}
              />

              <View style={{ flexDirection: 'row', gap: 10 }}>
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
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setLogModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveAd} disabled={submitting}>
                <Text style={styles.saveBtnText}>{submitting ? 'Saving...' : 'Save Ad'}</Text>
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
  topCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  branchTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a'
  },
  branchSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2
  },
  addBtn: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8
  },
  addBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 12
  },
  sugContainer: {
    backgroundColor: '#fffbeb',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#fde68a'
  },
  sugHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400e',
    marginBottom: 8
  },
  sugItem: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 10,
    marginBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#fed7aa'
  },
  sugBank: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a'
  },
  sugJob: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563eb',
    marginTop: 1
  },
  sugDetails: {
    fontSize: 10,
    color: '#475569',
    marginTop: 2,
    fontWeight: '600'
  },
  sugReason: {
    fontSize: 9,
    fontStyle: 'italic',
    color: '#64748b',
    marginTop: 2
  },
  launchBtn: {
    backgroundColor: '#16a34a',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8
  },
  launchBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 11
  },
  periodScroll: {
    gap: 6,
    marginBottom: 12
  },
  periodPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#ffffff',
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
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14
  },
  kpiBox: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 8,
    borderLeftWidth: 3,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  kpiLabel: {
    fontSize: 8,
    fontWeight: '800',
    color: '#64748b',
    textTransform: 'uppercase'
  },
  kpiVal: {
    fontSize: 13,
    fontWeight: '900',
    marginTop: 2
  },
  listContainer: {
    marginBottom: 20
  },
  listHeader: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 8
  },
  campCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  campBank: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a'
  },
  pill: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6
  },
  pillText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#2563eb'
  },
  campJob: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginTop: 2
  },
  campSub: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8
  },
  statCell: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 6,
    padding: 4,
    alignItems: 'center'
  },
  statLabel: {
    fontSize: 8,
    color: '#64748b',
    fontWeight: '700'
  },
  statVal: {
    fontSize: 11,
    fontWeight: '900',
    marginTop: 1
  },
  emptyBox: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderStyle: 'dashed'
  },
  emptyText: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 10
  },
  emptyBtn: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8
  },
  emptyBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 12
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
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 10
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 3,
    marginTop: 6
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 13
  },
  modalBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10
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
