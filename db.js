/**
 * Veritabanı Katmanı — Firebase Firestore (Gerçek Zamanlı) & Yerel Demo Modu
 *
 * config.js içindeki firebase ayarları doluysa otomatik olarak Firebase Firestore'a
 * bağlanır ve anlık senkronizasyon (onSnapshot) başlatır.
 * Boşsa tarayıcı içi localStorage tabanlı Demo Modu ile çalışır.
 */

import { APP_CONFIG } from './config.js';

const LOCAL_STORAGE_KEY = 'uluterin_checklist_demo_v1';
const FIREBASE_SDK_VERSION = '10.14.1';

// ==================== TARİH YARDIMCILARI ====================

export function toDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateStr(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDaysToDateStr(dateStr, days) {
  const d = parseDateStr(dateStr);
  d.setDate(d.getDate() + days);
  return toDateStr(d);
}

/**
 * Verilen tarihe göre aktif/yaklaşan hafta sonunun Cumartesi tarihini (YYYY-MM-DD) döner.
 * Pazar günüyse içinde bulunulan hafta sonunun Cumartesini döner.
 */
export function getUpcomingWeekendDate(baseDate = new Date()) {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  const day = d.getDay(); // 0=Pazar, 6=Cumartesi
  if (day === 0) {
    d.setDate(d.getDate() - 1);
  } else {
    d.setDate(d.getDate() + (6 - day));
  }
  return toDateStr(d);
}

export function formatWeekendRange(saturdayStr) {
  if (!saturdayStr) return '';
  const sat = parseDateStr(saturdayStr);
  const sun = new Date(sat.getFullYear(), sat.getMonth(), sat.getDate() + 1);

  const monthFmt = new Intl.DateTimeFormat('tr-TR', { month: 'long' });
  const satDay = sat.getDate();
  const sunDay = sun.getDate();
  const satMonth = monthFmt.format(sat);
  const sunMonth = monthFmt.format(sun);

  if (sat.getFullYear() !== sun.getFullYear()) {
    return `${satDay} ${satMonth} ${sat.getFullYear()} – ${sunDay} ${sunMonth} ${sun.getFullYear()}`;
  }
  if (sat.getMonth() !== sun.getMonth()) {
    return `${satDay} ${satMonth} – ${sunDay} ${sunMonth} ${sat.getFullYear()}`;
  }
  return `${satDay}–${sunDay} ${satMonth} ${sat.getFullYear()}`;
}

export function buildMeetingTitle(saturdayStr) {
  const range = formatWeekendRange(saturdayStr);
  return `${range} Toplantısı`;
}

export function isFirebaseConfigured() {
  const fb = APP_CONFIG.firebase || {};
  return Boolean(
    fb.apiKey &&
      fb.projectId &&
      fb.apiKey.trim() !== '' &&
      fb.projectId.trim() !== '' &&
      !fb.apiKey.includes('BURAYA') &&
      !fb.projectId.includes('BURAYA')
  );
}

function generateId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// ==================== ÖRNEK DEMO VERİSİ ====================

function buildSeedData() {
  const thisWeekend = getUpcomingWeekendDate();
  const lastWeekend = addDaysToDateStr(thisWeekend, -7);
  const nowIso = new Date().toISOString();
  const lastWeekIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const activeMeetingId = `meeting_${thisWeekend}`;
  const pastMeetingId = `meeting_${lastWeekend}`;

  return {
    meetings: [
      {
        id: activeMeetingId,
        title: buildMeetingTitle(thisWeekend),
        weekendDate: thisWeekend,
        status: 'active',
        summary: '',
        createdAt: nowIso,
        completedAt: null,
      },
      {
        id: pastMeetingId,
        title: buildMeetingTitle(lastWeekend),
        weekendDate: lastWeekend,
        status: 'completed',
        summary: 'ÖTR teslim takvimi netleştirildi, mekanik şasi revizyonu onaylandı. Motor sürücü testi gelecek haftaya aktarıldı.',
        createdAt: lastWeekIso,
        completedAt: lastWeekIso,
      },
    ],
    topics: [
      {
        id: generateId('topic'),
        meetingId: activeMeetingId,
        title: 'Ön Tasarım Raporu (ÖTR) son revizyon ve görev dağılımı',
        details:
          'Raporun 4. ve 5. bölümlerindeki teknik çizimler ve ağırlık bütçesi tablosu güncellenecek.\n\nKontrol edilecekler:\n- Sistem mimarisi diyagramı\n- Maliyet tablosu (güncel kur ile)\n- Risk analizi matrisi',
        category: 'Raporlama',
        priority: 'high',
        author: 'Ali Eren',
        discussed: false,
        discussedAt: null,
        decision: '',
        carriedOverCount: 0,
        originMeetingTitle: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: generateId('topic'),
        meetingId: activeMeetingId,
        title: 'Motor sürücü kartı ısınma testi ve akım limitleri',
        details:
          'Tam yük altında 3 dakika çalışmada MOSFET sıcaklıkları 78°C seviyesine çıktı. Soğutucu blok eklenmesi veya PWM frekansının düşürülmesi değerlendirilecek.',
        category: 'Elektronik',
        priority: 'high',
        author: 'Mert',
        discussed: false,
        discussedAt: null,
        decision: '',
        carriedOverCount: 1,
        originMeetingTitle: buildMeetingTitle(lastWeekend),
        createdAt: lastWeekIso,
        updatedAt: nowIso,
      },
      {
        id: generateId('topic'),
        meetingId: activeMeetingId,
        title: 'Otonom görev yazılımında kamera gecikme (latency) optimizasyonu',
        details:
          'OpenCV + YOLO çıkarım süresi Raspberry Pi / Jetson üzerinde 95ms civarında. TensorRT FP16 dönüşümü ile 30ms altına indirme denemesi konuşulacak.',
        category: 'Yazılım',
        priority: 'normal',
        author: 'Zeynep',
        discussed: true,
        discussedAt: nowIso,
        decision: 'TensorRT FP16 pipeline bu hafta içi test edilecek, hedef 30 FPS stabil görüntü işleme.',
        carriedOverCount: 0,
        originMeetingTitle: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: generateId('topic'),
        meetingId: activeMeetingId,
        title: 'Karbon fiber gövde bağlantıları ve titreşim sönümleme',
        details:
          'IMU sensörünün titreşimden etkilenmemesi için silikon damper yerleşimi CAD üzerinde incelenecek. CNC kesim dosyaları onaylanacak.',
        category: 'Mekanik',
        priority: 'normal',
        author: 'Kaan',
        discussed: false,
        discussedAt: null,
        decision: '',
        carriedOverCount: 0,
        originMeetingTitle: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: generateId('topic'),
        meetingId: activeMeetingId,
        title: 'Sponsorluk sunumu ve atölye malzeme sipariş listesi',
        details:
          'Eksik batarya (6S LiPo), konnektör ve yedek pervane siparişleri için bütçe onayı alınacak.',
        category: 'Genel',
        priority: 'low',
        author: 'Selin',
        discussed: false,
        discussedAt: null,
        decision: '',
        carriedOverCount: 0,
        originMeetingTitle: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      // Geçmiş hafta konuları
      {
        id: generateId('topic'),
        meetingId: pastMeetingId,
        title: 'Şasi ağırlık hedefi ve alüminyum 7075 parça revizyonu',
        details: 'Toplam ağırlığı 250g azaltmak için yan plakaların cep boşaltma (pocketing) tasarımı görüşüldü.',
        category: 'Mekanik',
        priority: 'high',
        author: 'Kaan',
        discussed: true,
        discussedAt: lastWeekIso,
        decision: 'Revize CAD onaylandı; Pazartesi günü atölyede CNC kesime verilecek.',
        carriedOverCount: 0,
        originMeetingTitle: '',
        createdAt: lastWeekIso,
        updatedAt: lastWeekIso,
      },
      {
        id: generateId('topic'),
        meetingId: pastMeetingId,
        title: 'Yer istasyonu (GCS) telemetri protokolü seçimi',
        details: 'MAVLink üzerinden özel paket formatı mı yoksa JSON over WebSocket mi kullanılacağı değerlendirildi.',
        category: 'Yazılım',
        priority: 'normal',
        author: 'Zeynep',
        discussed: true,
        discussedAt: lastWeekIso,
        decision: 'Standart MAVLink protokolü ile devam edilmesine, arayüzde 10Hz güncelleme kullanılmasına karar verildi.',
        carriedOverCount: 0,
        originMeetingTitle: '',
        createdAt: lastWeekIso,
        updatedAt: lastWeekIso,
      },
      {
        id: generateId('topic'),
        meetingId: pastMeetingId,
        title: 'Teknofest yarışma şartnamesi değişikliklerinin incelenmesi',
        details: 'Yeni yayınlanan şartnamedeki güvenlik şalteri (kill-switch) ve acil durdurma kuralları kontrol edildi.',
        category: 'Genel',
        priority: 'high',
        author: 'Ali Eren',
        discussed: true,
        discussedAt: lastWeekIso,
        decision: 'Fiziksel acil durdurma butonu gövde üstüne, erişilebilir kırmızı kapaklı olarak eklenecek.',
        carriedOverCount: 0,
        originMeetingTitle: '',
        createdAt: lastWeekIso,
        updatedAt: lastWeekIso,
      },
    ],
  };
}

// ==================== YEREL DEMO STORE (localStorage) ====================

class LocalStore {
  constructor() {
    this.mode = 'local';
    this.listeners = new Set();
    this.data = this._load();
    this._ensureActiveMeeting();

    // Başka sekmeden değişiklik olursa senkronize et
    window.addEventListener('storage', (e) => {
      if (e.key === LOCAL_STORAGE_KEY) {
        this.data = this._load();
        this._emit();
      }
    });
  }

  _load() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.meetings) && Array.isArray(parsed.topics)) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('Demo verisi okunamadı, sıfırlanıyor:', err);
    }
    const seed = buildSeedData();
    this._save(seed);
    return seed;
  }

  _save(data = this.data) {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  }

  _ensureActiveMeeting() {
    const hasActive = this.data.meetings.some((m) => m.status === 'active');
    if (!hasActive) {
      const saturday = getUpcomingWeekendDate();
      this.data.meetings.unshift({
        id: `meeting_${saturday}_${Date.now().toString(36)}`,
        title: buildMeetingTitle(saturday),
        weekendDate: saturday,
        status: 'active',
        summary: '',
        createdAt: new Date().toISOString(),
        completedAt: null,
      });
      this._save();
    }
  }

  _emit() {
    const snapshot = {
      meetings: structuredClone(this.data.meetings),
      topics: structuredClone(this.data.topics),
    };
    this.listeners.forEach((cb) => cb(snapshot));
  }

  subscribe(callback) {
    this.listeners.add(callback);
    callback({
      meetings: structuredClone(this.data.meetings),
      topics: structuredClone(this.data.topics),
    });
    return () => this.listeners.delete(callback);
  }

  async addTopic(topicInput) {
    const now = new Date().toISOString();
    const topic = {
      id: generateId('topic'),
      meetingId: topicInput.meetingId,
      title: topicInput.title.trim(),
      details: (topicInput.details || '').trim(),
      category: topicInput.category || 'Genel',
      priority: topicInput.priority || 'normal',
      author: (topicInput.author || 'Ekip Üyesi').trim(),
      discussed: false,
      discussedAt: null,
      decision: (topicInput.decision || '').trim(),
      carriedOverCount: 0,
      originMeetingTitle: '',
      createdAt: now,
      updatedAt: now,
    };
    this.data.topics.push(topic);
    this._save();
    this._emit();
    return topic;
  }

  async updateTopic(topicId, updates) {
    const idx = this.data.topics.findIndex((t) => t.id === topicId);
    if (idx === -1) return;
    this.data.topics[idx] = {
      ...this.data.topics[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this._save();
    this._emit();
  }

  async toggleDiscussed(topicId, discussed) {
    await this.updateTopic(topicId, {
      discussed,
      discussedAt: discussed ? new Date().toISOString() : null,
    });
  }

  async deleteTopic(topicId) {
    this.data.topics = this.data.topics.filter((t) => t.id !== topicId);
    this._save();
    this._emit();
  }

  async updateMeeting(meetingId, updates) {
    const idx = this.data.meetings.findIndex((m) => m.id === meetingId);
    if (idx === -1) return;
    this.data.meetings[idx] = {
      ...this.data.meetings[idx],
      ...updates,
    };
    this._save();
    this._emit();
  }

  async completeAndRollover({
    currentMeetingId,
    meetingSummary,
    nextWeekendDate,
    nextTitle,
    carryOverUnchecked = true,
  }) {
    const now = new Date().toISOString();
    const current = this.data.meetings.find((m) => m.id === currentMeetingId);
    if (!current) throw new Error('Aktif toplantı bulunamadı.');

    // Mevcut toplantıyı tamamla
    current.status = 'completed';
    current.summary = (meetingSummary || '').trim();
    current.completedAt = now;

    // Yeni hafta toplantısını oluştur
    const newMeetingId = `meeting_${nextWeekendDate}_${Date.now().toString(36)}`;
    const newMeeting = {
      id: newMeetingId,
      title: (nextTitle || buildMeetingTitle(nextWeekendDate)).trim(),
      weekendDate: nextWeekendDate,
      status: 'active',
      summary: '',
      createdAt: now,
      completedAt: null,
    };
    this.data.meetings.unshift(newMeeting);

    let movedCount = 0;
    if (carryOverUnchecked) {
      this.data.topics.forEach((t) => {
        if (t.meetingId === currentMeetingId && !t.discussed) {
          t.meetingId = newMeetingId;
          t.carriedOverCount = (t.carriedOverCount || 0) + 1;
          if (!t.originMeetingTitle) {
            t.originMeetingTitle = current.title;
          }
          t.updatedAt = now;
          movedCount++;
        }
      });
    }

    this._save();
    this._emit();
    return { newMeeting, movedCount };
  }

  async moveTopicToActive(topicId, activeMeetingId, fromMeetingTitle) {
    const topic = this.data.topics.find((t) => t.id === topicId);
    if (!topic) return;
    topic.meetingId = activeMeetingId;
    topic.discussed = false;
    topic.discussedAt = null;
    topic.carriedOverCount = (topic.carriedOverCount || 0) + 1;
    if (!topic.originMeetingTitle && fromMeetingTitle) {
      topic.originMeetingTitle = fromMeetingTitle;
    }
    topic.updatedAt = new Date().toISOString();
    this._save();
    this._emit();
  }

  async resetDemoData() {
    this.data = buildSeedData();
    this._save();
    this._emit();
  }
}

// ==================== FIREBASE FIRESTORE STORE (GERÇEK ZAMANLI) ====================

class FirebaseStore {
  constructor(db, fs) {
    this.mode = 'firebase';
    this.db = db;
    this.fs = fs;
    this.meetings = [];
    this.topics = [];
    this.meetingsLoaded = false;
    this.topicsLoaded = false;
    this.ensuringMeeting = false;
    this.listeners = new Set();
    this.errorListeners = new Set();
    this.unsubMeetings = null;
    this.unsubTopics = null;
    this._startRealtimeSync();
  }

  _startRealtimeSync() {
    const { collection, onSnapshot } = this.fs;

    this.unsubMeetings = onSnapshot(
      collection(this.db, 'meetings'),
      (snap) => {
        this.meetings = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        this.meetingsLoaded = true;
        this._ensureActiveMeetingIfNeeded();
        this._emitIfReady();
      },
      (err) => {
        console.error('Firestore meetings dinleme hatası:', err);
        this.errorListeners.forEach((cb) => cb(err));
      }
    );

    this.unsubTopics = onSnapshot(
      collection(this.db, 'topics'),
      (snap) => {
        this.topics = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        this.topicsLoaded = true;
        this._emitIfReady();
      },
      (err) => {
        console.error('Firestore topics dinleme hatası:', err);
        this.errorListeners.forEach((cb) => cb(err));
      }
    );
  }

  async _ensureActiveMeetingIfNeeded() {
    if (this.ensuringMeeting) return;
    const hasActive = this.meetings.some((m) => m.status === 'active');
    if (hasActive) return;

    this.ensuringMeeting = true;
    try {
      const { doc, setDoc } = this.fs;
      const saturday = getUpcomingWeekendDate();
      // Deterministik ID kullanarak aynı anda iki kişinin çift toplantı oluşturmasını önle
      const docId = `meeting_${saturday}`;
      await setDoc(
        doc(this.db, 'meetings', docId),
        {
          title: buildMeetingTitle(saturday),
          weekendDate: saturday,
          status: 'active',
          summary: '',
          createdAt: new Date().toISOString(),
          completedAt: null,
        },
        { merge: true }
      );
    } catch (err) {
      console.error('İlk aktif toplantı oluşturulamadı:', err);
      this.errorListeners.forEach((cb) => cb(err));
    } finally {
      this.ensuringMeeting = false;
    }
  }

  _emitIfReady() {
    if (!this.meetingsLoaded || !this.topicsLoaded) return;
    const snapshot = {
      meetings: [...this.meetings],
      topics: [...this.topics],
    };
    this.listeners.forEach((cb) => cb(snapshot));
  }

  subscribe(callback, onError) {
    this.listeners.add(callback);
    if (onError) this.errorListeners.add(onError);
    if (this.meetingsLoaded && this.topicsLoaded) {
      callback({ meetings: [...this.meetings], topics: [...this.topics] });
    }
    return () => {
      this.listeners.delete(callback);
      if (onError) this.errorListeners.delete(onError);
    };
  }

  async addTopic(topicInput) {
    const { doc, setDoc } = this.fs;
    const now = new Date().toISOString();
    const id = generateId('topic');
    const topic = {
      meetingId: topicInput.meetingId,
      title: topicInput.title.trim(),
      details: (topicInput.details || '').trim(),
      category: topicInput.category || 'Genel',
      priority: topicInput.priority || 'normal',
      author: (topicInput.author || 'Ekip Üyesi').trim(),
      discussed: false,
      discussedAt: null,
      decision: (topicInput.decision || '').trim(),
      carriedOverCount: 0,
      originMeetingTitle: '',
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(doc(this.db, 'topics', id), topic);
    return { id, ...topic };
  }

  async updateTopic(topicId, updates) {
    const { doc, updateDoc } = this.fs;
    await updateDoc(doc(this.db, 'topics', topicId), {
      ...updates,
      updatedAt: new Date().toISOString(),
    });
  }

  async toggleDiscussed(topicId, discussed) {
    await this.updateTopic(topicId, {
      discussed,
      discussedAt: discussed ? new Date().toISOString() : null,
    });
  }

  async deleteTopic(topicId) {
    const { doc, deleteDoc } = this.fs;
    await deleteDoc(doc(this.db, 'topics', topicId));
  }

  async updateMeeting(meetingId, updates) {
    const { doc, updateDoc } = this.fs;
    await updateDoc(doc(this.db, 'meetings', meetingId), updates);
  }

  async completeAndRollover({
    currentMeetingId,
    meetingSummary,
    nextWeekendDate,
    nextTitle,
    carryOverUnchecked = true,
  }) {
    const { doc, writeBatch } = this.fs;
    const now = new Date().toISOString();
    const current = this.meetings.find((m) => m.id === currentMeetingId);
    if (!current) throw new Error('Aktif toplantı bulunamadı.');

    const batch = writeBatch(this.db);

    // 1. Mevcut toplantıyı tamamlandı olarak işaretle
    batch.update(doc(this.db, 'meetings', currentMeetingId), {
      status: 'completed',
      summary: (meetingSummary || '').trim(),
      completedAt: now,
    });

    // 2. Gelecek haftanın aktif toplantısını oluştur
    const newMeetingId = `meeting_${nextWeekendDate}_${Date.now().toString(36)}`;
    const newMeeting = {
      title: (nextTitle || buildMeetingTitle(nextWeekendDate)).trim(),
      weekendDate: nextWeekendDate,
      status: 'active',
      summary: '',
      createdAt: now,
      completedAt: null,
    };
    batch.set(doc(this.db, 'meetings', newMeetingId), newMeeting);

    // 3. İşaretlenmeyen (konuşulmayan) konuları atomik olarak yeni haftaya aktar
    let movedCount = 0;
    if (carryOverUnchecked) {
      const pendingTopics = this.topics.filter(
        (t) => t.meetingId === currentMeetingId && !t.discussed
      );
      for (const topic of pendingTopics) {
        batch.update(doc(this.db, 'topics', topic.id), {
          meetingId: newMeetingId,
          carriedOverCount: (topic.carriedOverCount || 0) + 1,
          originMeetingTitle: topic.originMeetingTitle || current.title,
          updatedAt: now,
        });
        movedCount++;
      }
    }

    await batch.commit();
    return { newMeeting: { id: newMeetingId, ...newMeeting }, movedCount };
  }

  async moveTopicToActive(topicId, activeMeetingId, fromMeetingTitle) {
    const topic = this.topics.find((t) => t.id === topicId);
    if (!topic) return;
    await this.updateTopic(topicId, {
      meetingId: activeMeetingId,
      discussed: false,
      discussedAt: null,
      carriedOverCount: (topic.carriedOverCount || 0) + 1,
      originMeetingTitle: topic.originMeetingTitle || fromMeetingTitle || '',
    });
  }
}

// ==================== STORE FABRİKASI ====================

export async function createStore() {
  if (!isFirebaseConfigured()) {
    return new LocalStore();
  }

  const [{ initializeApp }, fs] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-firestore.js`),
  ]);

  const app = initializeApp(APP_CONFIG.firebase);
  const db = fs.getFirestore(app);
  return new FirebaseStore(db, fs);
}
