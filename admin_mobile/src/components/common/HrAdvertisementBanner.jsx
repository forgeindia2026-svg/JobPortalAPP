import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  Modal,
  ScrollView,
  StyleSheet,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WebView } from 'react-native-webview';
import { ACTIVE_API_URL } from '../../constants/config';

const getTodayYmd = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const getAdKey = (ad) => String(ad?.id || ad?._id || ad?.title || '');

const buildVideoPlayerHtml = (videoUrl, posterUrl, lockSeeking) => {
  const safeVideo = JSON.stringify(String(videoUrl || ''));
  const safePoster = JSON.stringify(String(posterUrl || ''));
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; height: 100%; background: #000; overflow: hidden; display: flex; align-items: center; justify-content: center; }
    video { width: 100%; height: 100%; object-fit: contain; background: #000; }
    #tapOverlay {
      position: fixed; inset: 0; background: rgba(0,0,0,0.55);
      display: none; flex-direction: column; align-items: center; justify-content: center; gap: 10px;
      color: #fff; font-family: sans-serif; font-weight: 800; font-size: 14px;
    }
    .playCircle {
      width: 62px; height: 62px; border-radius: 50%; background: #ef4444;
      border: 3px solid #fff; display: flex; align-items: center; justify-content: center;
      font-size: 24px; padding-left: 4px; box-shadow: 0 6px 20px rgba(239,68,68,0.6);
    }
  </style>
</head>
<body>
  <video id="vid" autoplay playsinline webkit-playsinline controls controlsList="nodownload"></video>
  <div id="tapOverlay">
    <div class="playCircle">&#9654;</div>
    <div>Tap to Play Video</div>
  </div>
  <script>
    (function() {
      var vid = document.getElementById('vid');
      var overlay = document.getElementById('tapOverlay');
      var lockSeeking = ${lockSeeking ? 'true' : 'false'};
      var maxWatched = 0;
      vid.src = ${safeVideo};
      var poster = ${safePoster};
      if (poster) vid.poster = poster;

      function post(obj) {
        try {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify(obj));
          }
        } catch (e) {}
      }

      vid.addEventListener('loadedmetadata', function() {
        var dur = Math.ceil(vid.duration || 0);
        post({ type: 'meta', duration: dur, remaining: dur });
      });

      vid.addEventListener('timeupdate', function() {
        var cur = vid.currentTime || 0;
        var dur = vid.duration || 0;
        if (lockSeeking && cur > maxWatched + 1.5) {
          vid.currentTime = maxWatched;
          return;
        }
        if (cur > maxWatched) maxWatched = cur;
        if (dur > 0) {
          var rem = Math.max(0, Math.ceil(dur - cur));
          var pct = Math.min(100, Math.round((cur / dur) * 100));
          post({ type: 'progress', remaining: rem, duration: Math.ceil(dur), pct: pct });
        }
      });

      vid.addEventListener('seeking', function() {
        if (lockSeeking && vid.currentTime > maxWatched + 1.5) {
          vid.currentTime = maxWatched;
        }
      });

      vid.addEventListener('play', function() {
        overlay.style.display = 'none';
      });

      vid.addEventListener('ended', function() {
        post({ type: 'ended' });
      });

      overlay.addEventListener('click', function() {
        vid.play().then(function() { overlay.style.display = 'none'; }).catch(function() {});
      });

      setTimeout(function() {
        var p = vid.play();
        if (p && typeof p.catch === 'function') {
          p.catch(function() { overlay.style.display = 'flex'; });
        }
      }, 250);
    })();
  </script>
