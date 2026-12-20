import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Alert,
  Linking,
} from 'react-native';
import { theme } from '../../styles/theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { APPLICATION_STATUSES, HR_PIPELINE_STATUSES, WALLET_APPROVER_ROLES } from '../../constants/config';
import { DOCUMENT_STAGE_STATUSES } from '../../constants/leaderboardHelper';
import applicationService from '../../services/applicationService';
import apiClient from '../../services/api';

export default function UpdateStatusModal({
  visible,
  onClose,
  application,
  onUpdateStatus,
  onSuccess,
  userRole,
}) {
  const [selectedStatus, setSelectedStatus] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [offerLetterUrl, setOfferLetterUrl] = useState('');
  const [offeredCtc, setOfferedCtc] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resolvedRole, setResolvedRole] = useState(userRole || '');

  useEffect(() => {
    if (userRole) {
      setResolvedRole(String(userRole).toLowerCase().trim());
      return;
    }
    AsyncStorage.getItem('@admin_user')
      .then((raw) => {
        const u = raw ? JSON.parse(raw) : null;
        if (u?.role) setResolvedRole(String(u.role).toLowerCase().trim());
      })
      .catch(() => {});
  }, [userRole, visible]);

  const canApproveWallet = WALLET_APPROVER_ROLES.includes(resolvedRole);
  const availableStatuses = canApproveWallet ? APPLICATION_STATUSES : HR_PIPELINE_STATUSES;

  useEffect(() => {
    if (application) {
      setSelectedStatus(application.status || 'Applied');
      setAdminNotes(application.adminNotes || '');
      setRejectionReason(application.rejectionReason || '');
      let oUrl = application.offerLetterUrl || '';
      let oCtc = application.offeredCtc || '';
      let oDate = application.offerJoiningDate || '';
      let oSelected = application.selectedDate || application.selectionDate || '';
      if (!oSelected && (application.selectedAt || application.closedAt)) {
        const sd = new Date(application.selectedAt || application.closedAt);
        if (!isNaN(sd.getTime())) {
          const sy = sd.getFullYear();
          const sm = String(sd.getMonth() + 1).padStart(2, '0');
          const sday = String(sd.getDate()).padStart(2, '0');
          oSelected = `${sy}-${sm}-${sday}`;
        }
      }

      const notesStr = application.adminNotes || '';
      if (typeof notesStr === 'string') {
        const m = notesStr.match(/\[OFFER:(\{.*?\})\]/);
        if (m) {
          try {
            const p = JSON.parse(m[1]);
            if (!oUrl && p.url) oUrl = p.url;
            if (!oCtc && p.ctc) oCtc = p.ctc;
            if (!oDate && p.date) oDate = p.date;
            if (!oSelected && p.selectedDate) oSelected = p.selectedDate;
          } catch (e) {}
        }
      }

      setOfferLetterUrl(typeof oUrl === 'string' ? oUrl : String(oUrl || ''));
      setOfferedCtc(typeof oCtc === 'string' ? oCtc : String(oCtc || ''));
      setSelectedDate(typeof oSelected === 'string' ? oSelected : String(oSelected || ''));
      setJoiningDate(typeof oDate === 'string' ? oDate : String(oDate || ''));
      setError('');
    }
  }, [application, visible]);

  if (!application) return null;

  const isSelectedOrClosed =
    String(selectedStatus || '').toLowerCase().includes('select') ||
    String(selectedStatus || '').toLowerCase().includes('closed') ||
    String(selectedStatus || '').toLowerCase().includes('join') ||
    String(selectedStatus || '').toLowerCase().includes('process finished');

  const isRejectedStatus = String(selectedStatus || '').toLowerCase().trim() === 'rejected';

  const handleSubmit = async () => {
    if (!selectedStatus) {
      setError('Please choose a status');
      return;
    }
    const cleanRejReason = String(rejectionReason || adminNotes || '').trim();
    if (isRejectedStatus && cleanRejReason.length < 2) {
      setError('Please enter a Rejection Reason before marking as Rejected.');
      return;
    }
    const appId = application?.id || application?._id;
    if (!appId) {
      setError('Application ID is missing');
      return;
    }

    setLoading(true);
    setError('');
    try {
      let cleanOfferUrl = String(offerLetterUrl || '').trim();
      if (cleanOfferUrl.includes('res.cloudinary.com')) {
        cleanOfferUrl = cleanOfferUrl.replace('/raw/upload/', '/image/upload/');
        if (cleanOfferUrl.toLowerCase().endsWith('.pdf')) {
          cleanOfferUrl = cleanOfferUrl.replace(/\.pdf$/i, '.jpg');
        }
      }

      let finalAdminNotes = String(adminNotes || '').trim();
      const strCtc = String(offeredCtc || '').trim();
      const strJoining = String(joiningDate || '').trim();
      const strSelected = String(selectedDate || '').trim();

      if (cleanOfferUrl) {
        const offerTag = `[OFFER:${JSON.stringify({
          url: cleanOfferUrl,
          ctc: strCtc,
          date: strJoining,
          selectedDate: strSelected,
        })}]`;
        if (finalAdminNotes.includes('[OFFER:')) {
          finalAdminNotes = finalAdminNotes.replace(/\[OFFER:.*?\]/, offerTag).trim();
        } else {
          finalAdminNotes = finalAdminNotes ? `${finalAdminNotes} ${offerTag}` : offerTag;
        }
      }

      const extraPayload = {
        offerLetterUrl: cleanOfferUrl,
        offeredCtc: strCtc,
        joiningDate: strJoining,
        selectedDate: strSelected,
        ...(isRejectedStatus ? { rejectionReason: cleanRejReason } : {}),
      };
      if (isRejectedStatus && !finalAdminNotes) {
        finalAdminNotes = `Rejected: ${cleanRejReason}`;
      }

      if (typeof onUpdateStatus === 'function') {
        await onUpdateStatus(appId, selectedStatus, finalAdminNotes, extraPayload);
      } else {
        await applicationService.updateApplicationStatus(appId, selectedStatus, finalAdminNotes, null, extraPayload);
      }

      if (typeof onSuccess === 'function') {
        onSuccess();
      } else if (typeof onClose === 'function') {
        onClose();
      }
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Failed to update status');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <View style={styles.header}>
            <View>
              <Text style={styles.headerTitle}>Update Application Status</Text>
              <Text style={styles.candidateSub}>
                {application.candidateName} • {application.jobTitle}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>Application Status *</Text>
            <View style={styles.statusChipsGrid}>
              {availableStatuses
                .filter((st) => !DOCUMENT_STAGE_STATUSES.includes(st))
                .map((st) => {
                  const isSelected = selectedStatus === st;
                  return (
                    <TouchableOpacity
                      key={st}
                      style={[styles.statusChip, isSelected && styles.statusChipSelected]}
                      onPress={() => setSelectedStatus(st)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.statusChipText, isSelected && styles.statusChipTextSelected]}>
                        {st}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
            </View>

            {/* Document Submitted Stages (Stays under Document Submitted) */}
            <View style={styles.docStagesBox}>
              <Text style={styles.docStagesTitle}>📄 Document Submitted Statuses (Stays under Document Submitted)</Text>
              <View style={styles.statusChipsGrid}>
                {DOCUMENT_STAGE_STATUSES.map((st) => {
                  const isSelected = selectedStatus === st;
                  return (
                    <TouchableOpacity
                      key={st}
                      style={[styles.docStageChip, isSelected && styles.docStageChipSelected]}
                      onPress={() => setSelectedStatus(st)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.docStageChipText, isSelected && styles.docStageChipTextSelected]}>
                        ↳ {st}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
            {!canApproveWallet && (
              <Text style={{ fontSize: 11, color: '#64748b', marginTop: 4, marginBottom: 6 }}>
                Note: Joined in Manipal/Cracket Training & Loan Process Finished are approved by Admin / BM / TL.
              </Text>
            )}

            {/* Rejection Reason (Mandatory when Rejected) */}
            {isRejectedStatus && (
              <View style={styles.rejectionBox}>
                <Text style={styles.rejectionTitle}>❌ Rejection Reason * (Required)</Text>
                <View style={styles.rejectionChipGrid}>
                  {['Not Interested', 'Not Eligible / Age Limit', 'Did Not Attend Interview', 'Location Issue', 'Communication Issue', 'Fake / Duplicate'].map((r) => {
                    const active = rejectionReason === r;
                    return (
                      <TouchableOpacity
                        key={r}
                        onPress={() => {
                          setRejectionReason(r);
                          setError('');
                        }}
                        style={[styles.rejectionChip, active && styles.rejectionChipActive]}
                      >
                        <Text style={[styles.rejectionChipText, active && styles.rejectionChipTextActive]}>
                          {r}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <TextInput
                  style={styles.rejectionInput}
                  multiline
                  numberOfLines={3}
                  placeholder="Enter exact reason for rejecting this candidate..."
                  placeholderTextColor="#94a3b8"
                  value={rejectionReason}
                  onChangeText={(t) => {
                    setRejectionReason(t);
                    setError('');
                  }}
                />
              </View>
            )}

            {/* Offer Letter & Details if Candidate is Selected */}
            {isSelectedOrClosed && (
              <View style={styles.offerLetterBox}>
                <Text style={styles.offerLetterTitle}>📄 Candidate Offer Letter & Details</Text>

                <Text style={styles.offerSubLabel}>Offer Letter Document URL / Link:</Text>
                <TextInput
                  style={styles.offerInput}
                  placeholder="https://... (Drive, Cloudinary or PDF Link)"
                  placeholderTextColor="#94a3b8"
                  value={offerLetterUrl}
                  onChangeText={setOfferLetterUrl}
                  autoCapitalize="none"
                />

                {application.offerLetterUrl ? (
                  <TouchableOpacity
                    style={styles.viewExistingBtn}
                    onPress={() => Linking.openURL(application.offerLetterUrl)}
                  >
                    <Text style={styles.viewExistingText}>✓ View Existing Offer Letter ↗</Text>
                  </TouchableOpacity>
                ) : null}

                <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.offerSubLabel}>Offered CTC (₹):</Text>
                    <TextInput
                      style={styles.offerInput}
                      placeholder="e.g. 3,50,000"
                      placeholderTextColor="#94a3b8"
                      value={offeredCtc}
                      onChangeText={setOfferedCtc}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.offerSubLabel}>Selected Date (Optional):</Text>
                    <TextInput
                      style={styles.offerInput}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor="#94a3b8"
                      value={selectedDate}
                      onChangeText={setSelectedDate}
                    />
                  </View>
                </View>

                <View style={{ marginTop: 8 }}>
                  <Text style={styles.offerSubLabel}>Joining Date (Optional):</Text>
                  <TextInput
                    style={styles.offerInput}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#94a3b8"
                    value={joiningDate}
                    onChangeText={setJoiningDate}
                  />
                </View>
              </View>
            )}

            <Text style={[styles.label, { marginTop: 14 }]}>Admin / HR Notes</Text>
            <TextInput
              style={styles.notesInput}
              multiline
              numberOfLines={3}
              placeholder="Add feedback, screening notes or next steps..."
              placeholderTextColor="#94a3b8"
              value={adminNotes}
              onChangeText={setAdminNotes}
            />
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity onPress={onClose} style={styles.cancelBtn} disabled={loading}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSubmit} style={styles.saveBtn} disabled={loading}>
              {loading ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.saveText}>Save Status</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialog: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '90%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    backgroundColor: '#ffffff',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  candidateSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '600',
  },
  rejectionBox: {
    marginTop: 14,
    backgroundColor: '#fef2f2',
    borderWidth: 1.5,
    borderColor: '#fca5a5',
    borderRadius: 12,
    padding: 12,
  },
  rejectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#b91c1c',
    marginBottom: 8,
  },
  rejectionChipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  rejectionChip: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  rejectionChipActive: {
    backgroundColor: '#dc2626',
    borderColor: '#dc2626',
  },
  rejectionChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#991b1b',
  },
  rejectionChipTextActive: {
    color: '#ffffff',
  },
  rejectionInput: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 8,
    padding: 10,
    minHeight: 72,
    textAlignVertical: 'top',
    fontSize: 13,
    color: '#0f172a',
  },
  closeBtn: {
    padding: 6,
  },
  closeText: {
    fontSize: 18,
    color: '#64748b',
    fontWeight: '700',
  },
  body: {
    padding: 18,
  },
  errorBox: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 12,
    fontWeight: '600',
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
  },
  statusChipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  statusChipSelected: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  statusChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  statusChipTextSelected: {
    color: '#ffffff',
  },
  offerLetterBox: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1.5,
    borderColor: '#86efac',
    borderRadius: 10,
    padding: 12,
    marginTop: 14,
  },
  offerLetterTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#047857',
    marginBottom: 8,
  },
  offerSubLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 4,
  },
  offerInput: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12.5,
    color: '#0f172a',
  },
  viewExistingBtn: {
    marginTop: 6,
    alignSelf: 'flex-start',
  },
  viewExistingText: {
    fontSize: 11.5,
    color: '#2563eb',
    fontWeight: '700',
  },
  notesInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
    textAlignVertical: 'top',
    minHeight: 70,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 10,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  cancelText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  saveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#0f172a',
    minWidth: 100,
    alignItems: 'center',
  },
  saveText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  docStagesBox: {
    backgroundColor: '#ecfeff',
    borderWidth: 1,
    borderColor: '#67e8f9',
    borderRadius: 10,
    padding: 10,
    marginTop: 8,
    marginBottom: 8,
  },
  docStagesTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0e7490',
    marginBottom: 8,
  },
  docStageChip: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#a5f3fc',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  docStageChipSelected: {
    backgroundColor: '#0891b2',
    borderColor: '#0891b2',
  },
  docStageChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0e7490',
  },
  docStageChipTextSelected: {
    color: '#ffffff',
  },
});
