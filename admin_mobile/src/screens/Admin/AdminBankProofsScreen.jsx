import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Modal,
  Image,
  Linking,
} from 'react-native';
import bankProofService from '../../services/bankProofService';
import { ACTIVE_API_URL } from '../../constants/config';

export default function AdminBankProofsScreen({ currentUser, branch }) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [proofs, setProofs] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0, approvedAmount: 0, pendingAmount: 0 });
  const [todayBranchStats, setTodayBranchStats] = useState(null);
  const [selectedBranch, setSelectedBranch] = useState('all'); // 'all' | 'Krishnagiri' | 'Bengaluru'
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);

  const effectiveBranch = branch || (selectedBranch !== 'all' ? selectedBranch : undefined);
  const isBranchManager = currentUser?.role === 'branch_manager' || !!branch;

  // Strict Branch Filtering guarantee on mobile
  const filteredProofs = useMemo(() => {
    if (!effectiveBranch || effectiveBranch === 'all') return proofs;
    const isBlr = /(bengaluru|bangalore)/i.test(effectiveBranch);
    return proofs.filter(p => {
      const pb = (p.branch || '').toLowerCase();
      if (isBlr) {
        return pb.includes('bengaluru') || pb.includes('bangalore');
      }
      return !pb.includes('bengaluru') && !pb.includes('bangalore');
    });
  }, [proofs, effectiveBranch]);

  const displayStats = useMemo(() => {
    if (!effectiveBranch || effectiveBranch === 'all') return stats;
    return {
      total: filteredProofs.length,
      pending: filteredProofs.filter(p => p.status === 'pending').length,
      approved: filteredProofs.filter(p => p.status === 'approved').length,
      rejected: filteredProofs.filter(p => p.status === 'rejected').length,
      approvedAmount: filteredProofs.filter(p => p.status === 'approved').reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
      pendingAmount: filteredProofs.filter(p => p.status === 'pending').reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
    };
  }, [stats, filteredProofs, effectiveBranch]);

  const loadProofs = useCallback(async () => {
    try {
      const data = await bankProofService.getAdminProofs({
        status: statusFilter,
        q: searchQuery.trim(),
        branch: effectiveBranch,
      });
      setProofs(data.proofs || []);
      setStats(data.stats || { total: 0, pending: 0, approved: 0, rejected: 0, approvedAmount: 0, pendingAmount: 0 });
      setTodayBranchStats(data.todayBranchStats || null);
    } catch (err) {
      console.warn('Error loading admin bank proofs:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter, searchQuery, effectiveBranch]);

  useEffect(() => {
    loadProofs();
  }, [loadProofs]);

  const onRefresh = () => {
    setRefreshing(true);
    loadProofs();
  };

  const handleVerify = (id, newStatus) => {
    const actionWord = newStatus === 'approved' ? 'Approve' : newStatus === 'rejected' ? 'Reject' : 'Reset';
    const resolvedBranch = effectiveBranch || (currentUser?.branch ? (/(bengaluru|bangalore)/i.test(currentUser.branch) ? 'Bengaluru' : 'Krishnagiri') : '');
    const roleTitle = isBranchManager ? `${resolvedBranch} Branch Manager` : 'Super Admin';
    const verifiedByName = currentUser?.name ? `${currentUser.name} (${roleTitle})` : roleTitle;
    const verifiedByRole = isBranchManager ? 'branch_manager' : 'admin';

    Alert.alert(
      `${actionWord} Payment Proof`,
      `Are you sure you want to mark this transaction as ${newStatus.toUpperCase()}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Yes, ${actionWord}`,
          style: newStatus === 'rejected' ? 'destructive' : 'default',
          onPress: async () => {
            try {
              setActionLoadingId(id);
              await bankProofService.verifyProof(
                id,
                newStatus,
                '',
                currentUser?.id || currentUser?._id || (isBranchManager ? 'branch_manager' : 'Admin'),
                verifiedByName,
                verifiedByRole
              );
              loadProofs();
            } catch (err) {
              Alert.alert('Error', err.message || 'Failed to update status');
            } finally {
              setActionLoadingId(null);
            }
          },
        },
      ]
    );
  };

  const handleDeleteProof = (id, candidateName) => {
    Alert.alert(
      'Delete Payment Proof',
      `Are you sure you want to permanently delete the payment proof for ${candidateName || 'this candidate'}? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setActionLoadingId(id);
              await bankProofService.deleteProof(id);
              Alert.alert('Deleted', 'Payment proof deleted successfully.');
              loadProofs();
            } catch (err) {
              Alert.alert('Error', err.message || 'Failed to delete payment proof');
            } finally {
              setActionLoadingId(null);
            }
          },
        },
      ]
    );
  };

  const getFullReceiptUrl = (img) => {
    if (!img) return '';
    if (img.startsWith('http://') || img.startsWith('https://')) return img;
    return `${ACTIVE_API_URL}${img.startsWith('/') ? '' : '/'}${img}`;
  };

  const handleDownloadReceipt = (img) => {
    const url = getFullReceiptUrl(img);
    if (!url) {
      Alert.alert('Error', 'No receipt image URL found.');
      return;
    }
    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'Unable to open receipt image for download.');
    });
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Loading FIC Bank Proofs...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0284c7']} />}
    >
      {/* Top Banner */}
      <View style={styles.headerBanner}>
        <Text style={styles.headerTitle}>
          {effectiveBranch ? `🏦 FIC Bank Proofs - ${effectiveBranch} Branch` : '🏦 FIC Bank Payment Proofs Central'}
        </Text>
        <Text style={styles.headerSub}>
          {effectiveBranch
            ? `Verify candidate direct fee transfers (₹5,000, ₹6,000, etc.) from ${effectiveBranch} branch HRs.`
            : 'Verify candidate direct fee transfers against company bank statements. Track Krishnagiri & Bengaluru live.'}
        </Text>
      </View>

      {/* Today's Branch Approvals Breakdown for Admin */}
      {!branch && todayBranchStats && (
        <View style={styles.todaySection}>
          <View style={styles.todaySectionHeader}>
            <Text style={styles.todaySectionTitle}>🏢 Today's Branch Approvals (IST)</Text>
            <View style={styles.todayTotalBadge}>
              <Text style={styles.todayTotalBadgeText}>
                Approved: {todayBranchStats.todayTotalApprovedCount || 0} (₹{(todayBranchStats.todayTotalApprovedAmount || 0).toLocaleString('en-IN')})
              </Text>
            </View>
          </View>

          {/* Krishnagiri Card */}
          <View style={[styles.branchMetricCard, { backgroundColor: '#f0fdfa', borderColor: '#5eead4' }]}>
            <View style={styles.branchMetricHeader}>
              <Text style={[styles.branchTitle, { color: '#0f766e' }]}>📍 Krishnagiri Branch</Text>
              <View style={[styles.bmBadge, { backgroundColor: '#0f766e' }]}>
                <Text style={styles.bmBadgeText}>Manager: Agila</Text>
              </View>
            </View>

            <View style={styles.branchNumbersGrid}>
              <View style={styles.branchNumberBox}>
                <Text style={styles.branchNumberLabel}>TODAY APPROVED</Text>
                <Text style={[styles.branchNumberValue, { color: '#0f766e' }]}>
                  {todayBranchStats.krishnagiri?.todayApprovedCount || 0} proofs
                </Text>
                <Text style={[styles.branchNumberAmount, { color: '#047857' }]}>
                  ₹{(todayBranchStats.krishnagiri?.todayApprovedAmount || 0).toLocaleString('en-IN')}
                </Text>
              </View>
              <View style={styles.branchNumberBox}>
                <Text style={styles.branchNumberLabel}>PENDING QUEUE</Text>
                <Text style={[styles.branchNumberValue, { color: '#d97706' }]}>
                  {todayBranchStats.krishnagiri?.pendingCount || 0} proofs
                </Text>
                <Text style={[styles.branchNumberAmount, { color: '#b45309' }]}>
                  ₹{(todayBranchStats.krishnagiri?.pendingAmount || 0).toLocaleString('en-IN')}
                </Text>
              </View>
            </View>
          </View>

          {/* Bengaluru Card */}
          <View style={[styles.branchMetricCard, { backgroundColor: '#fdf4ff', borderColor: '#f0abfc', marginTop: 8 }]}>
            <View style={styles.branchMetricHeader}>
              <Text style={[styles.branchTitle, { color: '#86198f' }]}>📍 Bengaluru Branch</Text>
              <View style={[styles.bmBadge, { backgroundColor: '#86198f' }]}>
                <Text style={styles.bmBadgeText}>Manager: Dhanush</Text>
              </View>
            </View>

            <View style={styles.branchNumbersGrid}>
              <View style={styles.branchNumberBox}>
                <Text style={styles.branchNumberLabel}>TODAY APPROVED</Text>
                <Text style={[styles.branchNumberValue, { color: '#86198f' }]}>
                  {todayBranchStats.bengaluru?.todayApprovedCount || 0} proofs
                </Text>
                <Text style={[styles.branchNumberAmount, { color: '#047857' }]}>
                  ₹{(todayBranchStats.bengaluru?.todayApprovedAmount || 0).toLocaleString('en-IN')}
                </Text>
              </View>
              <View style={styles.branchNumberBox}>
                <Text style={styles.branchNumberLabel}>PENDING QUEUE</Text>
                <Text style={[styles.branchNumberValue, { color: '#d97706' }]}>
                  {todayBranchStats.bengaluru?.pendingCount || 0} proofs
                </Text>
                <Text style={[styles.branchNumberAmount, { color: '#b45309' }]}>
                  ₹{(todayBranchStats.bengaluru?.pendingAmount || 0).toLocaleString('en-IN')}
                </Text>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* KPI Stats Grid */}
      <View style={styles.kpiGrid}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Total Proofs</Text>
          <Text style={styles.kpiValue}>{displayStats.total}</Text>
        </View>
        <View style={[styles.kpiCard, { borderColor: '#fde68a', backgroundColor: '#fffbeb' }]}>
          <Text style={[styles.kpiLabel, { color: '#b45309' }]}>⏳ Pending</Text>
          <Text style={[styles.kpiValue, { color: '#d97706' }]}>{displayStats.pending}</Text>
        </View>
        <View style={[styles.kpiCard, { borderColor: '#bbf7d0', backgroundColor: '#f0fdf4' }]}>
          <Text style={[styles.kpiLabel, { color: '#15803d' }]}>✅ Verified</Text>
          <Text style={[styles.kpiValue, { color: '#16a34a' }]}>{displayStats.approved}</Text>
        </View>
        <View style={[styles.kpiCard, { borderColor: '#fed7aa', backgroundColor: '#fff7ed' }]}>
          <Text style={[styles.kpiLabel, { color: '#c2410c' }]}>Approved (₹)</Text>
          <Text style={[styles.kpiValue, { color: '#ea580c', fontSize: 16 }]}>
            ₹{displayStats.approvedAmount.toLocaleString('en-IN')}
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

        {!branch && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.branchPillsRow}>
            {[
              { id: 'all', label: 'All Branches' },
              { id: 'Krishnagiri', label: '📍 Krishnagiri' },
              { id: 'Bengaluru', label: '📍 Bengaluru' },
            ].map((b) => (
              <TouchableOpacity
                key={b.id}
                style={[
                  styles.branchPill,
                  selectedBranch === b.id && styles.branchPillActive,
                ]}
                onPress={() => setSelectedBranch(b.id)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.branchPillText,
                    selectedBranch === b.id && styles.branchPillTextActive,
                  ]}
                >
                  {b.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.statusPills}>
          {[
            { id: 'all', label: `ALL (${displayStats.total})` },
            { id: 'pending', label: `PENDING (${displayStats.pending})` },
            { id: 'approved', label: `VERIFIED (${displayStats.approved})` },
            { id: 'rejected', label: `REJECTED (${displayStats.rejected})` },
          ].map((tab) => (
            <TouchableOpacity
              key={tab.id}
              style={[
                styles.statusPill,
                statusFilter === tab.id && styles.statusPillActive,
              ]}
              onPress={() => setStatusFilter(tab.id)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.statusPillText,
                  statusFilter === tab.id && styles.statusPillTextActive,
                ]}
              >
                {tab.label}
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
            <Text style={styles.emptySub}>No transactions match the selected filters for {effectiveBranch ? `${effectiveBranch} Branch` : 'this search'}.</Text>
          </View>
        ) : (
          filteredProofs.map((p, idx) => {
            const isApproved = p.status === 'approved';
            const isRejected = p.status === 'rejected';
            const isActionLoading = actionLoadingId === p.id;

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
                    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 2 }}>
                      <Text style={styles.candidateName}>{p.candidateName}</Text>
                      <View style={[styles.branchPillBadge, p.branch === 'Bengaluru' ? { backgroundColor: '#fdf4ff', borderColor: '#f0abfc' } : { backgroundColor: '#f0fdfa', borderColor: '#99f6e4' }]}>
                        <Text style={[styles.branchPillBadgeText, p.branch === 'Bengaluru' ? { color: '#86198f' } : { color: '#0f766e' }]}>
                          📍 {p.branch || 'Krishnagiri'}
                        </Text>
                      </View>
                    </View>
                    {p.candidatePhone ? <Text style={styles.phoneText}>📞 {p.candidatePhone}</Text> : null}
                    <Text style={styles.hrText}>
                      HR: <Text style={{ fontWeight: '800', color: '#0284c7' }}>{p.hrName}</Text> ({p.hrCode || 'HR'})
                    </Text>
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

                {/* Payer Account Box */}
                <View style={styles.payerBox}>
                  <Text style={styles.payerLabel}>Payer Account Holder Name:</Text>
                  <Text style={styles.payerVal}>{p.accountHolderName}</Text>
                  <Text style={styles.paymentModeText}>Mode: {p.paymentMode || 'UPI'}</Text>
                </View>

                {/* UTR Number & View Receipt */}
                <View style={styles.utrRow}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.utrLabel}>UTR / Ref No:</Text>
                    <Text style={styles.utrVal} numberOfLines={1}>{p.utrNumber}</Text>
                  </View>
                  {p.screenshotUrl ? (
                    <TouchableOpacity
                      style={styles.btnViewReceipt}
                      onPress={() => setSelectedImage(p.screenshotUrl)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.btnViewReceiptText}>👁️ View Receipt</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.noReceiptBadge}>
                      <Text style={styles.noReceiptText}>No Receipt</Text>
                    </View>
                  )}
                </View>

                {/* Date & Job */}
                <View style={styles.metaRow}>
                  <Text style={styles.dateText}>Date: {p.paymentDate || p.createdAt?.split('T')[0]}</Text>
                  {p.jobTitle ? <Text style={styles.jobText}>Role: {p.jobTitle}</Text> : null}
                </View>

                {/* Verified By Details */}
                {isApproved && (
                  <View style={styles.verifiedRow}>
                    <Text style={styles.verifiedRowText}>
                      ✓ Approved by {p.verifiedByName || 'Super Admin'}
                      {p.verifiedAt ? ` on ${p.verifiedAt.split('T')[0]}` : ''}
                    </Text>
                  </View>
                )}
                {isRejected && (
                  <View style={[styles.verifiedRow, { backgroundColor: '#fee2e2' }]}>
                    <Text style={[styles.verifiedRowText, { color: '#b91c1c' }]}>
                      ✕ Rejected{p.verifiedByName ? ` by ${p.verifiedByName}` : ''}: {p.adminNote || 'UTR not verified'}
                    </Text>
                  </View>
                )}

                {/* Action Buttons */}
                <View style={styles.actionRow}>
                  {p.status === 'pending' ? (
                    <>
                      <TouchableOpacity
                        style={[styles.btnAction, styles.btnApprove]}
                        onPress={() => handleVerify(p.id, 'approved')}
                        disabled={isActionLoading}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.btnActionText}>✓ Confirm / Approve</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.btnAction, styles.btnReject]}
                        onPress={() => handleVerify(p.id, 'rejected')}
                        disabled={isActionLoading}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.btnActionText, { color: '#b91c1c' }]}>✕ Reject</Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <TouchableOpacity
                      style={[styles.btnAction, styles.btnReset]}
                      onPress={() => handleVerify(p.id, 'pending')}
                      disabled={isActionLoading}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.btnActionText, { color: '#64748b' }]}>Reset to Pending</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[styles.btnAction, styles.btnDelete]}
                    onPress={() => handleDeleteProof(p.id, p.candidateName)}
                    disabled={isActionLoading}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.btnActionText, { color: '#dc2626' }]}>🗑️ Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* Fullscreen Receipt Image Modal */}
      <Modal
        visible={!!selectedImage}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectedImage(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalHeaderTitle}>📄 Payment Proof Receipt</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TouchableOpacity
                  style={styles.modalDownloadBtn}
                  onPress={() => handleDownloadReceipt(selectedImage)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.modalDownloadText}>⬇️ Download</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.modalCloseBtn}
                  onPress={() => setSelectedImage(null)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.modalCloseText}>✕ Close</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.modalBody}>
              {selectedImage ? (
                <Image
                  source={{
                    uri: getFullReceiptUrl(selectedImage),
                  }}
                  style={styles.receiptImage}
                  resizeMode="contain"
                />
              ) : null}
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
    backgroundColor: '#0284c7',
    margin: 14,
    borderRadius: 16,
    padding: 16,
  },
  headerTitle: { fontSize: 18, fontWeight: '900', color: '#ffffff', marginBottom: 4 },
  headerSub: { fontSize: 12, color: '#e0f2fe', lineHeight: 18 },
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
    borderColor: '#0284c7',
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
  hrText: { fontSize: 11, color: '#475569', marginTop: 2 },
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
  payerVal: { fontSize: 13, fontWeight: '900', color: '#0f172a' },
  paymentModeText: { fontSize: 10, color: '#64748b', marginTop: 2 },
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
  utrBox: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 8,
    borderRadius: 8,
    marginBottom: 8,
  },
  utrLabel: { fontSize: 10, color: '#64748b', fontWeight: '700' },
  utrVal: { fontSize: 13, fontWeight: '800', fontFamily: 'monospace', color: '#0f172a' },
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
  noReceiptBadge: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
  },
  noReceiptText: {
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalContainer: {
    width: '100%',
    maxHeight: '90%',
    backgroundColor: '#0f172a',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#334155',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#1e293b',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  modalHeaderTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#ffffff',
  },
  modalCloseBtn: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  modalCloseText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#ffffff',
  },
  modalDownloadBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  modalDownloadText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#ffffff',
  },
  modalBody: {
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
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  dateText: { fontSize: 11, color: '#94a3b8' },
  jobText: { fontSize: 11, color: '#0284c7', fontWeight: '700' },
  actionRow: { flexDirection: 'row', gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  btnAction: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnApprove: { backgroundColor: '#16a34a' },
  btnReject: { backgroundColor: '#fee2e2', borderWidth: 1, borderColor: '#fca5a5' },
  btnReset: { backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#cbd5e1' },
  btnDelete: { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fca5a5' },
  btnActionText: { fontSize: 12, fontWeight: '800', color: '#ffffff' },

  /* Branch Tracking Styles */
  todaySection: {
    marginHorizontal: 14,
    marginBottom: 14,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
  },
  todaySectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    flexWrap: 'wrap',
    gap: 6,
  },
  todaySectionTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0f172a',
  },
  todayTotalBadge: {
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#86efac',
  },
  todayTotalBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803d',
  },
  branchMetricCard: {
    borderRadius: 12,
    padding: 10,
    borderWidth: 1.5,
  },
  branchMetricHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  branchTitle: {
    fontSize: 13,
    fontWeight: '900',
  },
  bmBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  bmBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#ffffff',
  },
  branchNumbersGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  branchNumberBox: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  branchNumberLabel: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#64748b',
  },
  branchNumberValue: {
    fontSize: 14,
    fontWeight: '900',
    marginTop: 2,
  },
  branchNumberAmount: {
    fontSize: 11,
    fontWeight: '800',
    marginTop: 1,
  },
  branchPillsRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  branchPill: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    marginRight: 8,
  },
  branchPillActive: {
    backgroundColor: '#e0f2fe',
    borderColor: '#0284c7',
    borderWidth: 1.5,
  },
  branchPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  branchPillTextActive: {
    color: '#0369a1',
    fontWeight: '900',
  },
  branchPillBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  branchPillBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  verifiedRow: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 8,
  },
  verifiedRowText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#15803d',
  },
});
