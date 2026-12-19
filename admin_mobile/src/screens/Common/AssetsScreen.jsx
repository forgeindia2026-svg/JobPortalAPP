import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Image,
} from 'react-native';
import apiClient from '../../services/api';
import { ACTIVE_API_URL } from '../../constants/config';

const CATEGORIES = [
  'Laptop',
  'Desktop',
  'Monitor',
  'Mobile / SIM',
  'Printer / Scanner',
  'Furniture',
  'AC / Appliances',
  'Networking / Wi-Fi',
  'ID / Accessories',
  'Other',
];

const STATUSES = ['In Use', 'Available', 'Under Repair', 'Damaged', 'Retired'];
const CONDITIONS = ['New', 'Good', 'Fair', 'Poor'];
const ASSIGNEE_ROLES = ['HR', 'Branch Manager', 'HR Manager', 'Team Leader', 'IT Team', 'Telecaller', 'Office / Common', 'Other'];

const STATUS_STYLE = {
  'In Use': { bg: '#dcfce7', text: '#15803d', border: '#bbf7d0' },
  'Available': { bg: '#e0f2fe', text: '#0369a1', border: '#bae6fd' },
  'Under Repair': { bg: '#fef3c7', text: '#b45309', border: '#fde68a' },
  'Damaged': { bg: '#fee2e2', text: '#b91c1c', border: '#fecaca' },
  'Retired': { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' },
};

const getBaseOrigin = () => String(ACTIVE_API_URL || '').replace(/\/api\/?$/, '');

export default function AssetsScreen({ currentUser, userRole = 'admin', branch = '' }) {
  const isAdmin = userRole === 'admin';
  const isBranchManager = userRole === 'branch_manager';
  const lockedBranch = isBranchManager ? String(branch || currentUser?.branch || '').trim() : '';

  const [assets, setAssets] = useState([]);
  const [branches, setBranches] = useState(['Krishnagiri', 'Bengaluru', 'Tirupattur']);
  const [stats, setStats] = useState({
    totalItems: 0,
    totalQty: 0,
    inUse: 0,
    available: 0,
    underRepair: 0,
    totalValue: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [filterBranch, setFilterBranch] = useState(lockedBranch || 'all');
  const [filterStatus, setFilterStatus] = useState('all');

  const [modalVisible, setModalVisible] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [saving, setSaving] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState('');
  const [customRoles, setCustomRoles] = useState([]);
  const [showAddRoleInput, setShowAddRoleInput] = useState(false);
  const [customRoleInput, setCustomRoleInput] = useState('');

  const availableRoles = useMemo(() => {
    const roleSet = new Set(ASSIGNEE_ROLES.filter((r) => r !== 'Other'));
    customRoles.forEach((r) => { if (r && r !== 'Other') roleSet.add(r); });
    assets.forEach((a) => {
      const r = String(a.assignedToRole || '').trim();
      if (r && r !== 'Other') roleSet.add(r);
    });
    return [...Array.from(roleSet), 'Other'];
  }, [assets, customRoles]);

  const handleAddCustomRole = () => {
    const clean = customRoleInput.trim();
    if (!clean) return;
    if (!availableRoles.includes(clean)) {
      setCustomRoles((prev) => [...prev, clean]);
    }
    setForm((p) => ({ ...p, assignedToRole: clean }));
    setCustomRoleInput('');
    setShowAddRoleInput(false);
  };

  const [form, setForm] = useState({
    name: '',
    category: 'Laptop',
    branch: lockedBranch || 'Krishnagiri',
    serialNumber: '',
    quantity: '1',
    status: 'In Use',
    assignedTo: '',
    assignedToRole: '',
    purchaseDate: '',
    purchaseValue: '',
    vendor: '',
    condition: 'Good',
    notes: '',
  });

  const fetchAssets = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    try {
      const params = {};
      if (lockedBranch) params.branch = lockedBranch;
      const res = await apiClient.get('/api/assets', { params });
      const data = res.data || {};
      setAssets(Array.isArray(data.assets) ? data.assets : []);
      if (Array.isArray(data.branches) && data.branches.length > 0) {
        setBranches(data.branches);
      }
      if (data.stats) setStats(data.stats);
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to load assets');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [lockedBranch]);

  useEffect(() => {
    fetchAssets(false);
  }, [fetchAssets]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (!lockedBranch && filterBranch !== 'all') {
        if (String(a.branch || '').toLowerCase() !== filterBranch.toLowerCase()) return false;
      }
      if (filterStatus !== 'all' && a.status !== filterStatus) return false;
      if (q) {
        const hay = `${a.assetCode || ''} ${a.name || ''} ${a.category || ''} ${a.branch || ''} ${a.serialNumber || ''} ${a.assignedTo || ''} ${a.vendor || ''} ${a.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assets, search, filterBranch, filterStatus, lockedBranch]);

  const openAddModal = () => {
    setEditingAsset(null);
    setShowAddRoleInput(false);
    setCustomRoleInput('');
    setForm({
      name: '',
      category: 'Laptop',
      branch: lockedBranch || (filterBranch !== 'all' ? filterBranch : (branches[0] || 'Krishnagiri')),
      serialNumber: '',
      quantity: '1',
      status: 'In Use',
      assignedTo: '',
      assignedToRole: '',
      purchaseDate: new Date().toISOString().slice(0, 10),
      purchaseValue: '',
      vendor: '',
      condition: 'Good',
      notes: '',
    });
    setModalVisible(true);
  };

  const openEditModal = (asset) => {
    setEditingAsset(asset);
    setShowAddRoleInput(false);
    setCustomRoleInput('');
    setForm({
      name: asset.name || '',
      category: asset.category || 'Other',
      branch: lockedBranch || asset.branch || 'Krishnagiri',
      serialNumber: asset.serialNumber || '',
      quantity: String(asset.quantity || 1),
      status: asset.status || 'In Use',
      assignedTo: asset.assignedTo || '',
      assignedToRole: asset.assignedToRole || '',
      purchaseDate: asset.purchaseDate || '',
      purchaseValue: asset.purchaseValue ? String(asset.purchaseValue) : '',
      vendor: asset.vendor || '',
      condition: asset.condition || 'Good',
      notes: asset.notes || '',
    });
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      Alert.alert('Validation', 'Please enter Asset Name.');
      return;
    }
    const targetBranch = lockedBranch || form.branch.trim();
    if (!targetBranch) {
      Alert.alert('Validation', 'Please select or enter Branch.');
      return;
    }

    setSaving(true);
    try {
      const resolvedRole = (form.assignedToRole === 'Other' && customRoleInput.trim())
        ? customRoleInput.trim()
        : (form.assignedToRole || '');

      const payload = {
        ...form,
        assignedToRole: resolvedRole,
        name: form.name.trim(),
        branch: targetBranch,
        quantity: Math.max(1, Number(form.quantity) || 1),
        purchaseValue: Math.max(0, Number(form.purchaseValue) || 0),
        addedBy: currentUser?.name || currentUser?.email || userRole,
        addedByRole: userRole,
        updatedBy: currentUser?.name || currentUser?.email || userRole,
      };

      if (editingAsset) {
        await apiClient.put(`/api/assets/${editingAsset.id}`, payload);
      } else {
        await apiClient.post('/api/assets', payload);
      }

      setModalVisible(false);
      setEditingAsset(null);
      fetchAssets(false);
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to save asset');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (asset) => {
    if (!isAdmin) return;
    Alert.alert(
      'Delete Asset',
      `Are you sure you want to delete "${asset.name}" (${asset.assetCode})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiClient.delete(`/api/assets/${asset.id}`);
              fetchAssets(false);
            } catch (err) {
              Alert.alert('Error', err.message || 'Failed to delete asset');
            }
          },
        },
      ]
    );
  };

  const resolvePhotoUrl = (photoUrl) => {
    if (!photoUrl) return '';
    if (/^https?:\/\//i.test(photoUrl)) return photoUrl;
    return `${getBaseOrigin()}${photoUrl}`;
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => fetchAssets(true)} colors={['#0d9488']} />
        }
      >
        {/* Header Hero Banner */}
        <View style={styles.heroCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>📦 Company Assets</Text>
            <Text style={styles.heroSub}>
              {lockedBranch
                ? `${lockedBranch} Branch Inventory & Tracking`
                : 'All-Branch Office Equipment & Inventory'}
            </Text>
          </View>
          <TouchableOpacity style={styles.addBtn} onPress={openAddModal} activeOpacity={0.8}>
            <Text style={styles.addBtnText}>+ Add Asset</Text>
          </TouchableOpacity>
        </View>

        {/* KPI Cards Grid */}
        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { borderLeftColor: '#0d9488' }]}>
            <Text style={styles.kpiLabel}>TOTAL ASSETS</Text>
            <Text style={styles.kpiVal}>{stats.totalItems}</Text>
            <Text style={styles.kpiSub}>Qty: {stats.totalQty}</Text>
          </View>
          <View style={[styles.kpiCard, { borderLeftColor: '#16a34a' }]}>
            <Text style={styles.kpiLabel}>IN USE</Text>
            <Text style={[styles.kpiVal, { color: '#15803d' }]}>{stats.inUse}</Text>
            <Text style={styles.kpiSub}>Assigned</Text>
          </View>
          <View style={[styles.kpiCard, { borderLeftColor: '#0284c7' }]}>
            <Text style={styles.kpiLabel}>AVAILABLE</Text>
            <Text style={[styles.kpiVal, { color: '#0369a1' }]}>{stats.available}</Text>
            <Text style={styles.kpiSub}>In Stock</Text>
          </View>
          <View style={[styles.kpiCard, { borderLeftColor: '#7c3aed' }]}>
            <Text style={styles.kpiLabel}>TOTAL VALUE</Text>
            <Text style={[styles.kpiVal, { color: '#6d28d9', fontSize: 16 }]}>
              ₹{Number(stats.totalValue || 0).toLocaleString('en-IN')}
            </Text>
            <Text style={styles.kpiSub}>Repair: {stats.underRepair}</Text>
          </View>
        </View>

        {/* Search Input */}
        <View style={styles.searchWrap}>
          <TextInput
            style={styles.searchInput}
            placeholder="🔍 Search asset, code, serial, assigned to..."
            placeholderTextColor="#94a3b8"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')} style={styles.clearSearchBtn}>
              <Text style={styles.clearSearchText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Branch Filter Chips (for Admin & HR Manager) */}
        {!lockedBranch && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
            {['all', ...branches].map((b) => {
              const active = filterBranch === b;
              return (
                <TouchableOpacity
                  key={b}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setFilterBranch(b)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {b === 'all' ? '📍 All Branches' : `📍 ${b}`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Status Filter Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          {['all', ...STATUSES].map((s) => {
            const active = filterStatus === s;
            return (
              <TouchableOpacity
                key={s}
                style={[styles.chip, active && styles.chipStatusActive]}
                onPress={() => setFilterStatus(s)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {s === 'all' ? 'All Status' : s}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Asset List */}
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#0d9488" />
            <Text style={styles.centerText}>Loading assets...</Text>
          </View>
        ) : filteredAssets.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={{ fontSize: 36, marginBottom: 8 }}>📦</Text>
            <Text style={styles.emptyTitle}>No Assets Found</Text>
            <Text style={styles.emptySub}>
              Tap "+ Add Asset" above to register office laptops, furniture, SIMs or equipment.
            </Text>
          </View>
        ) : (
          filteredAssets.map((asset) => {
            const st = STATUS_STYLE[asset.status] || STATUS_STYLE['Retired'];
            const photoFullUrl = resolvePhotoUrl(asset.photoUrl);
            return (
              <View key={asset.id} style={styles.assetCard}>
                <View style={styles.assetHeader}>
                  {photoFullUrl ? (
                    <TouchableOpacity onPress={() => setPreviewPhoto(photoFullUrl)}>
                      <Image source={{ uri: photoFullUrl }} style={styles.assetThumb} />
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.assetThumbPlaceholder}>
                      <Text style={{ fontSize: 20 }}>📦</Text>
                    </View>
                  )}

                  <View style={{ flex: 1 }}>
                    <View style={styles.assetTitleRow}>
                      <Text style={styles.assetCode}>{asset.assetCode}</Text>
                      <View style={[styles.statusBadge, { backgroundColor: st.bg, borderColor: st.border }]}>
                        <Text style={[styles.statusBadgeText, { color: st.text }]}>{asset.status}</Text>
                      </View>
                    </View>
                    <Text style={styles.assetName}>{asset.name}</Text>
                    <View style={styles.metaBadgeRow}>
                      <Text style={styles.catTag}>{asset.category}</Text>
                      <Text style={styles.branchTag}>📍 {asset.branch}</Text>
                      <Text style={styles.qtyTag}>Qty: {asset.quantity || 1}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.assetDetailsGrid}>
                  <View style={styles.detailCell}>
                    <Text style={styles.detailLabel}>ASSIGNED TO</Text>
                    <Text style={styles.detailValue}>{asset.assignedTo || 'Unassigned'}</Text>
                  </View>
                  <View style={styles.detailCell}>
                    <Text style={styles.detailLabel}>SERIAL / MODEL</Text>
                    <Text style={styles.detailValue}>{asset.serialNumber || '—'}</Text>
                  </View>
                  <View style={styles.detailCell}>
                    <Text style={styles.detailLabel}>VALUE</Text>
                    <Text style={styles.detailValue}>
                      {asset.purchaseValue > 0
                        ? `₹${Number(asset.purchaseValue).toLocaleString('en-IN')}`
                        : '—'}
                    </Text>
                  </View>
                  <View style={styles.detailCell}>
                    <Text style={styles.detailLabel}>CONDITION</Text>
                    <Text style={styles.detailValue}>{asset.condition || 'Good'}</Text>
                  </View>
                </View>

                {asset.notes ? (
                  <Text style={styles.notesText} numberOfLines={2}>
                    📝 {asset.notes}
                  </Text>
                ) : null}

                <View style={styles.assetFooter}>
                  <Text style={styles.addedByText}>
                    Added by {asset.addedBy || 'Admin'}
                    {asset.purchaseDate ? ` • ${asset.purchaseDate}` : ''}
                  </Text>
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={styles.editBtn}
                      onPress={() => openEditModal(asset)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.editBtnText}>✏️ Edit</Text>
                    </TouchableOpacity>
                    {isAdmin && (
                      <TouchableOpacity
                        style={styles.deleteBtn}
                        onPress={() => handleDelete(asset)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.deleteBtnText}>🗑️</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* ADD / EDIT ASSET MODAL */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingAsset ? `Edit Asset (${editingAsset.assetCode})` : 'Add New Asset'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.modalCloseBtn}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
              <Text style={styles.fieldLabel}>Asset Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Dell Latitude 5420 Laptop"
                placeholderTextColor="#94a3b8"
                value={form.name}
                onChangeText={(t) => setForm((p) => ({ ...p, name: t }))}
              />

              <Text style={styles.fieldLabel}>Category *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.modalChipRow}>
                {CATEGORIES.map((c) => (
                  <TouchableOpacity
                    key={c}
                    style={[styles.modalChip, form.category === c && styles.modalChipActive]}
                    onPress={() => setForm((p) => ({ ...p, category: c }))}
                  >
                    <Text style={[styles.modalChipText, form.category === c && styles.modalChipTextActive]}>
                      {c}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.fieldLabel}>Branch *</Text>
              {lockedBranch ? (
                <View style={[styles.input, { backgroundColor: '#f1f5f9', justifyContent: 'center' }]}>
                  <Text style={{ color: '#475569', fontWeight: '700' }}>📍 {lockedBranch}</Text>
                </View>
              ) : (
                <>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.modalChipRow}>
                    {branches.map((b) => (
                      <TouchableOpacity
                        key={b}
                        style={[styles.modalChip, form.branch === b && styles.modalChipActive]}
                        onPress={() => setForm((p) => ({ ...p, branch: b }))}
                      >
                        <Text style={[styles.modalChipText, form.branch === b && styles.modalChipTextActive]}>
                          📍 {b}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  <TextInput
                    style={styles.input}
                    placeholder="Or type custom branch name"
                    placeholderTextColor="#94a3b8"
                    value={form.branch}
                    onChangeText={(t) => setForm((p) => ({ ...p, branch: t }))}
                  />
                </>
              )}

              <Text style={styles.fieldLabel}>Status</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.modalChipRow}>
                {STATUSES.map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[styles.modalChip, form.status === s && styles.modalChipActive]}
                    onPress={() => setForm((p) => ({ ...p, status: s }))}
                  >
                    <Text style={[styles.modalChipText, form.status === s && styles.modalChipTextActive]}>
                      {s}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Quantity</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={form.quantity}
                    onChangeText={(t) => setForm((p) => ({ ...p, quantity: t }))}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Value (₹)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    placeholder="e.g. 45000"
                    placeholderTextColor="#94a3b8"
                    value={form.purchaseValue}
                    onChangeText={(t) => setForm((p) => ({ ...p, purchaseValue: t }))}
                  />
                </View>
              </View>

              <Text style={styles.fieldLabel}>Serial / Model Number</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. SN-DELL-9981"
                placeholderTextColor="#94a3b8"
                value={form.serialNumber}
                onChangeText={(t) => setForm((p) => ({ ...p, serialNumber: t }))}
              />

              <Text style={styles.fieldLabel}>Assigned To (Staff / HR Name)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Mohammed / Reception"
                placeholderTextColor="#94a3b8"
                value={form.assignedTo}
                onChangeText={(t) => setForm((p) => ({ ...p, assignedTo: t }))}
              />

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, marginBottom: 4 }}>
                <Text style={[styles.fieldLabel, { marginTop: 0, marginBottom: 0 }]}>Assigned Role</Text>
                <TouchableOpacity
                  onPress={() => setShowAddRoleInput((prev) => !prev)}
                  style={{ backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#1d4ed8' }}>
                    {showAddRoleInput ? 'Cancel' : '+ Add Role'}
                  </Text>
                </TouchableOpacity>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.modalChipRow}>
                {availableRoles.map((r) => (
                  <TouchableOpacity
                    key={r}
                    style={[styles.modalChip, form.assignedToRole === r && styles.modalChipActive]}
                    onPress={() => {
                      setForm((p) => ({ ...p, assignedToRole: r }));
                      if (r === 'Other') setShowAddRoleInput(true);
                    }}
                  >
                    <Text style={[styles.modalChipText, form.assignedToRole === r && styles.modalChipTextActive]}>
                      {r}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              {(showAddRoleInput || form.assignedToRole === 'Other') && (
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, alignItems: 'center' }}>
                  <TextInput
                    style={[styles.input, { flex: 1, marginBottom: 0 }]}
                    placeholder="Enter custom role (e.g. Developer)"
                    placeholderTextColor="#94a3b8"
                    value={customRoleInput}
                    onChangeText={setCustomRoleInput}
                  />
                  <TouchableOpacity
                    onPress={handleAddCustomRole}
                    style={{ backgroundColor: '#2563eb', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10 }}
                  >
                    <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>Add</Text>
                  </TouchableOpacity>
                </View>
              )}

              <Text style={styles.fieldLabel}>Condition</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.modalChipRow}>
                {CONDITIONS.map((c) => (
                  <TouchableOpacity
                    key={c}
                    style={[styles.modalChip, form.condition === c && styles.modalChipActive]}
                    onPress={() => setForm((p) => ({ ...p, condition: c }))}
                  >
                    <Text style={[styles.modalChipText, form.condition === c && styles.modalChipTextActive]}>
                      {c}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Purchase Date</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#94a3b8"
                    value={form.purchaseDate}
                    onChangeText={(t) => setForm((p) => ({ ...p, purchaseDate: t }))}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Vendor</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. Amazon / Dell"
                    placeholderTextColor="#94a3b8"
                    value={form.vendor}
                    onChangeText={(t) => setForm((p) => ({ ...p, vendor: t }))}
                  />
                </View>
              </View>

              <Text style={styles.fieldLabel}>Notes / Remarks</Text>
              <TextInput
                style={[styles.input, { height: 74, textAlignVertical: 'top' }]}
                multiline
                placeholder="Warranty, accessories, charger included..."
                placeholderTextColor="#94a3b8"
                value={form.notes}
                onChangeText={(t) => setForm((p) => ({ ...p, notes: t }))}
              />

              <View style={styles.modalBtnRow}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setModalVisible(false)}
                  disabled={saving}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={handleSave}
                  disabled={saving}
                >
                  <Text style={styles.saveBtnText}>
                    {saving ? 'Saving...' : editingAsset ? 'Update Asset' : 'Save Asset'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* PHOTO PREVIEW MODAL */}
      <Modal
        visible={!!previewPhoto}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewPhoto('')}
      >
        <TouchableOpacity
          style={styles.photoModalBg}
          activeOpacity={1}
          onPress={() => setPreviewPhoto('')}
        >
          {previewPhoto ? (
            <Image source={{ uri: previewPhoto }} style={styles.photoFull} resizeMode="contain" />
          ) : null}
          <Text style={styles.photoCloseHint}>Tap anywhere to close</Text>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 32,
  },
  heroCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
  },
  heroSub: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
  addBtn: {
    backgroundColor: '#0d9488',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  addBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  kpiCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.4,
  },
  kpiVal: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0f172a',
    marginTop: 2,
  },
  kpiSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    height: 42,
    fontSize: 13.5,
    color: '#0f172a',
  },
  clearSearchBtn: {
    padding: 6,
  },
  clearSearchText: {
    color: '#64748b',
    fontWeight: '800',
  },
  chipRow: {
    marginBottom: 10,
  },
  chip: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginRight: 8,
  },
  chipActive: {
    backgroundColor: '#0d9488',
    borderColor: '#0d9488',
  },
  chipStatusActive: {
    backgroundColor: '#1e293b',
    borderColor: '#1e293b',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  chipTextActive: {
    color: '#ffffff',
  },
  centerBox: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  centerText: {
    marginTop: 8,
    color: '#64748b',
    fontSize: 13,
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  emptySub: {
    fontSize: 12.5,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 4,
  },
  assetCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  assetHeader: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  assetThumb: {
    width: 52,
    height: 52,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  assetThumbPlaceholder: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: '#f0fdfa',
    borderWidth: 1,
    borderColor: '#ccfbf1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  assetTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  assetCode: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0d9488',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  assetName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 2,
  },
  metaBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 5,
  },
  catTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  branchTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0369a1',
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  qtyTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6d28d9',
    backgroundColor: '#ede9fe',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  assetDetailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 8,
  },
  detailCell: {
    width: '47%',
  },
  detailLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#94a3b8',
  },
  detailValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1e293b',
    marginTop: 1,
  },
  notesText: {
    marginTop: 8,
    fontSize: 12,
    color: '#475569',
    backgroundColor: '#f8fafc',
    padding: 8,
    borderRadius: 8,
  },
  assetFooter: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addedByText: {
    fontSize: 11,
    color: '#64748b',
    flex: 1,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  editBtn: {
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  editBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0369a1',
  },
  deleteBtn: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  deleteBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#b91c1c',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  modalTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#475569',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 5,
    marginTop: 10,
  },
  input: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: '#0f172a',
  },
  modalChipRow: {
    marginBottom: 4,
  },
  modalChip: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    marginRight: 7,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  modalChipActive: {
    backgroundColor: '#0d9488',
    borderColor: '#0d9488',
  },
  modalChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  modalChipTextActive: {
    color: '#ffffff',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontWeight: '700',
    color: '#475569',
    fontSize: 14,
  },
  saveBtn: {
    flex: 1.5,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#0d9488',
    alignItems: 'center',
  },
  saveBtnText: {
    fontWeight: '800',
    color: '#ffffff',
    fontSize: 14,
  },
  photoModalBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  photoFull: {
    width: '100%',
    height: '75%',
  },
  photoCloseHint: {
    color: '#cbd5e1',
    marginTop: 14,
    fontSize: 13,
  },
});
