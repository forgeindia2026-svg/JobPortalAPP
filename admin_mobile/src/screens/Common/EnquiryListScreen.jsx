import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  TextInput,
  ActivityIndicator,
  TouchableOpacity,
  Linking,
} from 'react-native';
import apiClient from '../../services/api';

export default function EnquiryListScreen({ currentUser, isAdmin = false }) {
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  const fetchEnquiries = useCallback(async () => {
    try {
      const res = await apiClient.get('/api/applications');
      const list = Array.isArray(res.data) ? res.data : (res.data?.applications || []);
      const filtered = list.filter((app) => {
        const isEnq = String(app.status || '').toLowerCase() === 'enquiry' || Boolean(app.isEnquiry);
        if (!isEnq) return false;
        if (isAdmin) return true;
        const myCode = String(currentUser?.referralCode || '').toLowerCase().trim();
        return myCode && String(app.referredBy || '').toLowerCase().trim() === myCode;
      });
      filtered.sort((a, b) => new Date(b.appliedAt || b.createdAt || 0) - new Date(a.appliedAt || a.createdAt || 0));
      setEnquiries(filtered);
    } catch (err) {
      console.log('Error loading enquiries:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAdmin, currentUser?.referralCode]);

  useEffect(() => {
    fetchEnquiries();
  }, [fetchEnquiries]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchEnquiries();
  };

  const visibleList = enquiries.filter((app) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (app.candidateName || '').toLowerCase().includes(q) ||
      (app.candidateMobile || '').toLowerCase().includes(q) ||
      (app.companyName || '').toLowerCase().includes(q) ||
      (app.jobTitle || '').toLowerCase().includes(q) ||
      (app.referredBy || '').toLowerCase().includes(q)
    );
  });

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={{ marginTop: 10, color: '#64748b' }}>Loading enquiries...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.headerBox}>
        <Text style={styles.title}>Enquiries ({enquiries.length})</Text>
        <Text style={styles.subTitle}>Zero-fee enquiries submitted via QR Code &amp; Enquiry Links</Text>
      </View>

      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search candidate, mobile, bank, role..."
        placeholderTextColor="#94a3b8"
        style={styles.searchInput}
      />

      {visibleList.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No enquiries found.</Text>
        </View>
      ) : (
        visibleList.map((app) => {
          const dateLabel = app.appliedAt
            ? new Date(app.appliedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
            : '';
          return (
            <View key={app.id || app._id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.candName}>{app.candidateName || 'Candidate'}</Text>
                  <Text style={styles.compText}>
                    {app.companyName || app.enquiryCategory || 'General'}{app.jobTitle ? ` • ${app.jobTitle}` : ''}
                  </Text>
                </View>
                <View style={styles.enqBadge}>
                  <Text style={styles.enqBadgeText}>Enquiry</Text>
                </View>
              </View>

              <View style={styles.metaRow}>
                {app.candidateMobile ? (
                  <TouchableOpacity onPress={() => Linking.openURL(`tel:${app.candidateMobile}`)}>
                    <Text style={styles.phoneText}>📞 {app.candidateMobile}</Text>
                  </TouchableOpacity>
                ) : null}
                {app.candidateEmail ? <Text style={styles.metaText}>✉️ {app.candidateEmail}</Text> : null}
              </View>

              <View style={styles.cardBottom}>
                {isAdmin ? (
                  <Text style={styles.refText}>HR: {app.referredBy || 'Direct'}</Text>
                ) : (
                  <Text style={styles.refText}>{app.candidateDetails?.location || ''}</Text>
                )}
                <Text style={styles.dateText}>{dateLabel}</Text>
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc' },
  headerBox: { marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  subTitle: { fontSize: 12, color: '#64748b', marginTop: 2 },
  searchInput: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0f172a',
    marginBottom: 14,
  },
  emptyBox: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyText: { color: '#64748b', fontSize: 14 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  candName: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  compText: { fontSize: 12.5, color: '#1d4ed8', fontWeight: '600', marginTop: 2 },
  enqBadge: { backgroundColor: '#fef3c7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  enqBadgeText: { fontSize: 11, fontWeight: '700', color: '#92400e' },
  metaRow: { marginTop: 8, gap: 4 },
  phoneText: { fontSize: 13, fontWeight: '700', color: '#059669' },
  metaText: { fontSize: 12, color: '#475569' },
  cardBottom: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  refText: { fontSize: 11.5, fontWeight: '600', color: '#475569' },
  dateText: { fontSize: 11.5, color: '#64748b' },
});
