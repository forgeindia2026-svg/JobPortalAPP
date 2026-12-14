import React, { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Alert,
} from 'react-native';
import jobService from '../../services/jobService';
import itTrainingService from '../../services/itTrainingService';
import applicationService from '../../services/applicationService';

export default function ChangeJobModal({ visible, application, onClose, onSuccess }) {
  const [bankJobs, setBankJobs] = useState([]);
  const [itPrograms, setItPrograms] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible && application) {
      setSelectedJobId(application.jobId || '');
      loadAllOpenings();
    }
  }, [visible, application]);

  const loadAllOpenings = async () => {
    try {
      setLoadingList(true);
      const [jobsData, itData] = await Promise.all([
        jobService.getJobs().catch(() => []),
        itTrainingService.getItProcesses ? itTrainingService.getItProcesses().catch(() => []) : Promise.resolve([])
      ]);
      setBankJobs(Array.isArray(jobsData) ? jobsData : []);
      setItPrograms(Array.isArray(itData) ? itData : []);
    } catch (e) {
      console.warn('Error loading openings for ChangeJobModal:', e);
    } finally {
      setLoadingList(false);
    }
  };

  const allOpenings = useMemo(() => {
    const list = [];
    (bankJobs || []).forEach(j => {
      list.push({
        id: j.id,
        title: j.title,
        companyId: j.companyId || '',
        companyName: j.companyName || 'Banking Partner',
        categoryId: j.categoryId || 'cat_banking',
        type: 'Bank Job',
      });
    });
    (itPrograms || []).forEach(p => {
      const compName = p.itCategory === 'Course' ? 'FIC IT Courses' : p.itCategory === 'Internship' ? 'FIC Free IT Internship' : p.itCategory === 'Fast Track' ? 'FIC Fast Track IT Training' : 'FIC IT Training & Placement';
      const procTag = p.processName ? ` (${p.processName.toUpperCase()})` : '';
      list.push({
        id: p.id,
        title: `${p.role || 'IT Trainee'}${procTag}`,
        companyId: 'comp_fic_it',
        companyName: compName,
        categoryId: 'cat_it',
        type: 'IT Program',
      });
    });
    return list;
  }, [bankJobs, itPrograms]);

  const handleSave = async () => {
    if (!application || !selectedJobId) {
      Alert.alert('Required', 'Please select a new job opening.');
      return;
    }
    const target = allOpenings.find(j => j.id === selectedJobId);
    if (!target) return;

    setSaving(true);
    try {
      const appId = application.id || application._id;
      await applicationService.updateAppliedJob(appId, {
        jobId: target.id,
        jobTitle: target.title,
        companyId: target.companyId,
        companyName: target.companyName,
        categoryId: target.categoryId,
      });

      Alert.alert('Success', `Applied job updated to "${target.title}"!`);
      if (typeof onSuccess === 'function') {
        onSuccess(target);
      }
      onClose();
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.error || err?.message || 'Failed to update applied job');
    } finally {
      setSaving(false);
    }
  };

  if (!visible || !application) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle}>Change Applied Job</Text>
              <Text style={styles.headerSub}>Admin Only • Select New Opening</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Current Job Box */}
          <View style={styles.currentBox}>
            <Text style={styles.candidateName}>
              {application.candidateName}
              <Text style={styles.appNoText}> ({application.applicationNumber || application.id})</Text>
            </Text>
            <Text style={styles.currentJobText}>
              Current: {application.jobTitle} • {application.companyName}
            </Text>
          </View>

          {/* Openings List */}
          <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={true}>
            {loadingList ? (
              <View style={{ padding: 24, alignItems: 'center' }}>
                <ActivityIndicator size="small" color="#2563eb" />
                <Text style={{ marginTop: 8, color: '#64748b', fontSize: 12 }}>Loading available jobs...</Text>
              </View>
            ) : allOpenings.length === 0 ? (
              <Text style={styles.emptyText}>No active job openings found.</Text>
            ) : (
              allOpenings.map(job => {
                const isSelected = selectedJobId === job.id;
                return (
                  <TouchableOpacity
                    key={job.id}
                    style={[styles.jobOptionCard, isSelected && styles.jobOptionCardActive]}
                    onPress={() => setSelectedJobId(job.id)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.radioOuter}>
                      {isSelected && <View style={styles.radioInner} />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.jobTitle, isSelected && styles.jobTitleActive]}>
                        {job.title}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6, marginTop: 3 }}>
                        <Text style={styles.jobCompany}>{job.companyName}</Text>
                        <Text style={styles.jobTypeBadge}>• {job.type}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>

          {/* Footer */}
          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={saving}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveBtn, (!selectedJobId || saving) && styles.saveBtnDisabled]}
              onPress={handleSave}
              disabled={!selectedJobId || saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.saveText}>Save New Job</Text>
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
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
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
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#0f172a',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
  },
  headerSub: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  closeText: {
    fontSize: 18,
    color: '#94a3b8',
    fontWeight: '700',
  },
  currentBox: {
    backgroundColor: '#f8fafc',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  candidateName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  appNoText: {
    fontSize: 12,
    color: '#2563eb',
    fontWeight: '700',
  },
  currentJobText: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  listScroll: {
    padding: 12,
    maxHeight: 380,
  },
  emptyText: {
    textAlign: 'center',
    color: '#94a3b8',
    padding: 20,
    fontSize: 13,
  },
  jobOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 8,
    backgroundColor: '#ffffff',
    gap: 10,
  },
  jobOptionCardActive: {
    borderColor: '#2563eb',
    backgroundColor: '#eff6ff',
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#94a3b8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#2563eb',
  },
  jobTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e293b',
  },
  jobTitleActive: {
    color: '#1d4ed8',
  },
  jobCompany: {
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: '600',
  },
  jobTypeBadge: {
    fontSize: 11,
    color: '#059669',
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  cancelBtn: {
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  cancelText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  saveBtn: {
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 8,
    backgroundColor: '#2563eb',
    minWidth: 110,
    alignItems: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#ffffff',
  },
});

