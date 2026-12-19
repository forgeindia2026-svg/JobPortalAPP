import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  Image,
  TextInput,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import apiClient from '../../services/api';
import { ACTIVE_API_URL } from '../../constants/config';

const STATUS_BADGE = {
  pending_bm: { label: 'Pending BM', bg: '#fef3c7', text: '#b45309' },
  pending_admin: { label: 'BM Approved • Pending Admin', bg: '#dbeafe', text: '#1d4ed8' },
  approved: { label: 'Approved (1 PM+ Open)', bg: '#dcfce7', text: '#15803d' },
  consumed: { label: 'Half-Day Used ✓', bg: '#e2e8f0', text: '#334155' },
  rejected: { label: 'Rejected', bg: '#fee2e2', text: '#b91c1c' },
};

export default function UnlockApprovalsPanel({
  requests = [],
  userRole = 'admin',
  currentUser,
  onRefresh,
  onOpenProof,
}) {
  const [busyId, setBusyId] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [localProof, setLocalProof] = useState(null);
  const [rejectModal, setRejectModal] = useState(null); // { id, hrName }
  const [rejectReason, setRejectReason] = useState('');

  if (!requests || requests.length === 0) return null;

  const isAdmin = userRole === 'admin';
  const isBm = userRole === 'branch_manager';

  const pendingList = requests.filter((r) => ['pending_bm', 'pending_admin'].includes(r.status));
  const visibleList = showAll ? requests : (pendingList.length > 0 ? pendingList : requests.slice(0, 2));

  const openProof = (proof) => {
    if (onOpenProof) onOpenProof(proof);
    else setLocalProof(proof);
  };

  const resolveMediaUrl = (u) => {
    if (!u) return '';
    return u.startsWith('http') || u.startsWith('data:') ? u : `${ACTIVE_API_URL}${u}`;
  };

  const runAction = async (id, action, reasonText = '') => {
    setBusyId(id);
    try {
      const endpoint = action === 'bm-approve'
        ? `/api/hr-ops/attendance/unlock-requests/${id}/bm-approve`
        : action === 'admin-approve'
          ? `/api/hr-ops/attendance/unlock-requests/${id}/admin-approve`
          : `/api/hr-ops/attendance/unlock-requests/${id}/reject`;

      await apiClient.put(
        endpoint,
        action === 'reject'
          ? { rejectedBy: currentUser?.name || userRole, rejectionReason: reasonText || 'Proof unclear' }
          : { approvedBy: currentUser?.name || (isBm ? 'Branch Manager' : 'Super Admin') }
      );
      Alert.alert(
        'Success ✅',
        action === 'bm-approve'
          ? 'Approved by Branch Manager & sent to Super Admin!'
          : action === 'admin-approve'
            ? 'Half-Day Check-In Access granted (opens at 1:00 PM IST)!'
            : 'Request rejected.'
      );
      setRejectModal(null);
      setRejectReason('');
      if (onRefresh) await onRefresh();
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.error || err.message || 'Action failed');
    } finally {
      setBusyId('');
    }
  };

  return (
    <View style={[styles.wrap, pendingList.length > 0 ? styles.wrapPending : styles.wrapNormal]}>
      <View style={styles.topRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
          <Text style={styles.title}>🔒 9 PM Auto-Logout Unlock Requests</Text>
          {pendingList.length > 0 && (
            <View style={styles.countPill}>
              <Text style={styles.countText}>{pendingList.length}</Text>
            </View>
          )}
        </View>
        {requests.length > pendingList.length && (
          <TouchableOpacity onPress={() => setShowAll((v) => !v)} style={styles.histBtn}>
            <Text style={styles.histBtnText}>{showAll ? 'Pending Only' : `All (${requests.length})`}</Text>
          </TouchableOpacity>
        )}
      </View>

      {visibleList.map((r) => {
        const badge = STATUS_BADGE[r.status] || STATUS_BADGE.pending_bm;
        const canBmApprove = isBm && r.status === 'pending_bm';
        const canAdminApprove = isAdmin && ['pending_admin', 'pending_bm'].includes(r.status);
        const canReject = (isBm && r.status === 'pending_bm') || (isAdmin && ['pending_bm', 'pending_admin'].includes(r.status));
        const isBusy = busyId === r.id;

        return (
          <View key={r.id} style={styles.itemCard}>
            <View style={styles.itemHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.hrName}>{r.hrName}</Text>
                <Text style={styles.hrMeta}>
                  {r.referralCode || r.hrRole} • {r.branch || 'N/A'} • {r.autoLogoutDate}
                </Text>
              </View>
              <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                <Text style={[styles.badgeText, { color: badge.text }]}>{badge.label}</Text>
              </View>
            </View>

            <Text style={styles.reportLine}>
              Report: {r.autoLogoutReportSubmitted === true ? 'Submitted ✓' : r.autoLogoutReportSubmitted === false ? 'NOT Submitted ✕' : 'N/A'}
              {r.bmApprovedBy ? ` • BM: ${r.bmApprovedBy}` : ''}
            </Text>
            {r.emailNote ? <Text style={styles.noteLine}>📧 {r.emailNote}</Text> : null}
            {r.reason ? <Text style={styles.noteLine}>📝 {r.reason}</Text> : null}

            <View style={styles.proofBtns}>
              {r.letterPhotoUrl ? (
                <TouchableOpacity
                  onPress={() => openProof({ title: `${r.hrName} • BM Signed Letter`, photoUrl: r.letterPhotoUrl, time: r.autoLogoutDate, address: r.reason || 'Signed Letter' })}
                  style={[styles.proofBtn, { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }]}
                >
                  <Text style={[styles.proofBtnText, { color: '#1d4ed8' }]}>📄 View Letter</Text>
                </TouchableOpacity>
              ) : null}
              {r.emailProofUrl ? (
                <TouchableOpacity
                  onPress={() => openProof({ title: `${r.hrName} • Email Proof`, photoUrl: r.emailProofUrl, time: r.autoLogoutDate, address: r.emailNote || 'Email Sent Proof' })}
                  style={[styles.proofBtn, { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0' }]}
                >
                  <Text style={[styles.proofBtnText, { color: '#047857' }]}>📧 View Email</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {(canBmApprove || canAdminApprove || canReject) && (
              <View style={styles.actionRow}>
                {canBmApprove && (
                  <TouchableOpacity
                    disabled={isBusy}
                    onPress={() => runAction(r.id, 'bm-approve')}
                    style={[styles.actBtn, { backgroundColor: '#2563eb' }]}
                  >
                    {isBusy ? <ActivityIndicator size="small" color="#fff" /> : (
                      <Text style={styles.actBtnText}>✅ Approve Letter → Admin</Text>
                    )}
                  </TouchableOpacity>
                )}
                {canAdminApprove && (
                  <TouchableOpacity
                    disabled={isBusy}
                    onPress={() => runAction(r.id, 'admin-approve')}
                    style={[styles.actBtn, { backgroundColor: '#059669' }]}
                  >
                    {isBusy ? <ActivityIndicator size="small" color="#fff" /> : (
                      <Text style={styles.actBtnText}>
                        {r.status === 'pending_bm' ? '✅ Admin Approve (1 PM+)' : '🔓 Grant Half-Day Access'}
                      </Text>
                    )}
                  </TouchableOpacity>
                )}
                {canReject && (
                  <TouchableOpacity
                    disabled={isBusy}
                    onPress={() => { setRejectReason('Signed letter or email proof unclear'); setRejectModal({ id: r.id, hrName: r.hrName }); }}
                    style={styles.rejectBtn}
                  >
                    <Text style={styles.rejectBtnText}>✕ Reject</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        );
      })}

      {/* Fallback Lightbox if parent did not supply onOpenProof */}
      <Modal visible={Boolean(localProof)} transparent animationType="fade" onRequestClose={() => setLocalProof(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>{localProof?.title}</Text>
            {localProof?.photoUrl ? (
              <Image source={{ uri: resolveMediaUrl(localProof.photoUrl) }} style={styles.modalImg} resizeMode="contain" />
            ) : null}
            {localProof?.address ? <Text style={styles.modalNote}>{localProof.address}</Text> : null}
            <TouchableOpacity onPress={() => setLocalProof(null)} style={styles.modalClose}>
              <Text style={styles.modalCloseText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Reject Reason Modal */}
      <Modal visible={Boolean(rejectModal)} transparent animationType="fade" onRequestClose={() => setRejectModal(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Reject Unlock Request • {rejectModal?.hrName}</Text>
            <TextInput
              style={styles.rejectInput}
              placeholder="Enter rejection reason..."
              value={rejectReason}
              onChangeText={setRejectReason}
            />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <TouchableOpacity onPress={() => setRejectModal(null)} style={[styles.histBtn, { flex: 1, alignItems: 'center', paddingVertical: 10 }]}>
                <Text style={styles.histBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => runAction(rejectModal.id, 'reject', rejectReason)}
                style={[styles.actBtn, { flex: 1, backgroundColor: '#dc2626', paddingVertical: 10 }]}
              >
                <Text style={styles.actBtnText}>Confirm Reject</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 14, padding: 12, marginBottom: 14, borderWidth: 1.5 },
  wrapPending: { backgroundColor: '#fffbeb', borderColor: '#f59e0b' },
  wrapNormal: { backgroundColor: '#ffffff', borderColor: '#e2e8f0' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  title: { fontSize: 13.5, fontWeight: '900', color: '#0f172a' },
  countPill: { backgroundColor: '#dc2626', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  countText: { color: '#ffffff', fontSize: 11, fontWeight: '900' },
  histBtn: { borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#ffffff', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 },
  histBtnText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  itemCard: { backgroundColor: '#ffffff', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', padding: 10, marginTop: 8, gap: 6 },
  itemHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  hrName: { fontSize: 13.5, fontWeight: '800', color: '#0f172a' },
  hrMeta: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 10, fontWeight: '800' },
  reportLine: { fontSize: 11.5, fontWeight: '700', color: '#334155' },
  noteLine: { fontSize: 11.5, color: '#475569' },
  proofBtns: { flexDirection: 'row', gap: 8, marginTop: 2 },
  proofBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  proofBtnText: { fontSize: 11.5, fontWeight: '800' },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  actBtn: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  actBtnText: { color: '#ffffff', fontSize: 11.5, fontWeight: '900' },
  rejectBtn: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 9, backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca', justifyContent: 'center' },
  rejectBtnText: { color: '#b91c1c', fontSize: 11.5, fontWeight: '800' },
  modalBg: { flex: 1, backgroundColor: 'rgba(15,23,42,0.75)', justifyContent: 'center', padding: 16 },
  modalBox: { backgroundColor: '#ffffff', borderRadius: 14, padding: 14 },
  modalTitle: { fontSize: 14, fontWeight: '900', color: '#0f172a', marginBottom: 8 },
  modalImg: { width: '100%', height: 280, borderRadius: 10, backgroundColor: '#f1f5f9' },
  modalNote: { fontSize: 12, color: '#334155', marginTop: 8, fontWeight: '600' },
  modalClose: { marginTop: 12, backgroundColor: '#0f172a', borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  modalCloseText: { color: '#ffffff', fontWeight: '800', fontSize: 13 },
  rejectInput: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 10, fontSize: 13, color: '#0f172a', backgroundColor: '#f8fafc' },
});
