/**
 * Veritabanı Katmanı — Firebase Firestore (Gerçek Zamanlı) & Yerel Demo Modu
 *
 * - meetings: Cuma toplantıları (aktif + geçmiş arşiv)
 * - topics:   Toplantı gündem konuları ve alınan kararlar
 * - users:    Takım üyeleri ve Root yönetici hesapları (SHA-256 şifre özeti)
 *
 * config.js içindeki firebase ayarları doluysa otomatik olarak Firebase Firestore'a
 * bağlanır ve anlık senkronizasyon (onSnapshot) başlatır.
 * Boşsa tarayıcı içi localStorage tabanlı Demo Modu ile çalışır.
 */

import { APP_CONFIG } from './config.js';

const LOCAL_STORAGE_KEY = 'uluterin_checklist_demo_v2';
const FIREBASE_SDK_VERSION = '10.14.1';

// ==================== ŞİFRE ÖZETLEME (SHA-256) ====================

// HTTPS / localhost dışında (ör. yerel ağ IP'si) da çalışması için saf JS SHA-256 yedeği
function sha256Fallback(ascii) {
  const rightRotate = (value, amount) => (value >>> amount) | (value << (32 - amount));
  const maxWord = Math.pow(2, 32);
  let result = '';
  const words = [];
  const asciiBitLength = ascii.length * 8;

  const hash = sha256Fallback._h || [];
  const k = sha256Fallback._k || [];
  let primeCounter = k.length;

  const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  sha256Fallback._h = hash;
  sha256Fallback._k = k;

  const h = hash.slice(0, 8);
  ascii += '\x80';
  while ((ascii.length % 64) - 56) ascii += '\x00';
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = h.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = h[0];
      const e = h[4];
      const temp1 =
        h[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & h[5]) ^ (~e & h[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & h[1]) ^ (a & h[2]) ^ (h[1] & h[2]));
      h.unshift((temp1 + temp2) | 0);
      h[4] = (h[4] + temp1) | 0;
      h.pop();
    }
    for (let i = 0; i < 8; i++) h[i] = (h[i] + oldHash[i]) | 0;
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (h[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

export async function hashPassword(plainPassword) {
  const input = `uluterin-salt-v1::${String(plainPassword)}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  const utf8 = unescape(encodeURIComponent(input));
  return sha256Fallback(utf8);
}

export function normalizeUsername(raw = '') {
  return String(raw)
    .trim()
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9._-]/g, '');
}

// ==================== TARİH YARDIMCILARI (HER CUMA) ====================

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
 * Verilen tarihe göre yaklaşan Cuma gününün tarihini (YYYY-MM-DD) döner.
 * Bugün Cuma ise bugünün tarihini döner.
 */
export function getUpcomingFridayDate(baseDate = new Date()) {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  const day = d.getDay(); // 0=Pazar, 5=Cuma, 6=Cumartesi
  const daysUntilFriday = (5 - day + 7) % 7;
  d.setDate(d.getDate() + daysUntilFriday);
  return toDateStr(d);
}

export function formatMeetingDate(dateStr) {
  if (!dateStr) return '';
  const d = parseDateStr(dateStr);
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function buildMeetingTitle(dateStr) {
  if (!dateStr) return 'Cuma Toplantısı';
  const d = parseDateStr(dateStr);
  const formatted = formatMeetingDate(dateStr);
  const dayName = new Intl.DateTimeFormat('tr-TR', { weekday: 'long' }).format(d);
  const capDay = dayName.charAt(0).toLocaleUpperCase('tr-TR') + dayName.slice(1);
  return `${formatted} ${capDay} Toplantısı`;
}

export function getMeetingDateField(meeting) {
  return meeting?.meetingDate || meeting?.weekendDate || getUpcomingFridayDate();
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

async function buildSeedData() {
  const thisFriday = getUpcomingFridayDate();
  const lastFriday = addDaysToDateStr(thisFriday, -7);
  const nowIso = new Date().toISOString();
  const lastWeekIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const activeMeetingId = `meeting_${thisFriday}`;
  const pastMeetingId = `meeting_${lastFriday}`;

  const rootCfg = APP_CONFIG.defaultRoot || {
    username: 'root',
    fullName: 'Takım Kaptanı (Root)',
    password: 'uluterin2026',
    department: 'Genel',
  };

  const [rootHash, memberHash] = await Promise.all([
    hashPassword(rootCfg.password),
    hashPassword('1234'),
  ]);

  return {
    users: [
      {
        id: normalizeUsername(rootCfg.username) || 'root',
        username: normalizeUsername(rootCfg.username) || 'root',
        fullName: rootCfg.fullName || 'Takım Kaptanı (Root)',
        role: 'root',
        department: rootCfg.department || 'Genel',
        passwordHash: rootHash,
        createdAt: lastWeekIso,
        updatedAt: nowIso,
      },
      {
        id: 'alieren',
        username: 'alieren',
        fullName: 'Ali Eren',
        role: 'member',
        department: 'Yazılım',
        passwordHash: memberHash,
        createdAt: lastWeekIso,
        updatedAt: lastWeekIso,
      },
      {
        id: 'zeynep',
        username: 'zeynep',
        fullName: 'Zeynep',
        role: 'member',
        department: 'Elektronik',
        passwordHash: memberHash,
        createdAt: lastWeekIso,
        updatedAt: lastWeekIso,
      },
      {
        id: 'kaan',
        username: 'kaan',
        fullName: 'Kaan',
        role: 'member',
        department: 'Mekanik',
        passwordHash: memberHash,
        createdAt: lastWeekIso,
        updatedAt: lastWeekIso,
      },
    ],
    meetings: [
      {
        id: activeMeetingId,
        title: buildMeetingTitle(thisFriday),
        meetingDate: thisFriday,
        status: 'active',
        summary: '',
        createdAt: nowIso,
        completedAt: null,
      },
      {
        id: pastMeetingId,
        title: buildMeetingTitle(lastFriday),
        meetingDate: lastFriday,
        status: 'completed',
        summary:
          'ÖTR teslim takvimi netleştirildi, mekanik sızdırmazlık gövdesi onaylandı. Motor sürücü termal testi bu Cumaya aktarıldı.',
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
          'Raporun 4. ve 5. bölümlerindeki teknik çizimler, batarya/ağırlık bütçesi ve sistem mimarisi güncellenecek.\n\nKontrol edilecekler:\n- Sistem blok diyagramı\n- Maliyet tablosu\n- Risk analizi matrisi',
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
        title: 'İtici (thruster) ESC sürücü kartı ısınma ve akım testi',
        details:
          'Tam yük altında 3 dakikalık havuz testinde sürücü sıcaklıkları 74°C seviyesine çıktı. Alüminyum soğutucu plaka ve akım limiti konuşulacak.',
        category: 'Elektronik',
        priority: 'high',
        author: 'Zeynep',
        discussed: false,
        discussedAt: null,
        decision: '',
        carriedOverCount: 1,
        originMeetingTitle: buildMeetingTitle(lastFriday),
        createdAt: lastWeekIso,
        updatedAt: nowIso,
      },
      {
        id: generateId('topic'),
        meetingId: activeMeetingId,
        title: 'Su altı görüntü işleme pipeline gecikme (latency) optimizasyonu',
        details:
          'Kapı/hedef tespit modelinde Jetson üzerinde TensorRT FP16 dönüşümü ile 30 FPS üzeri kararlı çıkarım testleri değerlendirilecek.',
        category: 'Yazılım',
        priority: 'normal',
        author: 'Ali Eren',
        discussed: true,
        discussedAt: nowIso,
        decision: 'TensorRT FP16 pipeline onaylandı; Salı günü havuz görüntüleri ile doğrulama yapılacak.',
        carriedOverCount: 0,
        originMeetingTitle: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: generateId('topic'),
        meetingId: activeMeetingId,
        title: 'Elektronik tüp O-ring sızdırmazlık ve basınç testi',
        details:
          'Çift O-ring kanallı pleksi/alüminyum kapak montajı sonrası vakum ve 4 metre derinlik eşdeğeri basınç testi planlanacak.',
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
          'Yedek LiPo batarya, su geçirmez konnektörler ve kablo kılıfı siparişleri için bütçe onayı alınacak.',
        category: 'Genel',
        priority: 'low',
        author: 'Takım Kaptanı (Root)',
        discussed: false,
        discussedAt: null,
        decision: '',
        carriedOverCount: 0,
        originMeetingTitle: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      // Geçmiş Cuma konuları
      {
        id: generateId('topic'),
        meetingId: pastMeetingId,
        title: 'Gövde şasi ağırlık dengesi ve yüzerlik (buoyancy) hesabı',
        details:
          'Aracın hafif pozitif yüzerlikte kalması için üst köpük yerleşimi ve batarya ağırlık merkezi simülasyonu görüşüldü.',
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
        details: 'MAVLink tabanlı telemetri akışı ve derinlik/IMU sensör verilerinin arayüzde gösterimi konuşuldu.',
        category: 'Yazılım',
        priority: 'normal',
        author: 'Ali Eren',
        discussed: true,
        discussedAt: lastWeekIso,
        decision: 'MAVLink üzerinden 10Hz telemetri ile devam edilmesine karar verildi.',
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
  constructor(initialData) {
    this.mode = 'local';
    this.listeners = new Set();
    this.data = initialData;
    this._ensureActiveMeeting();

    window.addEventListener('storage', (e) => {
      if (e.key === LOCAL_STORAGE_KEY) {
        const reloaded = this._loadSync();
        if (reloaded) {
          this.data = reloaded;
          this._emit();
        }
      }
    });
  }

  static async create() {
    let data = null;
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          Array.isArray(parsed.meetings) &&
          Array.isArray(parsed.topics) &&
          Array.isArray(parsed.users) &&
          parsed.users.length > 0
        ) {
          data = parsed;
        }
      }
    } catch (err) {
      console.warn('Demo verisi okunamadı, yeniden oluşturuluyor:', err);
    }

    if (!data) {
      data = await buildSeedData();
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
    }

    return new LocalStore(data);
  }

  _loadSync() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  _save(data = this.data) {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  }

  _ensureActiveMeeting() {
    const hasActive = this.data.meetings.some((m) => m.status === 'active');
    if (!hasActive) {
      const friday = getUpcomingFridayDate();
      this.data.meetings.unshift({
        id: `meeting_${friday}_${Date.now().toString(36)}`,
        title: buildMeetingTitle(friday),
        meetingDate: friday,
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
      users: structuredClone(this.data.users),
    };
    this.listeners.forEach((cb) => cb(snapshot));
  }

  subscribe(callback) {
    this.listeners.add(callback);
    callback({
      meetings: structuredClone(this.data.meetings),
      topics: structuredClone(this.data.topics),
      users: structuredClone(this.data.users),
    });
    return () => this.listeners.delete(callback);
  }

  // ---- KULLANICI / AUTH İŞLEMLERİ ----

  async authenticate(username, password) {
    const uname = normalizeUsername(username);
    const user = this.data.users.find((u) => u.username === uname);
    if (!user) return null;
    const hash = await hashPassword(password);
    return user.passwordHash === hash ? structuredClone(user) : null;
  }

  async addUser({ username, fullName, password, role = 'member', department = 'Genel' }) {
    const uname = normalizeUsername(username);
    if (!uname || uname.length < 2) {
      throw new Error('Kullanıcı adı en az 2 geçerli karakter olmalıdır.');
    }
    if (this.data.users.some((u) => u.username === uname)) {
      throw new Error(`"${uname}" kullanıcı adı zaten kayıtlı.`);
    }
    if (!password || password.length < 4) {
      throw new Error('Şifre en az 4 karakter olmalıdır.');
    }
    const now = new Date().toISOString();
    const user = {
      id: uname,
      username: uname,
      fullName: fullName.trim(),
      role: role === 'root' ? 'root' : 'member',
      department: department || 'Genel',
      passwordHash: await hashPassword(password),
      createdAt: now,
      updatedAt: now,
    };
    this.data.users.push(user);
    this._save();
    this._emit();
    return structuredClone(user);
  }

  async updateUser(userId, { fullName, role, department }) {
    const idx = this.data.users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error('Kullanıcı bulunamadı.');
    const target = this.data.users[idx];

    if (target.role === 'root' && role !== 'root') {
      const rootCount = this.data.users.filter((u) => u.role === 'root').length;
      if (rootCount <= 1) {
        throw new Error('Sistemde en az bir Root yönetici kalmalıdır.');
      }
    }

    this.data.users[idx] = {
      ...target,
      fullName: fullName.trim(),
      role: role === 'root' ? 'root' : 'member',
      department: department || target.department || 'Genel',
      updatedAt: new Date().toISOString(),
    };
    this._save();
    this._emit();
  }

  async changeUserPassword(userId, newPassword) {
    if (!newPassword || newPassword.length < 4) {
      throw new Error('Yeni şifre en az 4 karakter olmalıdır.');
    }
    const idx = this.data.users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error('Kullanıcı bulunamadı.');
    const newHash = await hashPassword(newPassword);
    this.data.users[idx].passwordHash = newHash;
    this.data.users[idx].updatedAt = new Date().toISOString();
    this._save();
    this._emit();
    return newHash;
  }

  async deleteUser(userId) {
    const target = this.data.users.find((u) => u.id === userId);
    if (!target) return;
    if (target.role === 'root') {
      const rootCount = this.data.users.filter((u) => u.role === 'root').length;
      if (rootCount <= 1) {
        throw new Error('Son Root yönetici hesabı silinemez.');
      }
    }
    this.data.users = this.data.users.filter((u) => u.id !== userId);
    this._save();
    this._emit();
  }

  // ---- KONU & TOPLANTI İŞLEMLERİ ----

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
    nextMeetingDate,
    nextTitle,
    carryOverUnchecked = true,
  }) {
    const now = new Date().toISOString();
    const current = this.data.meetings.find((m) => m.id === currentMeetingId);
    if (!current) throw new Error('Aktif toplantı bulunamadı.');

    current.status = 'completed';
    current.summary = (meetingSummary || '').trim();
    current.completedAt = now;

    const newMeetingId = `meeting_${nextMeetingDate}_${Date.now().toString(36)}`;
    const newMeeting = {
      id: newMeetingId,
      title: (nextTitle || buildMeetingTitle(nextMeetingDate)).trim(),
      meetingDate: nextMeetingDate,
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
    this.data = await buildSeedData();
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
    this.users = [];
    this.meetingsLoaded = false;
    this.topicsLoaded = false;
    this.usersLoaded = false;
    this.ensuringMeeting = false;
    this.ensuringRoot = false;
    this.listeners = new Set();
    this.errorListeners = new Set();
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

    this.unsubUsers = onSnapshot(
      collection(this.db, 'users'),
      (snap) => {
        this.users = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        this.usersLoaded = true;
        this._ensureRootUserIfNeeded();
        this._emitIfReady();
      },
      (err) => {
        console.error('Firestore users dinleme hatası:', err);
        this.errorListeners.forEach((cb) => cb(err));
      }
    );
  }

  async _ensureActiveMeetingIfNeeded() {
    if (this.ensuringMeeting) return;
    if (this.meetings.some((m) => m.status === 'active')) return;

    this.ensuringMeeting = true;
    try {
      const { doc, setDoc } = this.fs;
      const friday = getUpcomingFridayDate();
      const docId = `meeting_${friday}`;
      await setDoc(
        doc(this.db, 'meetings', docId),
        {
          title: buildMeetingTitle(friday),
          meetingDate: friday,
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

  async _ensureRootUserIfNeeded() {
    if (this.ensuringRoot) return;
    if (this.users.some((u) => u.role === 'root')) return;

    this.ensuringRoot = true;
    try {
      const { doc, setDoc } = this.fs;
      const rootCfg = APP_CONFIG.defaultRoot || {
        username: 'root',
        fullName: 'Takım Kaptanı (Root)',
        password: 'uluterin2026',
        department: 'Genel',
      };
      const uname = normalizeUsername(rootCfg.username) || 'root';
      const now = new Date().toISOString();
      await setDoc(
        doc(this.db, 'users', uname),
        {
          username: uname,
          fullName: rootCfg.fullName || 'Takım Kaptanı (Root)',
          role: 'root',
          department: rootCfg.department || 'Genel',
          passwordHash: await hashPassword(rootCfg.password),
          createdAt: now,
          updatedAt: now,
        },
        { merge: true }
      );
    } catch (err) {
      console.error('Varsayılan root kullanıcısı oluşturulamadı:', err);
      this.errorListeners.forEach((cb) => cb(err));
    } finally {
      this.ensuringRoot = false;
    }
  }

  _emitIfReady() {
    if (!this.meetingsLoaded || !this.topicsLoaded || !this.usersLoaded) return;
    const snapshot = {
      meetings: [...this.meetings],
      topics: [...this.topics],
      users: [...this.users],
    };
    this.listeners.forEach((cb) => cb(snapshot));
  }

  subscribe(callback, onError) {
    this.listeners.add(callback);
    if (onError) this.errorListeners.add(onError);
    if (this.meetingsLoaded && this.topicsLoaded && this.usersLoaded) {
      callback({
        meetings: [...this.meetings],
        topics: [...this.topics],
        users: [...this.users],
      });
    }
    return () => {
      this.listeners.delete(callback);
      if (onError) this.errorListeners.delete(onError);
    };
  }

  // ---- KULLANICI / AUTH İŞLEMLERİ ----

  async authenticate(username, password) {
    const uname = normalizeUsername(username);
    if (!uname) return null;

    // Canlı snapshot henüz gelmediyse doğrudan Firestore'dan oku
    let user = this.users.find((u) => u.username === uname);
    if (!user) {
      const { doc, getDoc } = this.fs;
      const snap = await getDoc(doc(this.db, 'users', uname));
      if (snap.exists()) {
        user = { id: snap.id, ...snap.data() };
      } else if (
        uname === normalizeUsername(APP_CONFIG.defaultRoot?.username || 'root') &&
        !this.users.some((u) => u.role === 'root')
      ) {
        await this._ensureRootUserIfNeeded();
        const retrySnap = await getDoc(doc(this.db, 'users', uname));
        if (retrySnap.exists()) {
          user = { id: retrySnap.id, ...retrySnap.data() };
        }
      }
    }
    if (!user) return null;
    const hash = await hashPassword(password);
    return user.passwordHash === hash ? { ...user } : null;
  }

  async addUser({ username, fullName, password, role = 'member', department = 'Genel' }) {
    const { doc, getDoc, setDoc } = this.fs;
    const uname = normalizeUsername(username);
    if (!uname || uname.length < 2) {
      throw new Error('Kullanıcı adı en az 2 geçerli karakter olmalıdır.');
    }
    if (!password || password.length < 4) {
      throw new Error('Şifre en az 4 karakter olmalıdır.');
    }
    const existing = await getDoc(doc(this.db, 'users', uname));
    if (existing.exists()) {
      throw new Error(`"${uname}" kullanıcı adı zaten kayıtlı.`);
    }
    const now = new Date().toISOString();
    const userData = {
      username: uname,
      fullName: fullName.trim(),
      role: role === 'root' ? 'root' : 'member',
      department: department || 'Genel',
      passwordHash: await hashPassword(password),
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(doc(this.db, 'users', uname), userData);
    return { id: uname, ...userData };
  }

  async updateUser(userId, { fullName, role, department }) {
    const { doc, updateDoc } = this.fs;
    const target = this.users.find((u) => u.id === userId);
    if (!target) throw new Error('Kullanıcı bulunamadı.');

    if (target.role === 'root' && role !== 'root') {
      const rootCount = this.users.filter((u) => u.role === 'root').length;
      if (rootCount <= 1) {
        throw new Error('Sistemde en az bir Root yönetici kalmalıdır.');
      }
    }

    await updateDoc(doc(this.db, 'users', userId), {
      fullName: fullName.trim(),
      role: role === 'root' ? 'root' : 'member',
      department: department || target.department || 'Genel',
      updatedAt: new Date().toISOString(),
    });
  }

  async changeUserPassword(userId, newPassword) {
    if (!newPassword || newPassword.length < 4) {
      throw new Error('Yeni şifre en az 4 karakter olmalıdır.');
    }
    const { doc, updateDoc } = this.fs;
    const newHash = await hashPassword(newPassword);
    await updateDoc(doc(this.db, 'users', userId), {
      passwordHash: newHash,
      updatedAt: new Date().toISOString(),
    });
    return newHash;
  }

  async deleteUser(userId) {
    const { doc, deleteDoc } = this.fs;
    const target = this.users.find((u) => u.id === userId);
    if (!target) return;
    if (target.role === 'root') {
      const rootCount = this.users.filter((u) => u.role === 'root').length;
      if (rootCount <= 1) {
        throw new Error('Son Root yönetici hesabı silinemez.');
      }
    }
    await deleteDoc(doc(this.db, 'users', userId));
  }

  // ---- KONU & TOPLANTI İŞLEMLERİ ----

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
    nextMeetingDate,
    nextTitle,
    carryOverUnchecked = true,
  }) {
    const { doc, writeBatch } = this.fs;
    const now = new Date().toISOString();
    const current = this.meetings.find((m) => m.id === currentMeetingId);
    if (!current) throw new Error('Aktif toplantı bulunamadı.');

    const batch = writeBatch(this.db);

    batch.update(doc(this.db, 'meetings', currentMeetingId), {
      status: 'completed',
      summary: (meetingSummary || '').trim(),
      completedAt: now,
    });

    const newMeetingId = `meeting_${nextMeetingDate}_${Date.now().toString(36)}`;
    const newMeeting = {
      title: (nextTitle || buildMeetingTitle(nextMeetingDate)).trim(),
      meetingDate: nextMeetingDate,
      status: 'active',
      summary: '',
      createdAt: now,
      completedAt: null,
    };
    batch.set(doc(this.db, 'meetings', newMeetingId), newMeeting);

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
    return await LocalStore.create();
  }

  const [{ initializeApp }, fs] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-firestore.js`),
  ]);

  const app = initializeApp(APP_CONFIG.firebase);
  const db = fs.getFirestore(app);
  return new FirebaseStore(db, fs);
}
