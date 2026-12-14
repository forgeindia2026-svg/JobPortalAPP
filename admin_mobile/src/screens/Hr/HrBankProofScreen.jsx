import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Image,
} from 'react-native';
import bankProofService from '../../services/bankProofService';
import { ACTIVE_API_URL } from '../../constants/config';

export default function HrBankProofScreen({ currentUser }) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [proofs, setProofs] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0, approvedAmount: 0 });
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [selectedReceiptList, setSelectedReceiptList] = useState([]);
  const [selectedReceiptIdx, setSelectedReceiptIdx] = useState(0);

  const getProofScreenshots = (p) => {
    if (Array.isArray(p?.screenshotUrls) && p.screenshotUrls.length > 0) {
      return p.screenshotUrls.filter(Boolean);
    }
    return p?.screenshotUrl ? [p.screenshotUrl] : [];
  };

  const openReceiptViewer = (p) => {
    const imgs = getProofScreenshots(p);
    if (imgs.length > 0) {
      setSelectedReceiptList(imgs);
      setSelectedReceiptIdx(0);
      setSelectedReceipt(imgs[0]);
    }
  };
  const [submitting, setSubmitting] = useState(false);
  const [candidateName, setCandidateName] = useState('');
  const [candidatePhone, setCandidatePhone] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [amount, setAmount] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [paymentMode, setPaymentMode] = useState('Google Pay / UPI');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [jobTitle, setJobTitle] = useState('');

  const loadProofs = useCallback(async () => {
    try {
      const data = await bankProofService.getHrProofs(currentUser?.id || currentUser?._id);
      setProofs(data.proofs || []);
      setStats(data.stats || { total: 0, pending: 0, approved: 0, rejected: 0, approvedAmount: 0 });
    } catch (err) {
      console.warn('Error loading HR bank proofs:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadProofs();
  }, [loadProofs]);

  const onRefresh = () => {
    setRefreshing(true);
    loadProofs();
  };

  const handleSubmit = async () => {
    if (!candidateName.trim()) {
      Alert.alert('Validation Error', 'Candidate Name is required.');
      return;
    }
    if (!accountHolderName.trim()) {
      Alert.alert('Validation Error', 'Account Holder Name (Payer Name) is required.');
      return;
    }
    if (!amount.trim() || Number(amount) <= 0) {
      Alert.alert('Validation Error', 'Please enter a valid transfer amount.');
      return;
    }
    if (!utrNumber.trim()) {
      Alert.alert('Validation Error', 'UTR / Transaction Reference Number is required.');
      return;
    }

    try {
      setSubmitting(true);
      await bankProofService.submitProof({
        hrId: currentUser?.id || currentUser?._id,
        hrName: currentUser?.name || '',
        hrCode: currentUser?.referralCode || currentUser?.employeeId || '',
        branch: currentUser?.branch || '',
        candidateName: candidateName.trim(),
        candidatePhone: candidatePhone.trim(),
        accountHolderName: accountHolderName.trim(),
        amount: Number(amount),
        utrNumber: utrNumber.trim(),
        paymentMode,
        paymentDate,
        jobTitle: jobTitle.trim(),
      });

      Alert.alert('Success', 'Bank payment proof submitted successfully! Admin will verify against bank statement.');
      setModalVisible(false);
      setCandidateName('');
      setCandidatePhone('');
      setAccountHolderName('');
      setAmount('');
      setUtrNumber('');
      setJobTitle('');
      loadProofs();
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to submit payment proof.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredProofs = proofs.filter((p) => {
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (p.candidateName || '').toLowerCase().includes(q) ||
      (p.accountHolderName || '').toLowerCase().includes(q) ||
      (p.utrNumber || '').toLowerCase().includes(q) ||
      String(p.amount || '').includes(q);
    return matchesStatus && matchesSearch;
  });

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Loading Bank Payment Proofs...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0284c7']} />}
    >
      {/* Header Banner */}
      <View style={styles.headerBanner}>
        <Text style={styles.headerTitle}>💳 Candidate Bank Proofs</Text>
        <Text style={styles.headerSub}>
          Submit candidate direct fee transfers (₹5,000, ₹6,000, etc.) made to company bank accounts for Admin verification.
        </Text>

        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setModalVisible(true)}
          activeOpacity={0.8}
        >
          <Text style={styles.addBtnText}>+ Submit New Bank Proof</Text>
        </TouchableOpacity>
      </View>

      {/* KPI Stats Grid */}
      <View style={styles.kpiGrid}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Total Submitted</Text>
          <Text style={styles.kpiValue}>{stats.total}</Text>
        </View>
        <View style={[styles.kpiCard, { borderColor: '#fde68a', backgroundColor: '#fffbeb' }]}>
          <Text style={[styles.kpiLabel, { color: '#b45309' }]}>⏳ Pending</Text>
          <Text style={[styles.kpiValue, { color: '#d97706' }]}>{stats.pending}</Text>
        </View>
        <View style={[styles.kpiCard, { borderColor: '#bbf7d0', backgroundColor: '#f0fdf4' }]}>
          <Text style={[styles.kpiLabel, { color: '#15803d' }]}>✅ Verified</Text>
          <Text style={[styles.kpiValue, { color: '#16a34a' }]}>{stats.approved}</Text>
        </View>
        <View style={[styles.kpiCard, { borderColor: '#fed7aa', backgroundColor: '#fff7ed' }]}>
          <Text style={[styles.kpiLabel, { color: '#c2410c' }]}>Approved (₹)</Text>
          <Text style={[styles.kpiValue, { color: '#ea580c', fontSize: 16 }]}>
            ₹{stats.approvedAmount.toLocaleString('en-IN')}
          </Text>
        </View>
      </View>

      {/* Filter and Search */}
      <View style={styles.filterSection}>
        <TextInput
          style={styles.searchInput}
          placeholder="🔍 Search UTR, Candidate, Payer, 5000..."
          placeholderTextColor="#94a3b8"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.statusPills}>
          {['all', 'pending', 'approved', 'rejected'].map((st) => (
            <TouchableOpacity
              key={st}
              style={[
                styles.statusPill,
                statusFilter === st && styles.statusPillActive,
              ]}
              onPress={() => setStatusFilter(st)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.statusPillText,
                  statusFilter === st && styles.statusPillTextActive,
                ]}
              >
                {st.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Proofs List */}
      <View style={styles.listContainer}>
        {filteredProofs.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No Bank Proofs Found</Text>
            <Text style={styles.emptySub}>
              Tap "+ Submit New Bank Proof" above to register a payment receipt.
            </Text>
          </View>
        ) : (
          filteredProofs.map((p, idx) => {
            const isApproved = p.status === 'approved';
            const isRejected = p.status === 'rejected';

            return (
              <View
                key={p.id || idx}
                style={[
                  styles.proofCard,
                  isApproved && { borderLeftColor: '#16a34a' },
                  isRejected && { borderLeftColor: '#dc2626' },
                ]}
              >
                <View style={styles.proofCardTop}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.candidateName}>{p.candidateName}</Text>
                    {p.candidatePhone ? <Text style={styles.phoneText}>📞 {p.candidatePhone}</Text> : null}
                    {p.jobTitle ? <Text style={styles.jobText}>💼 {p.jobTitle}</Text> : null}
                  </View>

                  <View style={styles.amountBox}>
                    <Text style={styles.amountText}>₹{(Number(p.amount) || 0).toLocaleString('en-IN')}</Text>
                    <View
                      style={[
                        styles.badge,
                        isApproved
                          ? styles.badgeApproved
                          : isRejected
                          ? styles.badgeRejected
                          : styles.badgePending,
                      ]}
                    >
                      <Text
                        style={[
                          styles.badgeText,
                          isApproved
                            ? styles.badgeTextApproved
                            : isRejected
                            ? styles.badgeTextRejected
                            : styles.badgeTextPending,
                        ]}
                      >
                        {isApproved ? 'VERIFIED' : isRejected ? 'REJECTED' : 'PENDING'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Payer Account Name */}
                <View style={styles.payerBox}>
                  <Text style={styles.payerLabel}>Payer Account Holder:</Text>
                  <Text style={styles.payerVal}>{p.accountHolderName}</Text>
                </View>

                {/* UTR, Date & View Receipt */}
                <View style={styles.utrRow}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.utrText}>UTR: {p.utrNumber}</Text>
                    <Text style={styles.dateText}>{p.paymentDate || p.createdAt?.split('T')[0]}</Text>
                  </View>
                  {getProofScreenshots(p).length > 0 ? (
                    <TouchableOpacity
                      style={styles.btnViewReceipt}
                      onPress={() => openReceiptViewer(p)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.btnViewReceiptText}>
                        {getProofScreenshots(p).length > 1
                          ? `👁️ View Receipts (${getProofScreenshots(p).length})`
                          : '👁️ View Receipt'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {p.adminNote ? (
                  <View style={styles.noteBox}>
                    <Text style={styles.noteText}>Admin Note: {p.adminNote}</Text>
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </View>

      {/* SUBMIT MODAL */}
      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>+ Submit Bank Payment Proof</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.label}>Candidate Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Ramesh Kumar"
                placeholderTextColor="#94a3b8"
                value={candidateName}
                onChangeText={setCandidateName}
              />

              <Text style={styles.label}>Candidate Mobile Number</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 9876543210"
                placeholderTextColor="#94a3b8"
                keyboardType="phone-pad"
                value={candidatePhone}
                onChangeText={setCandidatePhone}
              />

              <Text style={styles.label}>Payer Name (Account Holder Name) *</Text>
              <TextInput
                style={[styles.input, { borderColor: '#0284c7' }]}
                placeholder="Name on bank account used to transfer"
                placeholderTextColor="#94a3b8"
                value={accountHolderName}
                onChangeText={setAccountHolderName}
              />
              <Text style={styles.subtext}>Name on Google Pay / Bank Account from which money was sent.</Text>

              <Text style={styles.label}>Transferred Amount (₹) *</Text>
              <TextInput
                style={[styles.input, { fontWeight: '900', color: '#047857' }]}
                placeholder="e.g. 5000 or 6000"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                value={amount}
                onChangeText={setAmount}
              />

              <Text style={styles.label}>UTR / Transaction Reference Number *</Text>
              <TextInput
                style={styles.input}
                placeholder="12-digit UPI Ref or Bank UTR"
                placeholderTextColor="#94a3b8"
                value={utrNumber}
                onChangeText={setUtrNumber}
              />

              <Text style={styles.label}>Job Role / Program (Optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Axis Gold Loan or IT Fullstack"
                placeholderTextColor="#94a3b8"
                value={jobTitle}
                onChangeText={setJobTitle}
              />

              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleSubmit}
                disabled={submitting}
                activeOpacity={0.8}
              >
                {submitting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.submitBtnText}>Submit Payment Proof</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* FULLSCREEN RECEIPT MODAL */}
      <Modal
        visible={!!selectedReceipt}
        transparent={true}
        animationType="fade"
        onRequestClose={() => { setSelectedReceipt(null); setSelectedReceiptList([]); }}
      >
        <View style={styles.receiptModalOverlay}>
          <View style={styles.receiptModalContainer}>
            <View style={styles.receiptModalHeader}>
              <Text style={styles.receiptModalTitle}>
                📄 Payment Proof {selectedReceiptList.length > 1 ? `(${selectedReceiptIdx + 1}/${selectedReceiptList.length})` : 'Receipt'}
              </Text>
              <TouchableOpacity
                style={styles.receiptCloseBtn}
                onPress={() => { setSelectedReceipt(null); setSelectedReceiptList([]); }}
                activeOpacity={0.7}
              >
                <Text style={styles.receiptCloseText}>✕ Close</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.receiptModalBody}>
              {selectedReceipt ? (
                <Image
                  source={{
                    uri: (selectedReceiptList[selectedReceiptIdx] || selectedReceipt).startsWith('http')
                      ? (selectedReceiptList[selectedReceiptIdx] || selectedReceipt)
                      : `${ACTIVE_API_URL}${(selectedReceiptList[selectedReceiptIdx] || selectedReceipt).startsWith('/') ? '' : '/'}${selectedReceiptList[selectedReceiptIdx] || selectedReceipt}`,
                  }}
                  style={styles.receiptImage}
                  resizeMode="contain"
                />
              ) : null}
              {selectedReceiptList.length > 1 && (
                <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 10 }}>
                  <TouchableOpacity
                    onPress={() => setSelectedReceiptIdx((i) => Math.max(0, i - 1))}
                    disabled={selectedReceiptIdx === 0}
                    style={{ paddingHorizontal: 14, paddingVertical: 6, backgroundColor: selectedReceiptIdx === 0 ? '#cbd5e1' : '#0284c7', borderRadius: 8 }}
                  >
                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>◀ Prev</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setSelectedReceiptIdx((i) => Math.min(selectedReceiptList.length - 1, i + 1))}
                    disabled={selectedReceiptIdx === selectedReceiptList.length - 1}
                    style={{ paddingHorizontal: 14, paddingVertical: 6, backgroundColor: selectedReceiptIdx === selectedReceiptList.length - 1 ? '#cbd5e1' : '#0284c7', borderRadius: 8 }}
                  >
                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>Next ▶</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 10, fontSize: 14, color: '#64748b', fontWeight: '600' },
  headerBanner: {
    backgroundColor: '#0f172a',
    margin: 14,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  headerTitle: { fontSize: 18, fontWeight: '900', color: '#ffffff', marginBottom: 6 },
  headerSub: { fontSize: 12, color: '#94a3b8', lineHeight: 18, marginBottom: 14 },
  addBtn: {
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  addBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 14 },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  kpiCard: {
    width: '48.5%',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    marginBottom: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  kpiLabel: { fontSize: 11, fontWeight: '700', color: '#64748b', marginBottom: 4 },
  kpiValue: { fontSize: 20, fontWeight: '900', color: '#0f172a' },
  filterSection: { paddingHorizontal: 14, marginBottom: 14 },
  searchInput: {
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 10,
  },
  statusPills: { flexDirection: 'row' },
  statusPill: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    marginRight: 8,
  },
  statusPillActive: { backgroundColor: '#0284c7', borderColor: '#0284c7' },
  statusPillText: { fontSize: 11, fontWeight: '800', color: '#475569' },
  statusPillTextActive: { color: '#ffffff' },
  listContainer: { paddingHorizontal: 14 },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1',
    padding: 30,
    alignItems: 'center',
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#334155', marginBottom: 4 },
  emptySub: { fontSize: 12, color: '#64748b', textAlign: 'center' },
  proofCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderLeftWidth: 4,
    borderLeftColor: '#f59e0b',
  },
  proofCardTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  candidateName: { fontSize: 15, fontWeight: '900', color: '#0f172a' },
  phoneText: { fontSize: 11, color: '#64748b', marginTop: 2 },
  jobText: { fontSize: 11, color: '#0284c7', fontWeight: '700', marginTop: 2 },
  amountBox: { alignItems: 'flex-end' },
  amountText: { fontSize: 17, fontWeight: '900', color: '#047857' },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, marginTop: 4 },
  badgePending: { backgroundColor: '#fef3c7' },
  badgeApproved: { backgroundColor: '#dcfce7' },
  badgeRejected: { backgroundColor: '#fee2e2' },
  badgeText: { fontSize: 10, fontWeight: '800' },
  badgeTextPending: { color: '#b45309' },
  badgeTextApproved: { color: '#15803d' },
  badgeTextRejected: { color: '#b91c1c' },
  payerBox: {
    backgroundColor: '#f1f5f9',
    padding: 8,
    borderRadius: 8,
    marginBottom: 8,
  },
  payerLabel: { fontSize: 10, color: '#64748b', fontWeight: '700' },
  payerVal: { fontSize: 13, fontWeight: '900', color: '#0369a1' },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  utrText: { fontSize: 11, fontWeight: '700', color: '#475569', fontFamily: 'monospace' },
  dateText: { fontSize: 11, color: '#94a3b8' },
  noteBox: {
    marginTop: 8,
    padding: 8,
    borderRadius: 6,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  noteText: { fontSize: 11, color: '#b45309', fontWeight: '700' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: { fontSize: 17, fontWeight: '900', color: '#0f172a' },
  modalCloseText: { fontSize: 20, fontWeight: '900', color: '#64748b' },
  label: { fontSize: 12, fontWeight: '800', color: '#334155', marginBottom: 4, marginTop: 10 },
  subtext: { fontSize: 10, color: '#0284c7', marginBottom: 4 },
  input: {
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  submitBtn: {
    backgroundColor: '#0284c7',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 20,
  },
  submitBtnText: { color: '#ffffff', fontWeight: '900', fontSize: 15 },
  utrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 8,
    borderRadius: 8,
    marginBottom: 8,
  },
  btnViewReceipt: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  btnViewReceiptText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1d4ed8',
  },
  receiptModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  receiptModalContainer: {
    width: '100%',
    maxHeight: '90%',
    backgroundColor: '#0f172a',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#334155',
  },
  receiptModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#1e293b',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  receiptModalTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#ffffff',
  },
  receiptCloseBtn: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  receiptCloseText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#ffffff',
  },
  receiptModalBody: {
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 280,
    maxHeight: 520,
  },
  receiptImage: {
    width: '100%',
    height: 460,
    borderRadius: 8,
  },
});