</body>
</html>`;
};

export default function HrAdvertisementBanner({ currentUser, disablePopup = false }) {
  const [ads, setAds] = useState([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [showPopup, setShowPopup] = useState(false);
  const [watchedVideoIds, setWatchedVideoIds] = useState([]);
  const [videoRemainingSec, setVideoRemainingSec] = useState(null);
  const [videoProgressPct, setVideoProgressPct] = useState(0);

  const userKey = currentUser?.id || currentUser?._id || currentUser?.referralCode || 'hr';
  const storageKey = `fic_hr_ad_dismissed_date_${userKey}`;
  const watchedVideosKey = `fic_hr_ad_watched_videos_${userKey}`;

  const markVideoWatched = async (adId) => {
    if (!adId) return;
    setWatchedVideoIds((prev) => {
      if (prev.includes(adId)) return prev;
      const updated = [...prev, adId];
      AsyncStorage.setItem(watchedVideosKey, JSON.stringify(updated)).catch(() => {});
      return updated;
    });
  };

  useEffect(() => {
    let mounted = true;
    const loadAds = async () => {
      try {
        const rawWatched = await AsyncStorage.getItem(watchedVideosKey).catch(() => null);
        let watched = [];
        try {
          const parsed = rawWatched ? JSON.parse(rawWatched) : [];
          if (Array.isArray(parsed)) watched = parsed.map(String);
        } catch {
          watched = [];
        }
        if (mounted) setWatchedVideoIds(watched);

        const branchParam = encodeURIComponent(currentUser?.branch || '');
        const roleParam = encodeURIComponent(currentUser?.role || '');
        const res = await fetch(`${ACTIVE_API_URL}/api/advertisements/active?branch=${branchParam}&role=${roleParam}`);
        if (!res.ok) return;
        const data = await res.json();
        if (!mounted || !Array.isArray(data) || data.length === 0) return;
        setAds(data);
        if (disablePopup) return;

        // Priority 1: Unwatched VIDEO announcement pops up immediately!
        const unwatchedVideoIdx = data.findIndex(
          (a) => Boolean(a.videoUrl) && !watched.includes(getAdKey(a))
        );
        if (unwatchedVideoIdx !== -1) {
          setActiveIdx(unwatchedVideoIdx);
          setShowPopup(true);
          return;
        }

        // Priority 2: Daily morning popup for image/text announcements
        const dismissedDate = await AsyncStorage.getItem(storageKey).catch(() => null);
        const today = getTodayYmd();
        if (dismissedDate !== today) {
          setShowPopup(true);
        }
      } catch (err) {
        console.warn('Error loading HR advertisements:', err);
      }
    };
    loadAds();
    return () => { mounted = false; };
  }, [storageKey, watchedVideosKey, currentUser?.branch, currentUser?.role]);

  useEffect(() => {
    if (ads.length <= 1 || showPopup) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % ads.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [ads.length, showPopup]);

  const currentAd = ads.length > 0 ? (ads[activeIdx % ads.length] || ads[0]) : null;
  const currentAdKey = getAdKey(currentAd);
  const isVideoAd = Boolean(currentAd?.videoUrl);
  const isVideoWatched = !isVideoAd || watchedVideoIds.includes(currentAdKey);
  const isMustWatchLocked = showPopup && isVideoAd && !isVideoWatched;

  useEffect(() => {
    setVideoRemainingSec(null);
    setVideoProgressPct(0);
  }, [showPopup, currentAdKey]);

  const handleClosePopup = async () => {
    if (isMustWatchLocked) return;
    setShowPopup(false);
    try {
      await AsyncStorage.setItem(storageKey, getTodayYmd());
    } catch {
      // ignore
    }
  };

  const resolveMedia = (url) => {
    if (!url) return '';
    if (url.startsWith('data:') || url.startsWith('http')) return url;
    return `${ACTIVE_API_URL}${url.startsWith('/') ? '' : '/'}${url}`;
  };

  const handleWebViewMessage = (event) => {
    try {
      const msg = JSON.parse(event?.nativeEvent?.data || '{}');
      if (msg.type === 'meta' && typeof msg.remaining === 'number') {
        setVideoRemainingSec(msg.remaining);
      } else if (msg.type === 'progress') {
        if (typeof msg.remaining === 'number') setVideoRemainingSec(msg.remaining);
        if (typeof msg.pct === 'number') setVideoProgressPct(msg.pct);
      } else if (msg.type === 'ended') {
        setVideoRemainingSec(0);
        setVideoProgressPct(100);
        markVideoWatched(currentAdKey);
      }
    } catch {
      // ignore
    }
  };

  if (!ads || ads.length === 0 || !currentAd) return null;

  return (
    <>
      {/* HERO SECTION BANNER */}
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={() => setShowPopup(true)}
        style={styles.heroCard}
      >
        {isVideoAd ? (
          <View style={styles.heroPosterWrap}>
            {currentAd.imageUrl ? (
              <Image
                source={{ uri: resolveMedia(currentAd.imageUrl) }}
                style={styles.heroImage}
                resizeMode="contain"
              />
            ) : (
              <View style={[styles.heroImage, styles.videoHeroFallback]}>
                <Text style={{ fontSize: 34, marginBottom: 6 }}>🎬</Text>
                <Text style={styles.videoHeroFallbackText}>Video Announcement</Text>
              </View>
            )}
            <View style={styles.playOverlay}>
              <View style={styles.playCircle}>
                <Text style={styles.playTriangle}>▶</Text>
              </View>
            </View>
            <View style={[styles.floatingBadge, { backgroundColor: '#ef4444' }]}>
              <Text style={[styles.badgeText, { color: '#ffffff' }]}>🎬 VIDEO ANNOUNCEMENT</Text>
            </View>
          </View>
        ) : currentAd.imageUrl ? (
          <View style={styles.heroPosterWrap}>
            <Image
              source={{ uri: resolveMedia(currentAd.imageUrl) }}
              style={styles.heroImage}
              resizeMode="contain"
            />
            <View style={styles.floatingBadge}>
              <Text style={styles.badgeText}>✨ {currentAd.badgeText || 'ANNOUNCEMENT'}</Text>
            </View>
          </View>
        ) : null}

        <View style={styles.heroFooter}>
          {!currentAd.imageUrl && !isVideoAd ? (
            <View style={styles.heroTopRow}>
              <View style={styles.badgePill}>
                <Text style={styles.badgeText}>✨ {currentAd.badgeText || 'ANNOUNCEMENT'}</Text>
              </View>
              <Text style={styles.tapHint}>Tap to View ↗</Text>
            </View>
          ) : null}

          <View style={styles.heroBottomRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>{currentAd.title}</Text>
              {currentAd.description ? (
                <Text style={styles.heroDesc} numberOfLines={3}>{currentAd.description}</Text>
              ) : null}
            </View>
            {ads.length > 1 ? (
              <View style={styles.navRow}>
                <TouchableOpacity
                  onPress={() => setActiveIdx((prev) => (prev - 1 + ads.length) % ads.length)}
                  style={styles.navBtn}
                >
                  <Text style={styles.navBtnText}>◀</Text>
                </TouchableOpacity>
                <Text style={styles.counterText}>{(activeIdx % ads.length) + 1}/{ads.length}</Text>
                <TouchableOpacity
                  onPress={() => setActiveIdx((prev) => (prev + 1) % ads.length)}
                  style={styles.navBtn}
                >
                  <Text style={styles.navBtnText}>▶</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        </View>
      </TouchableOpacity>

      {/* DAILY MORNING / MANDATORY VIDEO POPUP MODAL */}
      <Modal
        visible={showPopup}
        transparent={!isVideoAd}
        animationType="fade"
        statusBarTranslucent={isVideoAd}
        onRequestClose={() => {
          if (!isMustWatchLocked) handleClosePopup();
        }}
      >
        <View style={[styles.modalOverlay, isVideoAd && styles.fullScreenOverlay]}>
          <View style={[styles.modalCard, isVideoAd && styles.fullScreenCard]}>
            <View style={[styles.modalHeader, isVideoAd && styles.fullScreenHeader]}>
              <View style={[styles.badgePill, isVideoAd && { backgroundColor: '#ef4444' }]}>
                <Text style={[styles.badgeText, isVideoAd && { color: '#ffffff' }]}>
                  {isVideoAd ? '🎬 VIDEO ANNOUNCEMENT' : `✨ ${currentAd.badgeText || 'ANNOUNCEMENT'}`}
                </Text>
              </View>
              {isMustWatchLocked ? (
                <View style={styles.lockHeaderPill}>
                  <Text style={styles.lockHeaderText}>
                    🔒 {videoRemainingSec !== null ? `${videoRemainingSec}s left` : 'Must Watch'}
                  </Text>
                </View>
              ) : (
                <TouchableOpacity onPress={handleClosePopup} style={styles.closeCircle}>
                  <Text style={styles.closeCircleText}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            {isVideoAd ? (
              <View style={styles.fullScreenVideoWrap}>
                <WebView
                  key={`${currentAdKey}_${isMustWatchLocked ? 'locked' : 'free'}`}
                  source={{
                    html: buildVideoPlayerHtml(
                      resolveMedia(currentAd.videoUrl),
                      currentAd.imageUrl ? resolveMedia(currentAd.imageUrl) : '',
                      isMustWatchLocked
                    ),
                  }}
                  style={styles.fullScreenWebView}
                  javaScriptEnabled
                  domStorageEnabled
                  allowsInlineMediaPlayback
                  mediaPlaybackRequiresUserAction={false}
                  allowsFullscreenVideo
                  onMessage={handleWebViewMessage}
                />
                {isMustWatchLocked && (
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${videoProgressPct}%` }]} />
                  </View>
                )}
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 500 }}>
                {currentAd.imageUrl ? (
                  <View style={styles.modalImageWrap}>
                    <Image
                      source={{ uri: resolveMedia(currentAd.imageUrl) }}
                      style={styles.modalImage}
                      resizeMode="contain"
                    />
                  </View>
                ) : null}

                <View style={styles.modalBody}>
                  <Text style={styles.modalTitle}>{currentAd.title}</Text>
                  {currentAd.description ? (
                    <Text style={styles.modalDesc}>{currentAd.description}</Text>
                  ) : null}
                </View>
              </ScrollView>
            )}

            {isVideoAd && (
              <View style={styles.fullScreenMetaBox}>
                <Text style={styles.fullScreenTitle} numberOfLines={2}>{currentAd.title}</Text>
                {currentAd.description ? (
                  <Text style={styles.fullScreenDesc} numberOfLines={2}>{currentAd.description}</Text>
                ) : null}
                {isMustWatchLocked && (
                  <Text style={styles.fullScreenLockHint}>
                    🔒 Watch full video once to unlock Close
                    {videoRemainingSec !== null ? ` (${videoRemainingSec}s left)` : ''}
                  </Text>
                )}
              </View>
            )}

            <View style={[styles.modalFooter, isVideoAd && styles.fullScreenFooter]}>
              {ads.length > 1 ? (
                <View style={[styles.modalNavRow, isMustWatchLocked && { opacity: 0.4 }]}>
                  <TouchableOpacity
                    disabled={isMustWatchLocked}
                    onPress={() => setActiveIdx((prev) => (prev - 1 + ads.length) % ads.length)}
                    style={styles.modalNavBtn}
                  >
                    <Text style={styles.modalNavBtnText}>◀ Prev</Text>
                  </TouchableOpacity>
                  <Text style={styles.modalCounter}>{(activeIdx % ads.length) + 1}/{ads.length}</Text>
                  <TouchableOpacity
                    disabled={isMustWatchLocked}
                    onPress={() => setActiveIdx((prev) => (prev + 1) % ads.length)}
                    style={styles.modalNavBtn}
                  >
                    <Text style={styles.modalNavBtnText}>Next ▶</Text>
                  </TouchableOpacity>
                </View>
              ) : <View />}

              <TouchableOpacity
                disabled={isMustWatchLocked}
                onPress={handleClosePopup}
                style={[
                  styles.closePrimaryBtn,
                  isMustWatchLocked && styles.closeLockedBtn,
                  !isMustWatchLocked && isVideoAd && styles.closeUnlockedBtn,
                ]}
              >
                <Text style={styles.closePrimaryBtnText}>
                  {isMustWatchLocked
                    ? `🔒 ${videoRemainingSec !== null ? `Wait (${videoRemainingSec}s)` : 'Watch Video'}`
                    : isVideoAd
                    ? '✅ Close ✕'
                    : 'Close ✕'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    backgroundColor: '#1e3a8a',
    borderRadius: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#3b82f6',
    elevation: 4,
    overflow: 'hidden',
  },
  heroPosterWrap: {
    width: '100%',
    backgroundColor: '#0b1224',
    position: 'relative',
  },
  videoHeroFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f172a',
  },
  videoHeroFallbackText: {
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: '800',
  },
  playOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(239, 68, 68, 0.95)',
    borderWidth: 2.5,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  playTriangle: {
    color: '#ffffff',
    fontSize: 22,
    marginLeft: 3,
  },
  floatingBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: '#facc15',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  heroFooter: {
    padding: 12,
  },
  heroBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  badgePill: {
    backgroundColor: '#facc15',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: {
    color: '#0f172a',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  tapHint: {
    color: '#bfdbfe',
    fontSize: 11,
    fontWeight: '700',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  navBtn: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  navBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  counterText: {
    color: '#e2e8f0',
    fontSize: 11,
    fontWeight: '800',
  },
  heroImage: {
    width: '100%',
    height: 220,
    backgroundColor: '#0b1224',
  },
  heroTitle: {
    color: '#ffffff',
    fontSize: 15.5,
    fontWeight: '900',
    marginBottom: 4,
  },
  heroDesc: {
    color: '#e2e8f0',
    fontSize: 12.5,
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.84)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    width: '100%',
    maxWidth: 440,
    overflow: 'hidden',
    elevation: 10,
  },
  modalHeader: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lockHeaderPill: {
    backgroundColor: 'rgba(250, 204, 21, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.55)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  lockHeaderText: {
    color: '#fde047',
    fontSize: 11,
    fontWeight: '800',
  },
  closeCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeCircleText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13,
  },
  videoWrap: {
    width: '100%',
    backgroundColor: '#000000',
  },
  videoWebView: {
    width: '100%',
    height: 240,
    backgroundColor: '#000000',
  },
  progressTrack: {
    width: '100%',
    height: 4,
    backgroundColor: '#1e293b',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#22c55e',
  },
  modalImageWrap: {
    backgroundColor: '#0f172a',
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalImage: {
    width: '100%',
    height: 280,
  },
  modalBody: {
    padding: 16,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0f172a',
    marginBottom: 6,
  },
  modalDesc: {
    fontSize: 13.5,
    color: '#475569',
    lineHeight: 20,
  },
  mustWatchNote: {
    marginTop: 12,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 10,
    padding: 10,
  },
  mustWatchNoteText: {
    color: '#92400e',
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },
  modalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  modalNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalNavBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  modalNavBtnText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '800',
  },
  modalCounter: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '800',
  },
  closePrimaryBtn: {
    backgroundColor: '#1e3a8a',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
  },
  closeLockedBtn: {
    backgroundColor: '#94a3b8',
  },
  closeUnlockedBtn: {
    backgroundColor: '#059669',
  },
  closePrimaryBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13,
  },
  fullScreenOverlay: {
    backgroundColor: '#000000',
    padding: 0,
  },
  fullScreenCard: {
    width: '100%',
    height: '100%',
    maxWidth: '100%',
    borderRadius: 0,
    backgroundColor: '#000000',
    flex: 1,
  },
  fullScreenHeader: {
    paddingTop: 38,
    paddingBottom: 12,
    backgroundColor: '#0f172a',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.12)',
  },
  fullScreenVideoWrap: {
    flex: 1,
    width: '100%',
    backgroundColor: '#000000',
  },
  fullScreenWebView: {
    flex: 1,
    width: '100%',
    backgroundColor: '#000000',
  },
  fullScreenMetaBox: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  fullScreenTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
  },
  fullScreenDesc: {
    color: '#cbd5e1',
    fontSize: 12.5,
    marginTop: 2,
  },
  fullScreenLockHint: {
    color: '#fde047',
    fontSize: 11.5,
    fontWeight: '700',
    marginTop: 4,
  },
  fullScreenFooter: {
    backgroundColor: '#0f172a',
    borderTopColor: 'rgba(255,255,255,0.12)',
    paddingBottom: 20,
  },
});
