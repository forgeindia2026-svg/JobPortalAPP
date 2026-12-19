import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import MonthlyTargetsScreen from '../Common/MonthlyTargetsScreen';
import OffersTargetsScreen from '../OffersTargets/OffersTargetsScreen';

const TABS = [
  { key: 'monthly', label: '🎯 Monthly Target' },
  { key: 'offers', label: '🔥 Offers & Targets' },
];

export default function AdminTargetsHubScreen({ currentUser, initialTab = 'monthly' }) {
  const [activeSubTab, setActiveSubTab] = useState(initialTab);

  useEffect(() => {
    if (initialTab) setActiveSubTab(initialTab);
  }, [initialTab]);

  return (
    <View style={styles.container}>
      <View style={styles.topTabBar}>
        <View style={styles.topTabRow}>
          {TABS.map((tab) => {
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
        {activeSubTab === 'monthly' && <MonthlyTargetsScreen currentUser={currentUser} userRole="admin" />}
        {activeSubTab === 'offers' && <OffersTargetsScreen currentUser={currentUser} />}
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
