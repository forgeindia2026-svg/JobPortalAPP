import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Image,
  Share,
  Linking,
  Alert,
} from 'react-native';

const PORTAL_BASE_URL = 'https://jobs.forgeindiaconnect.in';

const CATEGORIES = [
  { key: 'banking', title: 'Banking Job', color: '#1d4ed8', bg: '#eff6ff', border: '#bfdbfe' },
  { key: 'fic_it', title: 'FIC IT Job', color: '#4f46e5', bg: '#eef2ff', border: '#c7d2fe' },
  { key: 'internship', title: 'Internship', color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
  { key: 'it_course', title: 'IT Course', color: '#c2410c', bg: '#fff7ed', border: '#fed7aa' },
  { key: 'fic_hr', title: 'FIC HR Hiring', color: '#0f172a', bg: '#f1f5f9', border: '#cbd5e1' },
  { key: 'videos', title: 'Videos', color: '#be185d', bg: '#fdf2f8', border: '#fbcfe8' },
];

export default function HrQrEnquiryScreen({ currentUser, mode = 'qr' }) {
  const refCode = currentUser?.referralCode || '';

  const handleShare = async (title, url) => {
    try {
      await Share.share({
        message: `${title} - Apply / Enquire Now (No Fees): ${url}`,
        url,
      });
    } catch {
      Alert.alert('Share Link', url);
    }
  };

  const handleWhatsApp = (title, url) => {
    const waUrl = `https://wa.me/?text=${encodeURIComponent(`${title}: ${url}`)}`;
    Linking.openURL(waUrl).catch(() => handleShare(title, url));
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerBox}>
        <Text style={styles.title}>{mode === 'qr' ? 'Enquiry QR Codes' : 'Enquiry Links'}</Text>
        <Text style={styles.subTitle}>
          Zero program fees &amp; no ₹49 payment — candidates see Enquiry Now only.
        </Text>
      </View>

      {CATEGORIES.map((item) => {
        const targetUrl = `${PORTAL_BASE_URL}?category=${item.key}&mode=enquiry&ref=${refCode}`;
        const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(targetUrl)}`;

        return (
          <View key={item.key} style={[styles.card, { borderColor: item.border, backgroundColor: '#ffffff' }]}>
            <View style={[styles.badge, { backgroundColor: item.bg }]}>
              <Text style={[styles.badgeText, { color: item.color }]}>{item.title}</Text>
            </View>

            {mode === 'qr' ? (
              <View style={styles.qrWrap}>
                <Image source={{ uri: qrImgUrl }} style={styles.qrImage} resizeMode="contain" />
              </View>
            ) : (
              <View style={styles.linkBox}>
                <Text style={styles.linkText} selectable>
                  {targetUrl}
                </Text>
              </View>
            )}

            <View style={styles.btnRow}>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: item.color }]}
                onPress={() => handleShare(item.title, targetUrl)}
                activeOpacity={0.8}
              >
                <Text style={styles.btnText}>{mode === 'qr' ? '📤 Share QR / Link' : '📤 Share Link'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: '#16a34a' }]}
                onPress={() => handleWhatsApp(item.title, targetUrl)}
                activeOpacity={0.8}
              >
                <Text style={styles.btnText}>💬 WhatsApp</Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 32 },
  headerBox: { marginBottom: 14 },
  title: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  subTitle: { fontSize: 12, color: '#64748b', marginTop: 3 },
  card: {
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  badge: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 20, marginBottom: 12 },
  badgeText: { fontSize: 13.5, fontWeight: '800' },
  qrWrap: {
    padding: 8,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12,
  },
  qrImage: { width: 190, height: 190 },
  linkBox: {
    width: '100%',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  linkText: { fontSize: 12, color: '#334155' },
  btnRow: { flexDirection: 'row', gap: 10, width: '100%' },
  btn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnText: { color: '#ffffff', fontWeight: '700', fontSize: 12.5 },
});
