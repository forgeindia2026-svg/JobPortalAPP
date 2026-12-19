import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import AdminInterviewsScreen from './AdminInterviewsScreen';
import FollowUpScreen from '../OffersTargets/FollowUpScreen';

export default function AdminInterviewsHubScreen({ currentUser, initialTab = 'interviews', counts = {} }) {
  const [activeSubTab, setActiveSubTab] = useState(initialTab);

  useEffect(() => {
    if (initialTab) setActiveSubTab(initialTab);
  }, [initialTab]);

  const tabs = [
    {
      key: 'interviews',
      label: counts.interviews !== undefined ? `📅 Interviews (${counts.interviews})` : '📅 Interviews',
    },
    {
      key: 'follow_ups',
      label: '🎧 Follow-up Central',
    },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.topTabBar}>
        <View style={styles.topTabRow}>
          {tabs.map((tab) => {
            const active = activeSubTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setActiveSubTab(tab.key)}
                style={[styles.tabPill, active && styles.tabPillActive]}
                activeOpacity={0.8}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.body}>
        {activeSubTab === 'interviews' && <AdminInterviewsScreen />}
        {activeSubTab === 'follow_ups' && <FollowUpScreen currentUser={currentUser} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  topTabBar: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.12)',
  },
  topTabRow: { flexDirection: 'row', gap: 8 },
  tabPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
  },
  tabPillActive: {
    backgroundColor: '#f59e0b',
    borderColor: '#f59e0b',
  },
  tabText: { fontSize: 12.5, fontWeight: '700', color: '#cbd5e1' },
  tabTextActive: { color: '#0f172a', fontWeight: '900' },
  body: { flex: 1 },
});
