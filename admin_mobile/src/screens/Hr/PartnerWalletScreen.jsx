import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import apiClient from '../../services/api';

export default function PartnerWalletScreen({ currentUser }) {
  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('upi'); // 'upi' | 'bank'
  const [upiId, setUpiId] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [accountHolder, setAccountHolder] = useState(currentUser?.name || '');
  const [submitting, setSubmitting] = useState(false);

  const fetchWallet = useCallback(async () => {
    try {
      const res = await apiClient.get(`/api/wallet/my-wallet?userId=${currentUser?.id}`);
      setWallet(res.data);
      if (res.data?.upiId && !upiId) setUpiId(res.data.upiId);
      if (res.data?.bankDetails?.accountNumber && !accountNumber) {
        setAccountNumber(res.data.bankDetails.accountNumber);
        setIfscCode(res.data.bankDetails.ifscCode || '');
      }
    } catch (err) {
      console.error('Error fetching mobile wallet:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    fetchWallet();
  }, [fetchWallet]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchWallet();
  };

  const handleWithdrawSubmit = async () => {
    const amt = Number(withdrawAmount);
    const balance = Number(wallet?.walletBalance) || 0;

    if (isNaN(amt) || amt <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid amount.');
      return;
    }
    if (amt > balance) {
      Alert.alert('Insufficient Balance', `Available balance is ₹${balance}`);
      return;
    }
    if (payoutMethod === 'upi' && !upiId.trim()) {
      Alert.alert('Missing UPI', 'Please enter your UPI ID (e.g. mobile@upi).');
      return;
    }
    if (payoutMethod === 'bank' && (!accountNumber.trim() || !ifscCode.trim())) {
      Alert.alert('Missing Bank Details', 'Please provide Account Number and IFSC.');
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.post('/api/wallet/withdraw', {
        userId: currentUser?.id,
        amount: amt,
        payoutMethod,
        upiId: payoutMethod === 'upi' ? upiId.trim() : '',
        bankDetails: payoutMethod === 'bank' ? { accountNumber, ifscCode, accountHolder } : null,
      });

      Alert.alert('Request Submitted', `Withdrawal request of ₹${amt} has been submitted.`);
      setModalVisible(false);
      setWithdrawAmount('');
      fetchWallet();
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to submit withdrawal.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#059669" />
        <Text style={styles.loadingText}>Loading your wallet...</Text>
      </View>
    );
  }

  const balance = Number(wallet?.walletBalance) || 0;
  const totalEarned = Number(wallet?.totalEarned) || 0;
  const totalWithdrawn = Number(wallet?.totalWithdrawn) || 0;
  const transactions = wallet?.transactions || [];

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Top Wallet Hero Card */}
        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>AVAILABLE BALANCE</Text>
          <Text style={styles.heroAmount}>₹{balance.toLocaleString('en-IN')}</Text>

          <View style={styles.heroStatsRow}>
            <View style={styles.heroStatItem}>
              <Text style={styles.statSubLabel}>Lifetime Earned</Text>
              <Text style={styles.statSubValue}>₹{totalEarned.toLocaleString('en-IN')}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.heroStatItem}>
              <Text style={styles.statSubLabel}>Total Withdrawn</Text>
              <Text style={styles.statSubValue}>₹{totalWithdrawn.toLocaleString('en-IN')}</Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.withdrawBtn, balance <= 0 && styles.withdrawBtnDisabled]}
            onPress={() => setModalVisible(true)}
            disabled={balance <= 0}
            activeOpacity={0.8}
          >
            <Text style={styles.withdrawBtnText}>📤 Request Withdrawal</Text>
          </TouchableOpacity>
        </View>

        {/* Transaction History Header */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Earning & Payout History</Text>
          <Text style={styles.sectionCount}>{transactions.length} records</Text>
        </View>

        {transactions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>💼</Text>
            <Text style={styles.emptyTitle}>No Transactions Yet</Text>
            <Text style={styles.emptySub}>
              When candidates referred by you or your sub-partner network are selected, commissions credit here automatically.
            </Text>
          </View>
        ) : (
          transactions.map((tx) => {
            const isCredit = tx.type?.startsWith('credit') || tx.type === 'adjustment';
            const dateStr = tx.createdAt
              ? new Date(tx.createdAt).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: true,
                })
              : '';

            let badgeText = 'Commission';
            let badgeBg = '#ecfdf5';
            let badgeColor = '#059669';

            if (tx.type === 'credit_direct') {
              badgeText = 'Direct Close';
            } else if (tx.type === 'credit_upline') {
              badgeText = `Level ${tx.levelDepth || 1} Upline`;
              badgeBg = '#f5f3ff';
              badgeColor = '#7c3aed';
            } else if (tx.type === 'credit_hr_override') {
              badgeText = 'HR Override';
              badgeBg = '#fff7ed';
              badgeColor = '#ea580c';
            } else if (tx.type === 'debit_withdrawal') {
              badgeText = 'Withdrawal';
              badgeBg = '#fef2f2';
              badgeColor = '#dc2626';
            }

            return (
              <View key={tx.id || tx._id} style={styles.txCard}>
                <View style={styles.txTopRow}>
                  <View style={[styles.typeBadge, { backgroundColor: badgeBg }]}>
                    <Text style={[styles.typeBadgeText, { color: badgeColor }]}>{badgeText}</Text>
                  </View>
                  <Text style={[styles.txAmount, { color: isCredit ? '#059669' : '#dc2626' }]}>
                    {isCredit ? `+₹${tx.amount}` : `-₹${tx.amount}`}
                  </Text>
                </View>

                <Text style={styles.txDesc}>{tx.description}</Text>

                {tx.candidateName ? (
                  <Text style={styles.txCandidate}>
                    👤 {tx.candidateName} {tx.closerUserName ? `• By ${tx.closerUserName}` : ''}
                  </Text>
                ) : null}

                <View style={styles.txBottomRow}>
                  <Text style={styles.txDate}>{dateStr}</Text>
                  <Text style={styles.txBalanceAfter}>Bal: ₹{Number(tx.balanceAfter || 0).toLocaleString('en-IN')}</Text>
                </View>
              </View>
            );
          })
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Request Withdrawal Modal */}
      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Request Withdrawal</Text>
            <Text style={styles.modalSubtitle}>
              Available Balance: <Text style={{ color: '#059669', fontWeight: '800' }}>₹{balance}</Text>
            </Text>

            {/* Amount input */}
            <Text style={styles.inputLabel}>Withdrawal Amount (₹)</Text>
            <TextInput
              style={styles.textInput}
              keyboardType="numeric"
              placeholder="e.g. 1000"
              placeholderTextColor="#94a3b8"
              value={withdrawAmount}
              onChangeText={setWithdrawAmount}
            />

            {/* Method switch */}
            <Text style={[styles.inputLabel, { marginTop: 12 }]}>Payout Method</Text>
            <View style={styles.methodToggleRow}>
              <TouchableOpacity
                style={[styles.methodBtn, payoutMethod === 'upi' && styles.methodBtnActive]}
                onPress={() => setPayoutMethod('upi')}
              >
                <Text style={[styles.methodBtnText, payoutMethod === 'upi' && styles.methodBtnTextActive]}>
                  📱 UPI (GPay/PhonePe)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.methodBtn, payoutMethod === 'bank' && styles.methodBtnActive]}
                onPress={() => setPayoutMethod('bank')}
              >
                <Text style={[styles.methodBtnText, payoutMethod === 'bank' && styles.methodBtnTextActive]}>
                  🏛️ Bank Account
                </Text>
              </TouchableOpacity>
            </View>

            {payoutMethod === 'upi' ? (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.inputLabel}>UPI ID (VPA)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. 9876543210@upi"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  value={upiId}
                  onChangeText={setUpiId}
                />
              </View>
            ) : (
              <View style={{ marginTop: 12, gap: 8 }}>
                <View>
                  <Text style={styles.inputLabel}>Account Number</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Account Number"
                    placeholderTextColor="#94a3b8"
                    value={accountNumber}
                    onChangeText={setAccountNumber}
                  />
                </View>
                <View>
                  <Text style={styles.inputLabel}>IFSC Code</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. HDFC0001234"
                    placeholderTextColor="#94a3b8"
                    autoCapitalize="characters"
                    value={ifscCode}
                    onChangeText={setIfscCode}
                  />
                </View>
              </View>
            )}

            <View style={styles.modalActionRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
                activeOpacity={0.7}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleWithdrawSubmit}
                disabled={submitting}
                activeOpacity={0.8}
              >
                <Text style={styles.submitBtnText}>{submitting ? 'Submitting...' : 'Submit Request'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, color: '#64748b', fontWeight: '600' },
  scrollContent: { padding: 16 },
  heroCard: {
    backgroundColor: '#064e3b',
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
  },
  heroLabel: { color: '#a7f3d0', fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  heroAmount: { color: '#ffffff', fontSize: 36, fontWeight: '900', marginTop: 8 },
  heroStatsRow: {
    flexDirection: 'row',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'space-between',
  },
  heroStatItem: { flex: 1 },
  statDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.15)', marginHorizontal: 12 },
  statSubLabel: { color: '#cbd5e1', fontSize: 11, fontWeight: '600' },
  statSubValue: { color: '#ffffff', fontSize: 18, fontWeight: '800', marginTop: 2 },
  withdrawBtn: {
    backgroundColor: '#10b981',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 18,
  },
  withdrawBtnDisabled: { backgroundColor: '#475569', opacity: 0.6 },
  withdrawBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 15 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  sectionCount: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyIcon: { fontSize: 36, marginBottom: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#334155', marginBottom: 4 },
  emptySub: { fontSize: 13, color: '#94a3b8', textAlign: 'center', lineHeight: 18 },
  txCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  txTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  typeBadgeText: { fontSize: 11, fontWeight: '700' },
  txAmount: { fontSize: 16, fontWeight: '900' },
  txDesc: { fontSize: 13, fontWeight: '700', color: '#1e293b' },
  txCandidate: { fontSize: 12, color: '#64748b', marginTop: 3 },
  txBottomRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  txDate: { fontSize: 11, color: '#94a3b8' },
  txBalanceAfter: { fontSize: 11, fontWeight: '700', color: '#475569' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#ffffff', borderRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  modalSubtitle: { fontSize: 13, color: '#64748b', marginTop: 2, marginBottom: 14 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 4 },
  textInput: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, fontWeight: '600', color: '#0f172a' },
  methodToggleRow: { flexDirection: 'row', gap: 8 },
  methodBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0', alignItems: 'center', backgroundColor: '#f8fafc' },
  methodBtnActive: { borderColor: '#059669', backgroundColor: '#ecfdf5' },
  methodBtnText: { fontSize: 12, fontWeight: '700', color: '#64748b' },
  methodBtnTextActive: { color: '#065f46' },
  modalActionRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 18 },
  cancelBtn: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1' },
  cancelBtnText: { color: '#475569', fontWeight: '700' },
  submitBtn: { paddingVertical: 10, paddingHorizontal: 20, borderRadius: 10, backgroundColor: '#059669' },
  submitBtnText: { color: '#ffffff', fontWeight: '800' },
});

