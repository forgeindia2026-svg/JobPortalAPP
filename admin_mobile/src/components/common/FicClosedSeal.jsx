import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export const isCandidateSelected = (status) => {
  if (!status) return false;
  const s = String(status).toLowerCase().trim();
  if (s.includes('l1') || s.includes('l2') || s.includes('drop') || s.includes('reject') || s.includes('cancel')) return false;
  return (
    s.includes('select') ||
    s.includes('closed') ||
    s.includes('joined') ||
    s.includes('hired') ||
    s.includes('convert') ||
    s.includes('loan process finished') ||
    s.includes('process finished')
  );
};

export const formatSelectedDate = (app) => {
  if (!app) return '';
  const raw = app.selectedAt || app.closedAt || app.statusUpdatedAt || app.updatedAt || app.appliedAt || app.createdAt;
  if (!raw) return '';
  try {
    const d = new Date(raw);
    if (isNaN(d.getTime())) return '';
    const day = String(d.getDate()).padStart(2, '0');
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${day}-${monthNames[d.getMonth()]}-${d.getFullYear()}`;
  } catch {
    return '';
  }
};

export default function FicClosedSeal({ app, style }) {
  const dateStr = formatSelectedDate(app);

  return (
    <View style={[styles.container, style]}>
      <View style={styles.badge}>
        <View style={styles.inner}>
          <View style={styles.headerRow}>
            <Text style={styles.star}>★</Text>
            <Text style={styles.title}>FIC CLOSED</Text>
            <Text style={styles.star}>★</Text>
          </View>
          <View style={styles.divider} />
          <Text style={styles.date}>{dateStr || 'VERIFIED'}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    transform: [{ rotate: '-6deg' }],
    shadowColor: '#b91c1c',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 3.5,
    elevation: 4,
  },
  badge: {
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#b91c1c',
    borderRadius: 8,
    padding: 2,
  },
  inner: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#dc2626',
    borderRadius: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff8f8',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  star: {
    fontSize: 9,
    color: '#dc2626',
    fontWeight: '900',
  },
  title: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#b91c1c',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  divider: {
    height: 1,
    width: '100%',
    backgroundColor: 'rgba(220, 38, 38, 0.35)',
    marginVertical: 2,
  },
  date: {
    fontSize: 9,
    fontWeight: '800',
    color: '#7f1d1d',
    letterSpacing: 0.3,
  },
});
