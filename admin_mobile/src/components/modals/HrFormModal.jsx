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
} from 'react-native';
import { theme } from '../../styles/theme';
import hrService from '../../services/hrService';

export default function HrFormModal({ visible, onClose, onSaveSuccess, hrToEdit = null }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [branch, setBranch] = useState('');
  const [hrPayType, setHrPayType] = useState('training');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) {
      if (hrToEdit) {
        setName(hrToEdit.name || '');
        setEmail(hrToEdit.email || '');
        setMobile(hrToEdit.mobile || '');
        setBranch(hrToEdit.branch || '');
        setHrPayType(hrToEdit.hrPayType === 'salary' ? 'salary' : 'training');
        setPassword('');
      } else {
        setName('');
        setEmail('');
        setMobile('');
        setBranch('');
        setHrPayType('training');
        setPassword('');
      }
      setError('');
    }
  }, [visible, hrToEdit]);

  const handleSubmit = async () => {
    if (!name.trim() || !email.trim()) {
      setError('Name and Email are required');
      return;
    }
    if (!hrToEdit && !password.trim()) {
      setError('Password is required for new accounts');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const payload = {
        name: name.trim(),
        email: email.trim(),
        mobile: mobile.trim(),
        branch: branch.trim(),
        hrPayType: hrPayType === 'salary' ? 'salary' : 'training',
      };
      if (password.trim()) {
        payload.password = password.trim();
      }

      let res;
      if (hrToEdit) {
        const targetId = hrToEdit.id || hrToEdit._id;
        res = await hrService.updateHr(targetId, payload);
      } else {
        res = await hrService.createHr(payload);
      }
      if (onSaveSuccess) onSaveSuccess(res);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save HR account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>{hrToEdit ? 'Edit HR Executive' : 'Add HR Executive'}</Text>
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

            <Text style={styles.label}>Full Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. John Doe"
              placeholderTextColor="#94a3b8"
              value={name}
              onChangeText={setName}
            />

            <Text style={[styles.label, { marginTop: 12 }]}>Email Address *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. john@forgeindiaconnect.in"
              placeholderTextColor="#94a3b8"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Text style={[styles.label, { marginTop: 12 }]}>Mobile Number</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 9876543210"
              placeholderTextColor="#94a3b8"
              value={mobile}
              onChangeText={setMobile}
              keyboardType="phone-pad"
            />

            <Text style={[styles.label, { marginTop: 12 }]}>Branch / Location</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Krishnagiri, Bengaluru"
              placeholderTextColor="#94a3b8"
              value={branch}
              onChangeText={setBranch}
            />

            <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <Text style={{ fontSize: 11, color: '#64748b', fontWeight: '600' }}>Quick Select:</Text>
              {['Krishnagiri', 'Bengaluru'].map((bName) => {
                const isSelected = (branch || '').trim().toLowerCase() === bName.toLowerCase();
                return (
                  <TouchableOpacity
                    key={bName}
                    onPress={() => setBranch(bName)}
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                      borderRadius: 12,
                      backgroundColor: isSelected ? '#eef2ff' : '#f8fafc',
                      borderWidth: 1,
                      borderColor: isSelected ? '#4f46e5' : '#cbd5e1',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color: isSelected ? '#4338ca' : '#475569',
                      }}
                    >
                      📍 {bName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              {branch ? (
                <TouchableOpacity
                  onPress={() => setBranch('')}
                  style={{
                    paddingHorizontal: 6,
                    paddingVertical: 3,
                    borderRadius: 12,
                    backgroundColor: '#fef2f2',
                    borderWidth: 1,
                    borderColor: '#fecaca',
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: '600', color: '#ef4444' }}>✕ Clear</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <Text style={[styles.label, { marginTop: 12 }]}>HR Pay Mode (Training / Salary)</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              {[
                { val: 'training', label: '🎓 Training', desc: 'Closer incentives active' },
                { val: 'salary', label: '💰 Salary', desc: 'No closer incentives & no tabs' },
              ].map((opt) => {
                const selected = hrPayType === opt.val;
                return (
                  <TouchableOpacity
                    key={opt.val}
                    onPress={() => setHrPayType(opt.val)}
                    activeOpacity={0.8}
                    style={{
                      flex: 1,
                      paddingVertical: 8,
                      paddingHorizontal: 10,
                      borderRadius: 10,
                      borderWidth: selected ? 2 : 1,
                      borderColor: selected ? (opt.val === 'salary' ? '#059669' : '#0284c7') : '#e2e8f0',
                      backgroundColor: selected ? (opt.val === 'salary' ? '#ecfdf5' : '#e0f2fe') : '#f8fafc',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '800',
                        color: selected ? (opt.val === 'salary' ? '#065f46' : '#0c4a6e') : '#334155',
                      }}
                    >
                      {opt.label}
                    </Text>
                    <Text style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>{opt.desc}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.label, { marginTop: 12 }]}>
              {hrToEdit ? 'New Password (optional)' : 'Password *'}
            </Text>
            <TextInput
              style={styles.input}
              placeholder={hrToEdit ? 'Leave blank to keep current' : 'Minimum 6 characters'}
              placeholderTextColor="#94a3b8"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={loading}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSubmit} disabled={loading}>
              {loading ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.saveText}>{hrToEdit ? 'Save Changes' : 'Create HR'}</Text>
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
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    maxHeight: '85%',
    overflow: 'hidden',
    ...theme.shadows.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    backgroundColor: '#f8fafc',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  closeBtn: {
    padding: 6,
  },
  closeText: {
    fontSize: 16,
    color: '#64748b',
    fontWeight: '700',
  },
  body: {
    padding: 16,
  },
  errorBox: {
    backgroundColor: '#fee2e2',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  errorText: {
    color: '#dc2626',
    fontSize: 12,
    fontWeight: '600',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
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
    minWidth: 110,
    alignItems: 'center',
  },
  saveText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
});
