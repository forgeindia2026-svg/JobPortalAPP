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
} from 'react-native';
import apiClient from '../../services/api';
import { ACTIVE_API_URL } from '../../constants/config';

const CATEGORIES = [
  'Office Supplies',
  'Travel',
  'Utilities & Internet',
  'Food & Refreshments',
  'Maintenance',
  'Rent',
  'Marketing / Ads',
  'Salary Advance',
  'Other',
];

const PAYMENT_MODES = ['Cash', 'UPI', 'Bank Transfer', 'Card'];
const BRANCHES = ['Krishnagiri', 'Bengaluru', 'Tirupattur', 'Work From Home'];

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

const getCurrentMonthIst = () => {
  const ist = new Date(Date.now() + 330 * 60 * 1000);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}`;
};

const getTodayDateIst = () => {
  const ist = new Date(Date.now() + 330 * 60 * 1000);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(ist.getUTCDate()).padStart(2, '0')}`;
};

const STATUS_STYLE = {
  Pending: { bg: '#fef3c7', text: '#b45309' },
  Approved: { bg: '#dbeafe', text: '#1d4ed8' },
  Paid: { bg: '#dcfce7', text: '#15803d' },
  Rejected: { bg: '#fee2e2', text: '#b91c1c' },
};

export default function OfficeExpensesScreen({ currentUser, userRole = 'hr', branch = '' }) {
  const isAdminOrBm = ['admin', 'branch_manager', 'hr_manager'].includes(userRole);
  const isBranchManager = userRole === 'branch_manager';
  const lockedBranch = isBranchManager ? normalizeBranch(branch || currentUser?.branch || '') : '';

  const [expenses, setExpenses] = useState([]);
  const [stats, setStats] = useState({ count: 0, totalAmount: 0, approvedAmount: 0, pendingAmount: 0, paidAmount: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [monthFilter, setMonthFilter] = useState(getCurrentMonthIst());
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [modalVisible, setModalVisible] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [saving, setSaving] = useState(false);
  const [previewReceipt, setPreviewReceipt] = useState('');

  const [form, setForm] = useState({
    title: '',
    category: 'Office Supplies',
    amount: '',
    expenseDate: getTodayDateIst(),
    branch: lockedBranch || normalizeBranch(currentUser?.branch) || (currentUser?.role === 'wfh_hr' ? 'Work From Home' : 'Krishnagiri'),
    paymentMode: 'Cash',
    description: '',
  });

  const loadExpenses = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (monthFilter) params.append('month', monthFilter);
      if (lockedBranch) params.append('branch', lockedBranch);
      if (statusFilter && statusFilter !== 'all') params.append('status', statusFilter);
      if (!isAdminOrBm && currentUser?.id) params.append('addedById', currentUser.id);

      const res = await apiClient.get(`/api/hr-ops/expenses?${params.toString()}`);
      setExpenses(res.data?.expenses || []);
      setStats(res.data?.stats || {});
    } catch (err) {
      console.log('Expenses load error:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [monthFilter, lockedBranch, statusFilter, isAdminOrBm, currentUser?.id]);

  useEffect(() => {
    setLoading(true);
    loadExpenses();
  }, [loadExpenses]);

  const openAdd = () => {
    setEditingExpense(null);
    setForm({
      title: '',
      category: 'Office Supplies',
      amount: '',
      expenseDate: getTodayDateIst(),
      branch: lockedBranch || normalizeBranch(currentUser?.branch) || (currentUser?.role === 'wfh_hr' ? 'Work From Home' : 'Krishnagiri'),
      paymentMode: 'Cash',
      description: '',
    });
    setModalVisible(true);
  };

  const openEdit = (exp) => {
    setEditingExpense(exp);
    setForm({
      title: exp.title || '',
      category: exp.category || 'Office Supplies',
      amount: String(exp.amount || ''),
      expenseDate: exp.expenseDate || getTodayDateIst(),
      branch: exp.branch || lockedBranch || 'Krishnagiri',
      paymentMode: exp.paymentMode || 'Cash',
      description: exp.description || '',
    });
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!form.title.trim() || !form.amount) {
      Alert.alert('Validation', 'Please enter Expense Title and Amount.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        amount: Number(form.amount) || 0,
        addedById: currentUser?.id || currentUser?._id || '',
        addedByName: currentUser?.name || 'Staff',
        addedByRole: userRole,
      };
      if (editingExpense) {
        await apiClient.put(`/api/hr-ops/expenses/${editingExpense.id || editingExpense._id}`, payload);
      } else {
        await apiClient.post('/api/hr-ops/expenses', payload);
      }
      setModalVisible(false);
      Alert.alert('Success 🧾', editingExpense ? 'Expense updated.' : 'Office expense added!');
      await loadExpenses();
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (exp, newStatus) => {
    try {
      await apiClient.put(`/api/hr-ops/expenses/${exp.id || exp._id}`, {
        status: newStatus,
        reviewedBy: currentUser?.name || userRole,
      });
      await loadExpenses();
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const handleDelete = (exp) => {
    Alert.alert('Delete Expense', `Remove "${exp.title}" (₹${exp.amount})?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/api/hr-ops/expenses/${exp.id || exp._id}`);
            await loadExpenses();
          } catch (err) {
            Alert.alert('Error', err.message);
          }
        },
      },
    ]);
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (expenses || []).filter((e) => {
      if (!q) return true;
      return (
        String(e.title || '').toLowerCase().includes(q) ||
        String(e.category || '').toLowerCase().includes(q) ||
        String(e.addedByName || '').toLowerCase().includes(q)
      );
    });
  }, [expenses, searchQuery]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadExpenses(); }} />}
    >
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>🧾 Office Expenses</Text>
          <Text style={styles.sub}>{lockedBranch || 'All Branches'} • Track & Manage Bills</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
          <Text style={styles.addBtnText}>+ Add Expense</Text>
        </TouchableOpacity>
      </View>

      {/* KPI Cards */}
      <View style={styles.kpiRow}>
        <View style={[styles.kpiBox, { backgroundColor: '#fff7ed' }]}>
          <Text style={styles.kpiVal}>₹{(stats.totalAmount || 0).toLocaleString('en-IN')}</Text>
          <Text style={styles.kpiLbl}>Total ({stats.count || 0})</Text>
        </View>
        <View style={[styles.kpiBox, { backgroundColor: '#fffbeb' }]}>
          <Text style={styles.kpiVal}>₹{(stats.pendingAmount || 0).toLocaleString('en-IN')}</Text>
          <Text style={styles.kpiLbl}>Pending</Text>
        </View>
        <View style={[styles.kpiBox, { backgroundColor: '#ecfdf5' }]}>
          <Text style={styles.kpiVal}>₹{(stats.approvedAmount || 0).toLocaleString('en-IN')}</Text>
          <Text style={styles.kpiLbl}>Approved / Paid</Text>
        </View>
      </View>

      {/* Filters */}
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
        {['all', 'Pending', 'Approved', 'Paid', 'Rejected'].map((st) => (
          <TouchableOpacity
            key={st}
            onPress={() => setStatusFilter(st)}
            style={[styles.pill, statusFilter === st && styles.pillActive]}
          >
            <Text style={[styles.pillText, statusFilter === st && styles.pillTextActive]}>{st === 'all' ? 'All' : st}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TextInput
        style={styles.searchInput}
        placeholder="Search title, category, staff..."
        value={searchQuery}
        onChangeText={setSearchQuery}
      />

      {loading ? (
        <ActivityIndicator size="large" color="#ea580c" style={{ marginTop: 32 }} />
      ) : filtered.length === 0 ? (
        <Text style={styles.emptyText}>No expenses found. Tap + Add Expense to log one.</Text>
      ) : (
        filtered.map((exp, idx) => {
          const st = STATUS_STYLE[exp.status] || STATUS_STYLE.Pending;
          const canEditSelf = exp.addedById === currentUser?.id && exp.status === 'Pending';
          const receiptUri = exp.receiptUrl
            ? (exp.receiptUrl.startsWith('http') || exp.receiptUrl.startsWith('data:') ? exp.receiptUrl : `${ACTIVE_API_URL}${exp.receiptUrl}`)
            : '';

          return (
            <View key={exp.id || idx} style={styles.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.cardTitle}>#{idx + 1} • {exp.title}</Text>
                <View style={[styles.badge, { backgroundColor: st.bg }]}>
                  <Text style={[styles.badgeText, { color: st.text }]}>{exp.status}</Text>
                </View>
              </View>
              <Text style={styles.cardSub}>
                {exp.category} • {exp.expenseDate} • {exp.branch || 'N/A'} • {exp.paymentMode || 'Cash'}
              </Text>
              <Text style={styles.cardSub}>Added by: {exp.addedByName || 'Staff'}</Text>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                <Text style={{ fontWeight: '900', fontSize: 16, color: '#0f172a' }}>
                  ₹{(Number(exp.amount) || 0).toLocaleString('en-IN')}
                </Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {receiptUri ? (
                    <TouchableOpacity onPress={() => setPreviewReceipt(receiptUri)} style={styles.actionChip}>
                      <Text style={styles.actionChipText}>🧾 Bill</Text>
                    </TouchableOpacity>
                  ) : null}
                  {isAdminOrBm && exp.status === 'Pending' && (
                    <>
                      <TouchableOpacity onPress={() => handleUpdateStatus(exp, 'Approved')} style={[styles.actionChip, { backgroundColor: '#2563eb' }]}>
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>Approve</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleUpdateStatus(exp, 'Rejected')} style={[styles.actionChip, { backgroundColor: '#ef4444' }]}>
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>Reject</Text>
                      </TouchableOpacity>
                    </>
                  )}
                  {isAdminOrBm && exp.status === 'Approved' && (
                    <TouchableOpacity onPress={() => handleUpdateStatus(exp, 'Paid')} style={[styles.actionChip, { backgroundColor: '#16a34a' }]}>
                      <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>Paid</Text>
                    </TouchableOpacity>
                  )}
                  {(isAdminOrBm || canEditSelf) && (
                    <>
                      <TouchableOpacity onPress={() => openEdit(exp)} style={styles.actionChip}>
                        <Text style={styles.actionChipText}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDelete(exp)} style={[styles.actionChip, { backgroundColor: '#fef2f2' }]}>
                        <Text style={{ color: '#dc2626', fontSize: 11, fontWeight: '800' }}>Del</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </View>
            </View>
          );
        })
      )}

      {/* Add / Edit Modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalBox}>
            <Text style={styles.modalTitle}>{editingExpense ? 'Edit Office Expense' : 'Add Office Expense'}</Text>

            <Text style={styles.fieldLbl}>Title *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Tea & Snacks, Wi-Fi Bill..."
              value={form.title}
              onChangeText={(v) => setForm((p) => ({ ...p, title: v }))}
            />

            <Text style={styles.fieldLbl}>Amount (₹) *</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              placeholder="500"
              value={form.amount}
              onChangeText={(v) => setForm((p) => ({ ...p, amount: v }))}
            />

            <Text style={styles.fieldLbl}>Category</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              {CATEGORIES.map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setForm((p) => ({ ...p, category: c }))}
                  style={[styles.pill, form.category === c && styles.pillActive]}
                >
                  <Text style={[styles.pillText, form.category === c && styles.pillTextActive]}>{c}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {!lockedBranch && (
              <>
                <Text style={styles.fieldLbl}>Branch</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                  {BRANCHES.map((b) => (
                    <TouchableOpacity
                      key={b}
                      onPress={() => setForm((p) => ({ ...p, branch: b }))}
                      style={[styles.pill, form.branch === b && styles.pillActive]}
                    >
                      <Text style={[styles.pillText, form.branch === b && styles.pillTextActive]}>{b}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            <Text style={styles.fieldLbl}>Payment Mode</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              {PAYMENT_MODES.map((m) => (
                <TouchableOpacity
                  key={m}
                  onPress={() => setForm((p) => ({ ...p, paymentMode: m }))}
                  style={[styles.pill, form.paymentMode === m && styles.pillActive]}
                >
                  <Text style={[styles.pillText, form.paymentMode === m && styles.pillTextActive]}>{m}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.fieldLbl}>Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              value={form.expenseDate}
              onChangeText={(v) => setForm((p) => ({ ...p, expenseDate: v }))}
            />

            <Text style={styles.fieldLbl}>Notes</Text>
            <TextInput
              style={styles.input}
              placeholder="Optional description..."
              value={form.description}
              onChangeText={(v) => setForm((p) => ({ ...p, description: v }))}
            />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={[styles.modalBtn, { backgroundColor: '#e2e8f0' }]}>
                <Text style={{ fontWeight: '700', color: '#334155' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity disabled={saving} onPress={handleSave} style={[styles.modalBtn, { backgroundColor: '#ea580c' }]}>
                <Text style={{ fontWeight: '800', color: '#fff' }}>{saving ? 'Saving...' : 'Submit'}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Receipt Image Preview */}
      <Modal visible={Boolean(previewReceipt)} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { alignItems: 'center' }]}>
            <Text style={styles.modalTitle}>Expense Receipt</Text>
            {previewReceipt ? <Image source={{ uri: previewReceipt }} style={{ width: '100%', height: 320, borderRadius: 10, resizeMode: 'contain' }} /> : null}
            <TouchableOpacity onPress={() => setPreviewReceipt('')} style={[styles.addBtn, { marginTop: 12 }]}>
              <Text style={styles.addBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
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
  addBtn: { backgroundColor: '#ea580c', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  addBtnText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  kpiBox: { flex: 1, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  kpiVal: { fontSize: 15, fontWeight: '900', color: '#0f172a' },
  kpiLbl: { fontSize: 11, color: '#64748b', fontWeight: '700', marginTop: 2 },
  pill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1' },
  pillActive: { backgroundColor: '#1e293b', borderColor: '#1e293b' },
  pillText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  pillTextActive: { color: '#fff' },
  searchInput: { backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', paddingHorizontal: 12, paddingVertical: 9, marginBottom: 12 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a', flex: 1 },
  cardSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10 },
  badgeText: { fontSize: 11, fontWeight: '800' },
  actionChip: { backgroundColor: '#f1f5f9', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 6 },
  actionChipText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  emptyText: { textAlign: 'center', color: '#94a3b8', padding: 28 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 16 },
  modalBox: { backgroundColor: '#fff', borderRadius: 16, padding: 18 },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 12 },
  fieldLbl: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, marginBottom: 10, fontSize: 14 },
  modalBtn: { flex: 1, paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
});
