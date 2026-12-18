import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export const isCandidateSelectedOnly = (status) => {
  if (!status) return false;
  const s = String(status).toLowerCase().trim();
  if (s.includes('l1') || s.includes('l2') || s.includes('drop') || s.includes('reject') || s.includes('cancel')) return false;
  return ['selected', 'final selected', 'loan process finished'].includes(s) || s.includes('select');
};

export const isCandidateClosed = (status) => {
  if (!status) return false;
  const s = String(status).toLowerCase().trim();
  if (isCandidateSelectedOnly(s) || s.includes('l1') || s.includes('l2') || s.includes('drop') || s.includes('reject') || s.includes('cancel')) return false;
  return (
    s === 'joined in manipal training' ||
    s === 'joined in cracket training' ||
    s === 'joined in cracked training'
  );
};

export const isCandidateSelected = (status) => {
  const s = String(status || '').toLowerCase().trim();
  return isCandidateSelectedOnly(s) || isCandidateClosed(s) || s === 'loan process finished';
};

export const formatSelectedDate = (app) => {
  if (!app) return '';
  const isClosed = isCandidateClosed(app.status);
  const raw = isClosed
    ? (app.closedAt || app.selectedAt || app.statusUpdatedAt || app.updatedAt || app.appliedAt || app.createdAt)
    : (app.selectedAt || app.statusUpdatedAt || app.updatedAt || app.appliedAt || app.createdAt);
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

const getClosedStatusPill = (status) => {
  const s = String(status || '').toLowerCase().trim();
  if (!s) return null;
  if (s.includes('cracket') || s.includes('cracked')) {
    return { label: `⚡ ${status}`, bg: '#f5f3ff', color: '#6d28d9', border: '#c4b5fd' };
  }
  if (s.includes('manipal')) {
    return { label: `🎓 ${status}`, bg: '#ecfdf5', color: '#047857', border: '#6ee7b7' };
  }
  if (s.includes('loan process finished') || s.includes('process finished')) {
    return { label: `✅ ${status}`, bg: '#dcfce7', color: '#15803d', border: '#86efac' };
  }
  if (s === 'closed') {
    return { label: `🔒 ${status}`, bg: '#f1f5f9', color: '#334155', border: '#cbd5e1' };
  }
  return { label: `✓ ${status}`, bg: '#eff6ff', color: '#1d4ed8', border: '#93c5fd' };
};

export default function FicClosedSeal({ app, style }) {
  const dateStr = formatSelectedDate(app);
  const isClosed = isCandidateClosed(app?.status);
  const pill = getClosedStatusPill(app?.status);

  if (!isClosed) {
    const p = pill || { label: `✓ ${app?.status || 'Selected'}`, bg: '#eff6ff', color: '#1d4ed8', border: '#93c5fd' };
    return (
      <View style={[styles.wrapper, style]}>
        <View style={[styles.pill, { backgroundColor: p.bg, borderColor: p.border, paddingHorizontal: 9, paddingVertical: 3 }]}>
          <Text style={[styles.pillText, { color: p.color, fontSize: 10.5 }]} numberOfLines={1}>
            {p.label}
          </Text>
        </View>
        {dateStr ? (
          <Text style={{ fontSize: 9, fontWeight: '700', color: '#64748b' }}>📅 {dateStr}</Text>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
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
      {pill ? (
        <View style={[styles.pill, { backgroundColor: pill.bg, borderColor: pill.border }]}>
          <Text style={[styles.pillText, { color: pill.color }]} numberOfLines={1}>
            {pill.label}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'flex-end',
    gap: 5,
  },
  pill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
    maxWidth: 165,
  },
  pillText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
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
