import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  Modal,
  Alert,
  Linking,
  Image,
} from 'react-native';
import apiClient from '../../services/api';
import applicationService from '../../services/applicationService';

export function formatOfferLetterUrl(url) {
  if (!url) return '';
  let cleanUrl = String(url).trim();
  if (cleanUrl.includes('res.cloudinary.com')) {
    cleanUrl = cleanUrl.replace('/raw/upload/', '/image/upload/');
    if (cleanUrl.toLowerCase().endsWith('.pdf')) {
      cleanUrl = cleanUrl.replace(/\.pdf$/i, '.jpg');
    }
  }
  return cleanUrl;
}

export function getDocumentPages(url, maxPages = 10) {
  if (!url) return [];
  const base = String(url).trim();
  if (!base.includes('res.cloudinary.com') || !base.includes('/image/upload/')) {
    return [{ page: 1, url: base }];
  }
  const cleanBase = base.replace(/\/image\/upload\/(pg_\d+\/)?/, '/image/upload/');
  const count = Math.max(1, Math.min(Number(maxPages) || 10, 20));
  const pages = [];
  for (let p = 1; p <= count; p++) {
    pages.push({
      page: p,
      url: cleanBase.replace('/image/upload/', `/image/upload/pg_${p}/`)
    });
  }
  return pages;
}

