import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Image,
  ScrollView,
  ActivityIndicator,
  Alert,
  NativeModules,
  PermissionsAndroid,
  Platform,
  StyleSheet,
} from 'react-native';
import apiClient from '../../services/api';

const { GpsCamera } = NativeModules;

export default function AutoLogoutUnlockModal({
  visible,
  onClose,
  currentUser,
  autoLogoutLock,
  onSubmitted,
}) {
  const [letterPhotoBase64, setLetterPhotoBase64] = useState('');
  const [emailProofBase64, setEmailProofBase64] = useState('');
  const [emailNote, setEmailNote] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!visible || !autoLogoutLock?.isLocked) return null;

  const req = autoLogoutLock.unlockRequest;
  const reqStatus = req?.status || '';
  const isBmSelf = currentUser?.role === 'branch_manager';
  const canUploadNew = !req || reqStatus === 'rejected';

  const pickWithCamera = async (setter) => {
    try {
      if (Platform.OS === 'android') {
        const grant = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
        if (grant !== PermissionsAndroid.RESULTS.GRANTED) {
          Alert.alert('Permission Needed', 'Camera permission is required to capture letter photo.');
          return;
        }
      }
      if (!GpsCamera?.capturePlainPhoto) {
        Alert.alert('Unavailable', 'Camera module is not available.');
        return;
      }
      const res = await GpsCamera.capturePlainPhoto();
      if (res) setter(res);
    } catch (err) {
      if (!String(err?.message || '').toLowerCase().includes('cancel')) {
        Alert.alert('Camera Error', err?.message || 'Could not capture photo.');
      }
    }
  };

  const pickFromGallery = async (setter) => {
    try {
      if (!GpsCamera?.pickImageFromGallery) {
        Alert.alert('Unavailable', 'Gallery picker is not available.');
        return;
      }
      const res = await GpsCamera.pickImageFromGallery();
      if (res) setter(res);
    } catch (err) {
      if (!String(err?.message || '').toLowerCase().includes('cancel')) {
        Alert.alert('Gallery Error', err?.message || 'Could not select image.');
      }
    }
  };

  const handleSubmit = async () => {
    if (!letterPhotoBase64) {
      Alert.alert('Missing Letter Photo', 'Please capture or upload the Branch Manager signed letter photo.');
      return;
    }
    if (!emailProofBase64) {
      Alert.alert('Missing Email Proof', 'Please upload your Email Sent proof screenshot/photo.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiClient.post('/api/hr-ops/attendance/unlock-request', {
        hrId: currentUser?.id || currentUser?._id,
        hrName: currentUser?.name,
        hrRole: currentUser?.role,
        branch: currentUser?.branch,
        referralCode: currentUser?.referralCode,
        letterPhotoBase64,
        emailProofBase64,
        emailNote,
        reason,
      });
      setLetterPhotoBase64('');
      setEmailProofBase64('');
      setEmailNote('');
      setReason('');
      Alert.alert(
        'Submitted ✅',
        isBmSelf
          ? 'Signed letter & email proof sent to Super Admin for Half-Day Check-In approval!'
          : 'Signed letter & email proof submitted! Sent to Branch Manager for approval.'
      );
      if (onSubmitted) await onSubmitted(res?.data?.request);
      onClose();
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.error || err.message || 'Failed to submit unlock request');
    } finally {
      setSubmitting(false);
    }
  };

  const steps = [
    { label: '1. Letter+Email', done: ['pending_bm', 'pending_admin', 'approved', 'consumed'].includes(reqStatus) },
    ...(!isBmSelf ? [{ label: '2. BM Approve', done: ['pending_admin', 'approved', 'consumed'].includes(reqStatus) }] : []),
    { label: isBmSelf ? '2. Admin' : '3. Admin', done: ['approved', 'consumed'].includes(reqStatus) },
    { label: isBmSelf ? '3. 1 PM+ IN' : '4. 1 PM+ IN', done: Boolean(autoLogoutLock.canCheckInNow || reqStatus === 'consumed') },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>🔒 9 PM Auto-Logout • Half-Day Unlock</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <View style={styles.alertBox}>
              <Text style={styles.alertHeading}>
                ⏰ Forgot Check-Out Date: {autoLogoutLock.autoLogoutDate} (Marked Absent)
              </Text>
              <Text style={styles.alertSub}>
                Next day attendance opens only as Half Day (after 1:00 PM IST) after uploading BM-signed letter + Email proof and getting Branch Manager &amp; Super Admin approval.
              </Text>
            </View>

            <View style={styles.stepsRow}>
              {steps.map((st, idx) => (
                <View
                  key={idx}
                  style={[styles.stepPill, st.done && styles.stepPillDone]}
                >
                  <Text style={[styles.stepText, st.done && { color: '#15803d' }]}>
                    {st.done ? '✓ ' : '⏳ '}
                    {st.label}
                  </Text>
                </View>
              ))}
            </View>

            {!canUploadNew ? (
              <View style={[styles.statusCard, reqStatus === 'approved' ? styles.statusCardOk : styles.statusCardWait]}>
                <Text style={styles.statusMain}>{autoLogoutLock.lockReason}</Text>
                {req?.bmApprovedBy ? (
                  <Text style={styles.statusMeta}>✓ BM Approved by: {req.bmApprovedBy}</Text>
                ) : null}
                {req?.adminApprovedBy ? (
                  <Text style={styles.statusMeta}>✓ Admin Approved by: {req.adminApprovedBy} (Opens 1:00 PM IST)</Text>
                ) : null}
              </View>
            ) : (
              <View style={{ gap: 12 }}>
                {reqStatus === 'rejected' && (
                  <View style={styles.rejectBanner}>
                    <Text style={styles.rejectText}>
                      Previous request rejected{req?.rejectionReason ? `: ${req.rejectionReason}` : ''}. Please re-submit clear proofs.
                    </Text>
                  </View>
                )}

                <View>
                  <Text style={styles.fieldLabel}>1. Branch Manager Signed Letter Photo *</Text>
                  <View style={styles.btnPair}>
                    <TouchableOpacity onPress={() => pickWithCamera(setLetterPhotoBase64)} style={styles.pickBtn}>
                      <Text style={styles.pickBtnText}>📷 Camera Photo</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => pickFromGallery(setLetterPhotoBase64)} style={styles.pickBtn}>
                      <Text style={styles.pickBtnText}>🖼️ Pick Gallery</Text>
                    </TouchableOpacity>
                  </View>
                  {letterPhotoBase64 ? (
                    <Image source={{ uri: letterPhotoBase64 }} style={styles.previewImg} resizeMode="cover" />
                  ) : null}
                </View>

                <View>
                  <Text style={styles.fieldLabel}>2. Email Sent Proof Screenshot / Photo *</Text>
                  <View style={styles.btnPair}>
                    <TouchableOpacity onPress={() => pickFromGallery(setEmailProofBase64)} style={styles.pickBtn}>
                      <Text style={styles.pickBtnText}>🖼️ Pick Screenshot</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => pickWithCamera(setEmailProofBase64)} style={styles.pickBtn}>
                      <Text style={styles.pickBtnText}>📷 Camera Photo</Text>
                    </TouchableOpacity>
                  </View>
                  {emailProofBase64 ? (
                    <Image source={{ uri: emailProofBase64 }} style={styles.previewImg} resizeMode="cover" />
                  ) : null}
                </View>

                <View>
                  <Text style={styles.fieldLabel}>Email Subject / Sent Details (Optional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g., Sent apology mail to hr@forgeindiaconnect.in"
                    placeholderTextColor="#94a3b8"
                    value={emailNote}
                    onChangeText={setEmailNote}
                  />
                </View>

                <View>
                  <Text style={styles.fieldLabel}>Reason for Missing 9:00 PM Check-Out</Text>
                  <TextInput
                    style={[styles.input, { minHeight: 62, textAlignVertical: 'top' }]}
                    multiline
                    placeholder="Briefly explain why check-out was missed..."
                    placeholderTextColor="#94a3b8"
                    value={reason}
                    onChangeText={setReason}
                  />
                </View>

                <TouchableOpacity
                  disabled={submitting}
                  onPress={handleSubmit}
                  style={styles.submitBtn}
                >
                  {submitting ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <Text style={styles.submitBtnText}>📤 Submit Signed Letter &amp; Email Proof</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    padding: 14,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  header: {
    backgroundColor: '#b91c1c',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: { color: '#ffffff', fontWeight: '900', fontSize: 14.5, flex: 1 },
  closeBtn: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  closeBtnText: { color: '#ffffff', fontWeight: '900', fontSize: 14 },
  body: { padding: 14, gap: 10 },
  alertBox: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    padding: 10,
  },
  alertHeading: { fontSize: 12.5, fontWeight: '900', color: '#991b1b' },
  alertSub: { fontSize: 11.5, color: '#7f1d1d', marginTop: 3, lineHeight: 16 },
  stepsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stepPill: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  stepPillDone: { backgroundColor: '#f0fdf4', borderColor: '#86efac' },
  stepText: { fontSize: 10.5, fontWeight: '800', color: '#64748b' },
  statusCard: { borderRadius: 12, padding: 12, borderWidth: 1 },
  statusCardOk: { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0' },
  statusCardWait: { backgroundColor: '#fffbeb', borderColor: '#fde68a' },
  statusMain: { fontSize: 12.5, fontWeight: '800', color: '#0f172a' },
  statusMeta: { fontSize: 11.5, fontWeight: '700', color: '#334155', marginTop: 4 },
  rejectBanner: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    padding: 8,
  },
  rejectText: { fontSize: 11.5, fontWeight: '700', color: '#b91c1c' },
  fieldLabel: { fontSize: 12, fontWeight: '800', color: '#0f172a', marginBottom: 6 },
  btnPair: { flexDirection: 'row', gap: 8 },
  pickBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    alignItems: 'center',
  },
  pickBtnText: { fontSize: 12, fontWeight: '800', color: '#1e293b' },
  previewImg: { width: '100%', height: 150, borderRadius: 10, marginTop: 8, backgroundColor: '#e2e8f0' },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12.5,
    color: '#0f172a',
  },
  submitBtn: {
    backgroundColor: '#2563eb',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  submitBtnText: { color: '#ffffff', fontWeight: '900', fontSize: 13.5 },
});