export function extractOffer(app) {
  if (!app) return null;
  if (app.offerLetterUrl && String(app.offerLetterUrl).trim()) {
    return {
      url: formatOfferLetterUrl(app.offerLetterUrl),
      ctc: app.offeredCtc || '',
      date: app.offerJoiningDate || app.joiningDate || '',
      selectedDate: app.selectedDate || app.selectionDate || '',
      pages: Number(app.offerPages || app.pages) || 10
    };
  }
  const notes = app.adminNotes || app.coverNotes || app.notes;
  if (notes && typeof notes === 'string') {
    const match = notes.match(/\[OFFER:(\{.*?\})\]/);
    if (match) {
      try {
        const parsed = JSON.parse(match[1]);
        if (parsed.url) {
          return {
            url: formatOfferLetterUrl(parsed.url),
            ctc: parsed.ctc || app.offeredCtc || '',
            date: parsed.date || app.offerJoiningDate || app.joiningDate || '',
            selectedDate: parsed.selectedDate || app.selectedDate || app.selectionDate || '',
            pages: Number(parsed.pages || app.offerPages || app.pages) || 10
          };
        }
      } catch (e) {}
    }
    const cldMatch = notes.match(/(https:\/\/res\.cloudinary\.com[^\s"'>]+)/);
    if (cldMatch) {
      return {
        url: formatOfferLetterUrl(cldMatch[1]),
        ctc: app.offeredCtc || '',
        date: app.offerJoiningDate || app.joiningDate || '',
        selectedDate: app.selectedDate || app.selectionDate || '',
        pages: 10
      };
    }
  }
  return null;
}

export default function OfferLettersScreen({ currentUser }) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offerLetters, setOfferLetters] = useState([]);
  const [applications, setApplications] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Preview Modal
  const [previewModal, setPreviewModal] = useState(null);

  // Upload Modal (for HR)
  const [uploadModalVisible, setUploadModalVisible] = useState(false);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [offerFileUrl, setOfferFileUrl] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [offeredCtc, setOfferedCtc] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const role = currentUser?.role || 'admin';
  const isHr = role === 'hr';
  const isAgent = role === 'agent' || role === 'partner';

  const loadData = useCallback(async () => {
    try {
      const queryParams = new URLSearchParams({
        role: role,
        userId: currentUser?.id || currentUser?._id || '',
        referralCode: currentUser?.referralCode || '',
        branch: currentUser?.branch || '',
        teamLeaderId: currentUser?.teamLeaderId || ''
      }).toString();

      const [offersRes, appsRes, hrsRes] = await Promise.all([
        apiClient.get(`/api/offer-letters?${queryParams}`).catch(() => ({ data: [] })),
        applicationService.getApplications().catch(() => []),
        apiClient.get('/api/users/hr').catch(() => ({ data: [] }))
      ]);

      const validOffers = Array.isArray(offersRes.data) ? offersRes.data : [];
      const appsList = Array.isArray(appsRes) ? appsRes : (appsRes?.applications || []);
      setApplications(appsList);

      const hrList = Array.isArray(hrsRes.data) ? hrsRes.data : (Array.isArray(hrsRes) ? hrsRes : []);
      const hrMap = {};
      hrList.forEach(h => {
        if (h.referralCode) {
          hrMap[String(h.referralCode).trim().toLowerCase()] = h.name;
        }
      });

      const appsListById = {};
      appsList.forEach(a => {
        if (a.id) appsListById[String(a.id)] = a;
        if (a._id) appsListById[String(a._id)] = a;
      });

      // Enrich validOffers from /api/offer-letters so referring HR is shown, NOT "Super Admin"
      const enrichedOffers = validOffers.map(vo => {
        const matchingApp = appsListById[String(vo.applicationId || vo.id || vo._id)];
        const refCode = String(matchingApp?.referredBy || vo.referredBy || '').trim().toLowerCase();
        const referringHrName = hrMap[refCode] || matchingApp?.hrName || matchingApp?.referringHrName;
        return {
          ...vo,
          hrName: referringHrName || (vo.hrName && vo.hrName !== 'Super Admin' ? vo.hrName : (referringHrName || (refCode ? `HR (${refCode})` : 'Direct'))),
          candidateName: vo.candidateName || matchingApp?.candidateName || matchingApp?.candidateDetails?.name || 'Candidate',
          jobTitle: vo.jobTitle || matchingApp?.jobTitle || 'Designation',
          companyName: vo.companyName || matchingApp?.companyName || 'Company',
          selectedDate: matchingApp?.selectedDate || matchingApp?.selectionDate || vo.selectedDate || ''
        };
      });

      const offerAppIds = new Set(validOffers.map(o => String(o.id || o._id || '')));
      const hrCode = String(currentUser?.referralCode || '').toLowerCase();
      const hrId = String(currentUser?.id || currentUser?._id || '');

      const filteredEnrichedOffers = isAgent
        ? enrichedOffers.filter(vo => {
            const refCode = String(vo.referredBy || vo.hrCode || '').trim().toLowerCase();
            return hrCode && refCode === hrCode;
          })
        : enrichedOffers;

      const appsWithOffer = appsList.filter(a => {
        const offer = extractOffer(a);
        if (!offer) return false;
        if (offerAppIds.has(String(a.id || a._id || ''))) return false;
        if (isAgent) {
          const matchCode = hrCode && String(a.referredBy || '').toLowerCase().trim() === hrCode;
          return matchCode;
        }
        if (isHr) {
          const matchCode = hrCode && String(a.referredBy || '').toLowerCase() === hrCode;
          const matchHrId = hrId && (String(a.offerLetterUploadedBy || '') === hrId || String(a.hrId || '') === hrId);
          return matchCode || matchHrId;
        }
        return true;
      }).map(a => {
        const offer = extractOffer(a) || {};
        return {
          ...a,
          candidateName: a.candidateName || a.candidateDetails?.name || 'Candidate',
          candidateEmail: a.candidateEmail || a.candidateDetails?.email || '',
          candidateMobile: a.candidateMobile || a.candidateDetails?.mobile || '',
          jobTitle: a.jobTitle || 'Designation',
          companyName: a.companyName || 'Company',
          hrName: (() => {
            const refCode = String(a.referredBy || '').trim().toLowerCase();
            return hrMap[refCode] || a.hrName || a.referringHrName || (a.referredBy ? `HR (${a.referredBy})` : 'Direct');
          })(),
          offerLetterUrl: offer.url || a.offerLetterUrl,
          offeredCtc: offer.ctc || a.offeredCtc || '',
          selectedDate: offer.selectedDate || a.selectedDate || a.selectionDate || '',
          offerJoiningDate: offer.date || a.offerJoiningDate || a.joiningDate || '',
          offerLetterUploadedAt: a.offerLetterUploadedAt || a.updatedAt || new Date().toISOString(),
          uploaderName: (() => {
            const refCode = String(a.referredBy || '').trim().toLowerCase();
            return a.offerLetterUploaderName || a.uploaderName || hrMap[refCode] || a.hrName || 'HR Executive';
          })()
        };
      });

      setOfferLetters([...filteredEnrichedOffers, ...appsWithOffer]);
    } catch (err) {
      console.error('Error loading offer letters:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [role, currentUser]);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  // Eligible selected candidates for offer letter upload (HR only)
  const selectedCandidates = useMemo(() => {
    const hrCode = String(currentUser?.referralCode || '').toLowerCase();
    return applications.filter(app => {
      const s = String(app.status || '').toLowerCase().trim();
      const isClosedOrSelected = ['selected', 'closed', 'joined', 'converted', 'hired', 'joined manipal'].includes(s) || s.includes('select');
      const isMyCand = !isHr || String(app.referredBy || '').toLowerCase() === hrCode || String(app.hrCode || '').toLowerCase() === hrCode;
      return isClosedOrSelected && isMyCand;
    });
  }, [applications, currentUser, isHr]);

  const filteredOfferLetters = useMemo(() => {
    return offerLetters.filter(item => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        (item.candidateName && item.candidateName.toLowerCase().includes(q)) ||
        (item.jobTitle && item.jobTitle.toLowerCase().includes(q)) ||
        (item.companyName && item.companyName.toLowerCase().includes(q)) ||
        (item.hrName && item.hrName.toLowerCase().includes(q));

      return matchSearch;
    });
  }, [offerLetters, searchQuery]);

  const handleUploadOfferLetter = async () => {
    if (!selectedAppId) {
      Alert.alert('Required', 'Please select a candidate to attach the offer letter.');
      return;
    }
    if (!offerFileUrl.trim()) {
      Alert.alert('Required', 'Please enter offer letter document URL or base64 data.');
      return;
    }

    try {
      setSubmitting(true);
      const offerMetadata = {
        url: offerFileUrl.trim(),
        ctc: offeredCtc.trim(),
        date: joiningDate.trim(),
        selectedDate: selectedDate.trim()
      };
      const offerTag = `[OFFER:${JSON.stringify(offerMetadata)}]`;

      await Promise.allSettled([
        apiClient.post('/api/offer-letters', {
          applicationId: selectedAppId,
          offerLetterBase64: offerFileUrl.trim(),
          offerLetterUrl: offerFileUrl.trim(),
          joiningDate: joiningDate.trim(),
          selectedDate: selectedDate.trim(),
          offeredCtc: offeredCtc.trim(),
          notes: notes.trim(),
          uploadedBy: currentUser?.id || currentUser?._id || '',
          uploaderName: currentUser?.name || 'HR Executive'
        }),
        apiClient.put(`/api/applications/${selectedAppId}/status`, {
          offerLetterUrl: offerFileUrl.trim(),
          offeredCtc: offeredCtc.trim(),
          joiningDate: joiningDate.trim(),
          selectedDate: selectedDate.trim(),
          offerNotes: notes.trim(),
          adminNotes: notes.trim() ? `${notes.trim()} ${offerTag}` : offerTag,
          uploadedBy: currentUser?.id || currentUser?._id || '',
          uploaderName: currentUser?.name || 'HR Executive'
        })
      ]);

      Alert.alert('Success', 'Offer letter uploaded and recorded successfully!');
      setUploadModalVisible(false);
      setSelectedAppId('');
      setOfferFileUrl('');
      setSelectedDate('');
      setJoiningDate('');
      setOfferedCtc('');
      setNotes('');
      loadData();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || err.message || 'Failed to upload offer letter');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteOfferLetter = (appId, candName) => {
    Alert.alert(
      'Remove Offer Letter',
      `Delete offer letter record for ${candName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Optimistically remove from state so the card immediately disappears
              setOfferLetters(prev => prev.filter(o => String(o.id || o._id || o.applicationId) !== String(appId)));

              const matchingApp = applications.find(a => String(a.id || a._id) === String(appId));
              let cleanedNotes = matchingApp?.adminNotes || '';
              if (cleanedNotes) {
                cleanedNotes = cleanedNotes.replace(/\[OFFER:.*?\]/g, '').replace(/https:\/\/res\.cloudinary\.com[^\s"'>]+/g, '').trim();
              }

              // Update MongoDB directly via status endpoint
              await apiClient.put(`/api/applications/${appId}/status`, {
                offerLetterUrl: '',
                offeredCtc: '',
                joiningDate: '',
                selectedDate: '',
                offerNotes: '',
                adminNotes: cleanedNotes
              });

              // Also gracefully attempt delete on offer-letters without throwing error if 404
              try {
                await apiClient.delete(`/api/offer-letters/${appId}`);
              } catch (delErr) {
                // Ignore missing route on server
              }

              loadData();
            } catch (err) {
              console.error('Delete error:', err);
              Alert.alert('Error', err.response?.data?.error || err.message || 'Failed to delete offer letter');
            }
          }
        }
      ]
    );
  };

  const getFullFileUrl = (url) => {
    if (!url) return null;
    const formatted = formatOfferLetterUrl(url);
    if (formatted.startsWith('http')) return formatted;
    return `https://api.jobs.forgeindiaconnect.in${formatted}`;
  };

  const handleOpenPreview = (item, fileUrl) => {
    if (!fileUrl) return;
    const initialPages = getDocumentPages(fileUrl, item.pages || 10);
    setPreviewModal({
      id: item.id || item._id,
      applicationId: item.applicationId || item.id || item._id,
      url: fileUrl,
      candidateName: item.candidateName || 'Candidate',
      companyName: item.companyName || '',
      jobTitle: item.jobTitle || '',
      pages: initialPages
    });
  };

  const handlePageError = (failedPageNum) => {
    setPreviewModal(prev => {
      if (!prev) return null;
      return {
        ...prev,
        pages: prev.pages.filter(p => p.page < failedPageNum)
      };
    });
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={styles.headerTitle}>📄 Offer Letters</Text>
            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>{role.toUpperCase()}</Text>
            </View>
          </View>
          <Text style={styles.headerSub}>
            Candidate offer letters & joining records repository
          </Text>
        </View>

        {isHr && (
          <TouchableOpacity
            style={styles.uploadBtn}
            onPress={() => setUploadModalVisible(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.uploadBtnText}>+ Upload Offer</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* KPI Stats Bar */}
      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiNumber}>{offerLetters.length}</Text>
          <Text style={styles.kpiLabel}>Total Offers</Text>
        </View>
        <View style={[styles.kpiCard, { borderColor: '#86efac', backgroundColor: '#f0fdf4' }]}>
          <Text style={[styles.kpiNumber, { color: '#16a34a' }]}>
            {offerLetters.filter(o => o.offeredCtc).length}
          </Text>
          <Text style={[styles.kpiLabel, { color: '#15803d' }]}>CTC Specified</Text>
        </View>
        <View style={[styles.kpiCard, { borderColor: '#bfdbfe', backgroundColor: '#eff6ff' }]}>
          <Text style={[styles.kpiNumber, { color: '#2563eb' }]}>
            {offerLetters.filter(o => o.offerJoiningDate).length}
          </Text>
          <Text style={[styles.kpiLabel, { color: '#1d4ed8' }]}>Joining Dated</Text>
        </View>
      </View>

      {/* Search Input */}
      <View style={styles.searchBox}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by candidate, company, role, HR..."
          placeholderTextColor="#94a3b8"
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          returnKeyType="search"
          blurOnSubmit={false}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearBtn}>
            <Text style={styles.clearBtnText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* List */}
      <ScrollView
        contentContainerStyle={{ padding: 14, paddingBottom: 60 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {loading && !refreshing ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color="#2563eb" />
            <Text style={styles.loadingText}>Loading offer letters...</Text>
          </View>
        ) : filteredOfferLetters.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📄</Text>
            <Text style={styles.emptyTitle}>No Offer Letters Found</Text>
            <Text style={styles.emptySub}>
              {searchQuery
                ? 'No offer letters match your search query.'
                : 'Upload offer letters for selected candidates to keep official records safe.'}
            </Text>
            {isHr && (
              <TouchableOpacity
                style={[styles.uploadBtn, { marginTop: 14, alignSelf: 'center' }]}
                onPress={() => setUploadModalVisible(true)}
              >
                <Text style={styles.uploadBtnText}>+ Upload Offer Letter</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          filteredOfferLetters.map((item, idx) => {
            const fileUrl = getFullFileUrl(item.offerLetterUrl);
            const isPdf = item.offerLetterUrl && item.offerLetterUrl.toLowerCase().includes('.pdf');

            return (
              <View key={item.id || item._id || idx} style={styles.offerCard}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.candidateName}>{item.candidateName}</Text>
                    <Text style={styles.jobInfo}>
                      {item.jobTitle} • {item.companyName}
                    </Text>
                  </View>
                  <View style={styles.statusPill}>
                    <Text style={styles.statusPillText}>{item.status || 'Selected'}</Text>
                  </View>
                </View>

                {/* Offer Details */}
                <View style={styles.detailsRow}>
                  {item.offeredCtc ? (
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>CTC</Text>
                      <Text style={styles.detailValue}>₹{item.offeredCtc}</Text>
                    </View>
                  ) : null}

                  {item.selectedDate ? (
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Selected Date</Text>
                      <Text style={[styles.detailValue, { color: '#059669' }]}>{item.selectedDate}</Text>
                    </View>
                  ) : null}

                  {item.offerJoiningDate ? (
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Joining Date</Text>
                      <Text style={styles.detailValue}>{item.offerJoiningDate}</Text>
                    </View>
                  ) : null}

                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>HR Executive</Text>
                    <Text style={styles.detailValue}>{item.hrName || 'Direct'}</Text>
                  </View>

                  {item.branch ? (
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Branch</Text>
                      <Text style={styles.detailValue}>{item.branch}</Text>
                    </View>
                  ) : null}
                </View>

                {item.offerNotes ? (
                  <View style={styles.notesBox}>
                    <Text style={styles.notesText}>📝 {item.offerNotes}</Text>
                  </View>
                ) : null}

                {/* Action Buttons */}
                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={[styles.viewDocBtn, { flex: 1.2 }]}
                    onPress={() => {
                      if (!fileUrl) return;
                      handleOpenPreview(item, fileUrl);
                    }}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.viewDocBtnText}>
                      👁️ View Document
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.viewDocBtn, { backgroundColor: '#f0fdf4', borderColor: '#86efac', flex: 0.9 }]}
                    onPress={() => {
                      const targetId = item.id || item._id || item.applicationId || '';
                      const downloadUrl = `https://api.jobs.forgeindiaconnect.in/api/offer-letters/view/${targetId}?download=1&url=${encodeURIComponent(fileUrl)}&name=${encodeURIComponent(item.candidateName || '')}`;
                      Linking.openURL(downloadUrl).catch(() => Alert.alert('Error', 'Unable to download document'));
                    }}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.viewDocBtnText, { color: '#16a34a' }]}>
                      ⬇️ Download
                    </Text>
                  </TouchableOpacity>

                  {(role === 'admin' || isHr) && (
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDeleteOfferLetter(item.id || item._id, item.candidateName)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.deleteBtnText}>🗑️</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Lightbox Preview Modal (Multi-Page Document View) */}
      <Modal visible={!!previewModal} transparent animationType="fade" onRequestClose={() => setPreviewModal(null)}>
        <View style={styles.previewBackdrop}>
          <View style={styles.previewCard}>
            <View style={styles.previewHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.previewTitle} numberOfLines={1}>
                  📄 {previewModal?.candidateName || 'Candidate'}
                </Text>
                <Text style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                  {previewModal?.pages?.length || 1} {(previewModal?.pages?.length || 1) === 1 ? 'Page' : 'Pages'} Available
                </Text>
              </View>
              <TouchableOpacity onPress={() => setPreviewModal(null)} style={{ padding: 6 }}>
                <Text style={{ fontSize: 20, fontWeight: '800', color: '#64748b' }}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              style={{ maxHeight: 460, backgroundColor: '#f1f5f9' }}
              contentContainerStyle={{ padding: 10, gap: 12 }}
              showsVerticalScrollIndicator={true}
            >
              {previewModal?.pages?.map((p) => (
                <View key={p.page} style={styles.pageCard}>
                  <View style={styles.pageCardHeader}>
                    <Text style={styles.pageNumberText}>
                      Page {p.page} of {previewModal.pages.length}
                    </Text>
                    <TouchableOpacity onPress={() => Linking.openURL(p.url).catch(() => {})}>
                      <Text style={styles.pageOpenText}>HD ↗</Text>
                    </TouchableOpacity>
                  </View>
                  <Image
                    source={{ uri: p.url }}
                    style={styles.pageImage}
                    resizeMode="contain"
                    onError={() => handlePageError(p.page)}
                  />
                </View>
              ))}
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { flex: 0.8 }]}
                onPress={() => setPreviewModal(null)}
              >
                <Text style={styles.modalCancelText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSaveBtn, { flex: 1.1, backgroundColor: '#16a34a' }]}
                onPress={() => {
                  const targetId = previewModal?.applicationId || previewModal?.id || '';
                  const downloadUrl = `https://api.jobs.forgeindiaconnect.in/api/offer-letters/view/${targetId}?download=1&url=${encodeURIComponent(previewModal?.url || '')}&name=${encodeURIComponent(previewModal?.candidateName || '')}`;
                  Linking.openURL(downloadUrl).catch(() => Alert.alert('Error', 'Unable to download document'));
                }}
              >
                <Text style={styles.modalSaveText}>⬇️ Download</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSaveBtn, { flex: 1.5 }]}
                onPress={() => {
                  const targetId = previewModal?.applicationId || previewModal?.id || '';
                  const viewUrl = `https://api.jobs.forgeindiaconnect.in/api/offer-letters/view/${targetId}?url=${encodeURIComponent(previewModal?.url || '')}&name=${encodeURIComponent(previewModal?.candidateName || '')}&company=${encodeURIComponent(previewModal?.companyName || '')}`;
                  Linking.openURL(viewUrl).catch(() => {
                    if (previewModal?.url) Linking.openURL(previewModal.url);
                  });
                }}
              >
                <Text style={styles.modalSaveText}>🌐 Open Full Document</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Upload Offer Modal */}
      <Modal visible={uploadModalVisible} transparent animationType="slide" onRequestClose={() => setUploadModalVisible(false)}>
        <View style={styles.previewBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Upload Offer Letter</Text>
              <TouchableOpacity onPress={() => setUploadModalVisible(false)} style={{ padding: 4 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: '#ffffff' }}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={{ padding: 16 }}>
              <Text style={styles.inputLabel}>1. Select Candidate *</Text>
              <View style={styles.candSelectBox}>
                {selectedCandidates.length === 0 ? (
                  <Text style={{ color: '#94a3b8', fontSize: 12 }}>No selected candidates found.</Text>
                ) : (
                  selectedCandidates.map(c => {
                    const isSelected = selectedAppId === (c.id || c._id);
                    return (
                      <TouchableOpacity
                        key={c.id || c._id}
                        style={[styles.candSelectItem, isSelected && styles.candSelectItemActive]}
                        onPress={() => setSelectedAppId(c.id || c._id)}
                      >
                        <Text style={[styles.candSelectName, isSelected && { color: '#1d4ed8' }]}>
                          {c.candidateName}
                        </Text>
                        <Text style={styles.candSelectJob}>
                          {c.jobTitle} • {c.companyName}
                        </Text>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>

              <Text style={[styles.inputLabel, { marginTop: 12 }]}>2. Document Link or Base64 *</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="https://... or data:image/... or data:application/pdf..."
                placeholderTextColor="#94a3b8"
                value={offerFileUrl}
                onChangeText={setOfferFileUrl}
              />

              <Text style={styles.inputLabel}>3. Offered CTC (Optional)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. 3.5 LPA or 35,000 / month"
                placeholderTextColor="#94a3b8"
                value={offeredCtc}
                onChangeText={setOfferedCtc}
              />

              <Text style={styles.inputLabel}>4. Selected Date (Optional)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="YYYY-MM-DD (e.g. 2026-11-04)"
                placeholderTextColor="#94a3b8"
                value={selectedDate}
                onChangeText={setSelectedDate}
              />

              <Text style={styles.inputLabel}>5. Joining Date (Optional)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="YYYY-MM-DD (e.g. 2026-12-01)"
                placeholderTextColor="#94a3b8"
                value={joiningDate}
                onChangeText={setJoiningDate}
              />

              <Text style={styles.inputLabel}>6. Notes / Remarks</Text>
              <TextInput
                style={[styles.modalInput, { height: 60 }]}
                placeholder="e.g. Branch operations, verified certificates"
                placeholderTextColor="#94a3b8"
                multiline
                value={notes}
                onChangeText={setNotes}
              />

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={() => setUploadModalVisible(false)}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.modalSaveBtn}
                  onPress={handleUploadOfferLetter}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={styles.modalSaveText}>Save Offer Letter</Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    backgroundColor: '#ffffff',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  headerSub: { fontSize: 11, color: '#64748b', marginTop: 2 },
  roleBadge: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  roleBadgeText: { fontSize: 10, fontWeight: '800', color: '#1d4ed8' },
  uploadBtn: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  uploadBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 12 },
  kpiRow: {
    flexDirection: 'row',
    padding: 14,
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
  },
  kpiNumber: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  kpiLabel: { fontSize: 10, fontWeight: '700', color: '#64748b', marginTop: 2 },
  searchBox: {
    marginHorizontal: 14,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  searchIcon: { fontSize: 14, marginRight: 6 },
  searchInput: { flex: 1, height: 40, fontSize: 13, color: '#0f172a' },
  clearBtn: { padding: 4 },
  clearBtnText: { fontSize: 14, color: '#94a3b8', fontWeight: 'bold' },
  centerContainer: { padding: 40, alignItems: 'center' },
  loadingText: { marginTop: 10, fontSize: 13, color: '#64748b', fontWeight: '600' },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 20,
  },
  emptyIcon: { fontSize: 40, marginBottom: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  emptySub: { fontSize: 12, color: '#64748b', textAlign: 'center', marginTop: 4 },
  offerCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 8,
  },
  candidateName: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  jobInfo: { fontSize: 12, fontWeight: '600', color: '#475569', marginTop: 2 },
  statusPill: {
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  statusPillText: { fontSize: 10.5, fontWeight: '800', color: '#047857' },
  detailsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingVertical: 10,
  },
  detailItem: { minWidth: '40%' },
  detailLabel: { fontSize: 10, color: '#94a3b8', fontWeight: '700' },
  detailValue: { fontSize: 12, fontWeight: '700', color: '#1e293b', marginTop: 2 },
  notesBox: {
    backgroundColor: '#f8fafc',
    padding: 8,
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  notesText: { fontSize: 11, color: '#475569', fontStyle: 'italic' },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  viewDocBtn: {
    flex: 1,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  viewDocBtnText: { color: '#1d4ed8', fontWeight: '800', fontSize: 12 },
  deleteBtn: {
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  deleteBtnText: { fontSize: 12 },
  previewBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  previewCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    maxHeight: '90%',
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    paddingBottom: 8,
    marginBottom: 10,
  },
  previewTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  previewImage: { width: '100%', height: 400, borderRadius: 8 },
  pageCard: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
  pageCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#f8fafc',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  pageNumberText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  pageOpenText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563eb',
  },
  pageImage: {
    width: '100%',
    height: 480,
    aspectRatio: 1 / 1.414,
    backgroundColor: '#ffffff',
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    maxHeight: '85%',
    overflow: 'hidden',
  },
  modalHeader: {
    backgroundColor: '#2563eb',
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: { color: '#ffffff', fontWeight: '800', fontSize: 16 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 },
  modalInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    marginBottom: 10,
    backgroundColor: '#ffffff',
    color: '#0f172a',
  },
  candSelectBox: {
    maxHeight: 140,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 6,
    backgroundColor: '#f8fafc',
  },
  candSelectItem: {
    padding: 8,
    borderRadius: 6,
    marginBottom: 4,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  candSelectItemActive: { borderColor: '#2563eb', backgroundColor: '#eff6ff' },
  candSelectName: { fontSize: 12, fontWeight: '700', color: '#1e293b' },
  candSelectJob: { fontSize: 10, color: '#64748b' },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalCancelText: { color: '#475569', fontWeight: '700', fontSize: 13 },
  modalSaveBtn: {
    flex: 1,
    backgroundColor: '#2563eb',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalSaveText: { color: '#ffffff', fontWeight: '800', fontSize: 13 },
});

