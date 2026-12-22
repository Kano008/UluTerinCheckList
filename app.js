import { APP_CONFIG } from './config.js';
import {
  addDaysToDateStr,
  buildMeetingTitle,
  createStore,
  getUpcomingWeekendDate,
} from './db.js';

// ==================== SABİTLER & DURUM ====================

const THEME_KEY = 'uluterin_theme';
const AUTHOR_KEY = 'uluterin_author_name';
const PIN_UNLOCK_KEY = 'uluterin_pin_unlock_sig';

const state = {
  store: null,
  meetings: [],
  topics: [],
  loaded: false,

  activeTab: 'active', // 'active' | 'history'
  activeSearch: '',
  activeStatusFilter: 'all', // 'all' | 'pending' | 'discussed'
  activeCategory: 'ALL',

  historySearch: '',
  historyCategory: 'ALL',

  expandedTopics: new Set(),
  expandedHistoryMeetings: new Set(),
  decisionDrafts: new Map(), // topicId -> düzenlenmekte olan karar metni
};

// ==================== DOM REFERANSLARI ====================

const el = {
  pinScreen: document.getElementById('pinScreen'),
  pinTeamName: document.getElementById('pinTeamName'),
  pinSubtitle: document.getElementById('pinSubtitle'),
  pinForm: document.getElementById('pinForm'),
  pinUserName: document.getElementById('pinUserName'),
  pinInput: document.getElementById('pinInput'),
  pinError: document.getElementById('pinError'),

  appShell: document.getElementById('appShell'),
  headerTeamName: document.getElementById('headerTeamName'),
  headerSubtitle: document.getElementById('headerSubtitle'),
  syncBadge: document.getElementById('syncBadge'),
  syncLabel: document.getElementById('syncLabel'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  themeIconSun: document.getElementById('themeIconSun'),
  themeIconMoon: document.getElementById('themeIconMoon'),
  lockBtn: document.getElementById('lockBtn'),

  demoBanner: document.getElementById('demoBanner'),
  resetDemoBtn: document.getElementById('resetDemoBtn'),
  errorBanner: document.getElementById('errorBanner'),
  loadingBox: document.getElementById('loadingBox'),

  tabActiveBtn: document.getElementById('tabActiveBtn'),
  tabHistoryBtn: document.getElementById('tabHistoryBtn'),
  activeTabCount: document.getElementById('activeTabCount'),
  historyTabCount: document.getElementById('historyTabCount'),
  newTopicBtn: document.getElementById('newTopicBtn'),

  activeView: document.getElementById('activeView'),
  activeMeetingTitle: document.getElementById('activeMeetingTitle'),
  editMeetingBtn: document.getElementById('editMeetingBtn'),
  copySummaryBtn: document.getElementById('copySummaryBtn'),
  completeMeetingBtn: document.getElementById('completeMeetingBtn'),
  statTotal: document.getElementById('statTotal'),
  statDone: document.getElementById('statDone'),
  statPending: document.getElementById('statPending'),
  statPercent: document.getElementById('statPercent'),
  progressFill: document.getElementById('progressFill'),

  activeSearchInput: document.getElementById('activeSearchInput'),
  statusFilterGroup: document.getElementById('statusFilterGroup'),
  activeCategoryChips: document.getElementById('activeCategoryChips'),
  activeTopicList: document.getElementById('activeTopicList'),

  historyView: document.getElementById('historyView'),
  historySearchInput: document.getElementById('historySearchInput'),
  historyCategoryChips: document.getElementById('historyCategoryChips'),
  historyList: document.getElementById('historyList'),

  // Konu Modalı
  topicModalBackdrop: document.getElementById('topicModalBackdrop'),
  topicModalTitle: document.getElementById('topicModalTitle'),
  closeTopicModalBtn: document.getElementById('closeTopicModalBtn'),
  cancelTopicModalBtn: document.getElementById('cancelTopicModalBtn'),
  topicForm: document.getElementById('topicForm'),
  topicIdInput: document.getElementById('topicIdInput'),
  topicTitleInput: document.getElementById('topicTitleInput'),
  topicDetailsInput: document.getElementById('topicDetailsInput'),
  topicCategoryInput: document.getElementById('topicCategoryInput'),
  topicPriorityInput: document.getElementById('topicPriorityInput'),
  topicAuthorInput: document.getElementById('topicAuthorInput'),
  topicDecisionFieldWrap: document.getElementById('topicDecisionFieldWrap'),
  topicDecisionInput: document.getElementById('topicDecisionInput'),
  saveTopicBtn: document.getElementById('saveTopicBtn'),

  // Rollover Modalı
  rolloverModalBackdrop: document.getElementById('rolloverModalBackdrop'),
  closeRolloverModalBtn: document.getElementById('closeRolloverModalBtn'),
  cancelRolloverModalBtn: document.getElementById('cancelRolloverModalBtn'),
  rolloverForm: document.getElementById('rolloverForm'),
  rolloverDoneCount: document.getElementById('rolloverDoneCount'),
  rolloverPendingCount: document.getElementById('rolloverPendingCount'),
  carryOverCheckbox: document.getElementById('carryOverCheckbox'),
  meetingSummaryInput: document.getElementById('meetingSummaryInput'),
  nextWeekendDateInput: document.getElementById('nextWeekendDateInput'),
  nextMeetingTitleInput: document.getElementById('nextMeetingTitleInput'),
  confirmRolloverBtn: document.getElementById('confirmRolloverBtn'),

  // Toplantı Düzenle Modalı
  editMeetingModalBackdrop: document.getElementById('editMeetingModalBackdrop'),
  closeEditMeetingModalBtn: document.getElementById('closeEditMeetingModalBtn'),
  cancelEditMeetingModalBtn: document.getElementById('cancelEditMeetingModalBtn'),
  editMeetingForm: document.getElementById('editMeetingForm'),
  editMeetingDateInput: document.getElementById('editMeetingDateInput'),
  editMeetingTitleInput: document.getElementById('editMeetingTitleInput'),

  toastContainer: document.getElementById('toastContainer'),
};

// ==================== YARDIMCI FONKSİYONLAR ====================

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function linkifyEscaped(text = '') {
  const escaped = escapeHtml(text);
  return escaped.replace(
    /(https?:\/\/[^\s<]+)/g,
    '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>'
  );
}

function formatDateTimeTr(isoStr) {
  if (!isoStr) return '';
  try {
    const d = new Date(isoStr);
    return new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return '';
  }
}

function getCategoryMeta(catId) {
  return (
    APP_CONFIG.categories.find((c) => c.id === catId) || {
      id: catId || 'Genel',
      label: catId || 'Genel',
      color: '#64748b',
    }
  );
}

function getPriorityMeta(priorityId) {
  return (
    APP_CONFIG.priorities.find((p) => p.id === priorityId) || {
      id: 'normal',
      label: 'Normal',
      order: 1,
    }
  );
}

function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  el.toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = '0.2s ease';
    setTimeout(() => toast.remove(), 220);
  }, 3200);
}

function showErrorBanner(message) {
  el.errorBanner.textContent = message;
  el.errorBanner.classList.remove('hidden');
}

function hideErrorBanner() {
  el.errorBanner.classList.add('hidden');
}

function getActiveMeeting() {
  const actives = state.meetings
    .filter((m) => m.status === 'active')
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  return actives[0] || null;
}

function getCompletedMeetings() {
  return state.meetings
    .filter((m) => m.status === 'completed')
    .sort((a, b) => {
      const dateCmp = (b.weekendDate || '').localeCompare(a.weekendDate || '');
      if (dateCmp !== 0) return dateCmp;
      return (b.completedAt || '').localeCompare(a.completedAt || '');
    });
}

function sortTopics(topics) {
  return [...topics].sort((a, b) => {
    // Önce konuşulmayanlar üstte
    if (Boolean(a.discussed) !== Boolean(b.discussed)) {
      return a.discussed ? 1 : -1;
    }
    // Öncelik sırası (Acil > Normal > Düşük)
    const pDiff = getPriorityMeta(a.priority).order - getPriorityMeta(b.priority).order;
    if (pDiff !== 0) return pDiff;
    // Önceki haftalardan aktarılanlar üstte
    const cDiff = (b.carriedOverCount || 0) - (a.carriedOverCount || 0);
    if (cDiff !== 0) return cDiff;
    // Yeni eklenenler üstte
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

function matchesQuery(topic, query) {
  if (!query) return true;
  const q = query.toLocaleLowerCase('tr-TR');
  const haystack = [
    topic.title,
    topic.details,
    topic.decision,
    topic.author,
    topic.category,
  ]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase('tr-TR');
  return haystack.includes(q);
}

// ==================== TEMA & PIN KİLİDİ ====================

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || 'dark';
  applyTheme(saved);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_KEY, theme);
  const isDark = theme === 'dark';
  el.themeIconSun.classList.toggle('hidden', !isDark);
  el.themeIconMoon.classList.toggle('hidden', isDark);
}

function pinSignature(pin) {
  // Basit imza: config.js'de PIN değişirse eski oturum otomatik geçersiz olur
  let h = 2166136261;
  const s = `uluterin::${pin}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return String(h >>> 0);
}

function isPinEnabled() {
  return Boolean(APP_CONFIG.accessPin && String(APP_CONFIG.accessPin).trim() !== '');
}

function isUnlocked() {
  if (!isPinEnabled()) return true;
  return localStorage.getItem(PIN_UNLOCK_KEY) === pinSignature(APP_CONFIG.accessPin);
}

function setupPinGate() {
  el.pinTeamName.textContent = APP_CONFIG.teamName;
  el.headerTeamName.textContent = APP_CONFIG.teamName;
  el.headerSubtitle.textContent = APP_CONFIG.teamSubtitle;
  document.title = `${APP_CONFIG.teamName} — Teknofest Toplantı Checklist`;

  const savedAuthor = localStorage.getItem(AUTHOR_KEY) || '';
  el.pinUserName.value = savedAuthor;

  if (isPinEnabled()) {
    el.lockBtn.classList.remove('hidden');
  }

  if (isUnlocked()) {
    el.pinScreen.classList.add('hidden');
    el.appShell.classList.remove('hidden');
    return true;
  }

  el.pinScreen.classList.remove('hidden');
  el.appShell.classList.add('hidden');
  return false;
}

// ==================== FORM SEÇENEKLERİ ====================

function populateSelectOptions() {
  el.topicCategoryInput.innerHTML = APP_CONFIG.categories
    .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.label)}</option>`)
    .join('');

  el.topicPriorityInput.innerHTML = APP_CONFIG.priorities
    .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.label)}</option>`)
    .join('');
}

// ==================== RENDER: KATEGORİ ÇİPLERİ ====================

function renderCategoryChips(container, topics, selectedCategory, onSelect) {
  const counts = new Map();
  topics.forEach((t) => {
    counts.set(t.category, (counts.get(t.category) || 0) + 1);
  });

  const allChip = `
    <button type="button" class="chip ${selectedCategory === 'ALL' ? 'active' : ''}" data-cat="ALL">
      Tümü (${topics.length})
    </button>
  `;

  const catChips = APP_CONFIG.categories
    .map((cat) => {
      const count = counts.get(cat.id) || 0;
      const active = selectedCategory === cat.id ? 'active' : '';
      return `
        <button type="button" class="chip ${active}" data-cat="${escapeHtml(cat.id)}">
          <span class="chip-dot" style="background: ${escapeHtml(cat.color)};"></span>
          ${escapeHtml(cat.label)} (${count})
        </button>
      `;
    })
    .join('');

  container.innerHTML = allChip + catChips;
  container.querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => onSelect(btn.dataset.cat));
  });
}

// ==================== RENDER: TEK KONU KARTI ====================

function buildTopicCardHtml(topic, { isHistory = false } = {}) {
  const cat = getCategoryMeta(topic.category);
  const prio = getPriorityMeta(topic.priority);
  const isExpanded = state.expandedTopics.has(topic.id);
  const decisionValue = state.decisionDrafts.has(topic.id)
    ? state.decisionDrafts.get(topic.id)
    : topic.decision || '';

  const carryBadge =
    topic.carriedOverCount > 0
      ? `<span class="badge badge-carry" title="Önceki haftadan aktarıldı${
          topic.originMeetingTitle ? ': ' + escapeHtml(topic.originMeetingTitle) : ''
        }">↻ ${topic.carriedOverCount}. Aktarım</span>`
      : '';

  const decisionBadge =
    topic.decision && topic.decision.trim()
      ? `<span class="badge badge-decision">✓ Karar Notlu</span>`
      : '';

  const priorityBadge =
    topic.priority !== 'normal'
      ? `<span class="badge badge-priority-${escapeHtml(prio.id)}">${
          topic.priority === 'high' ? '● ' : ''
        }${escapeHtml(prio.label)}</span>`
      : '';

  const checkHtml = isHistory
    ? `<span class="topic-checkbox ${topic.discussed ? 'checked' : ''}" style="cursor:default; pointer-events:none;" aria-hidden="true">
         ${
           topic.discussed
             ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>'
             : ''
         }
       </span>`
    : `<button
         type="button"
         class="topic-checkbox ${topic.discussed ? 'checked' : ''}"
         data-action="toggle-check"
         data-topic-id="${escapeHtml(topic.id)}"
         title="${topic.discussed ? 'Bekleyenlere geri al' : 'Konuşuldu olarak işaretle'}"
         aria-label="${topic.discussed ? 'Konuşuldu işaretini kaldır' : 'Konuşuldu olarak işaretle'}"
       >
         <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
           <polyline points="20 6 9 17 4 12" />
         </svg>
       </button>`;

  let detailPanelHtml = '';
  if (isExpanded) {
    const detailsContent = topic.details
      ? `<p class="detail-text">${linkifyEscaped(topic.details)}</p>`
      : `<p class="detail-empty">Bu konu için ek detay girilmemiş.</p>`;

    const decisionSection = isHistory
      ? topic.decision
        ? `<div class="detail-block">
             <div class="detail-label">Alınan Karar / Toplantı Notu</div>
             <div class="decision-readonly">${linkifyEscaped(topic.decision)}</div>
           </div>`
        : ''
      : `<div class="detail-block">
           <div class="detail-label">Toplantı Kararı / Özet Notu</div>
           <div class="decision-box">
             <textarea
               class="decision-textarea"
               data-role="decision-input"
               data-topic-id="${escapeHtml(topic.id)}"
               placeholder="Toplantıda bu konu hakkında alınan kararı veya sorumlu kişiyi not edin…"
             >${escapeHtml(decisionValue)}</textarea>
             <div style="display:flex; justify-content:flex-end;">
               <button
                 type="button"
                 class="btn btn-secondary btn-sm"
                 data-action="save-decision"
                 data-topic-id="${escapeHtml(topic.id)}"
               >
                 Kararı Kaydet
               </button>
             </div>
           </div>
         </div>`;

    const historyActionBtn =
      isHistory && !topic.discussed
        ? `<button type="button" class="btn btn-secondary btn-sm" data-action="move-to-active" data-topic-id="${escapeHtml(
            topic.id
          )}">↻ Aktif Haftaya Aktar</button>`
        : '';

    const activeActionsHtml = isHistory
      ? historyActionBtn
      : `
        <button type="button" class="btn btn-ghost btn-sm" data-action="edit-topic" data-topic-id="${escapeHtml(
          topic.id
        )}">Düzenle</button>
        <button type="button" class="btn btn-danger-ghost btn-sm" data-action="delete-topic" data-topic-id="${escapeHtml(
          topic.id
        )}">Sil</button>
      `;

    const timestamps = [
      topic.createdAt ? `Eklendi: ${formatDateTimeTr(topic.createdAt)}` : '',
      topic.discussedAt ? `Konuşuldu: ${formatDateTimeTr(topic.discussedAt)}` : '',
      topic.originMeetingTitle ? `İlk Gündem: ${escapeHtml(topic.originMeetingTitle)}` : '',
    ]
      .filter(Boolean)
      .map((s) => `<span>${s}</span>`)
      .join('');

    detailPanelHtml = `
      <div class="topic-detail-panel">
        <div class="detail-block">
          <div class="detail-label">Konu Detayları</div>
          ${detailsContent}
        </div>
        ${decisionSection}
        <div class="detail-footer">
          <div class="detail-timestamps">${timestamps}</div>
          <div class="detail-actions">${activeActionsHtml}</div>
        </div>
      </div>
    `;
  }

  return `
    <article class="topic-card ${topic.discussed ? 'discussed' : ''} ${isExpanded ? 'expanded' : ''}" data-topic-card="${escapeHtml(
    topic.id
  )}">
      <div class="topic-main" data-action="toggle-expand" data-topic-id="${escapeHtml(topic.id)}">
        <div class="check-wrap">${checkHtml}</div>
        <div class="topic-body">
          <div class="topic-header-line">
            <h3 class="topic-title">${escapeHtml(topic.title)}</h3>
            <svg class="topic-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>
          <div class="topic-meta">
            <span class="badge badge-cat">
              <span class="chip-dot" style="background:${escapeHtml(cat.color)};"></span>
              ${escapeHtml(cat.label)}
            </span>
            ${priorityBadge}
            ${carryBadge}
            ${decisionBadge}
            <span>• ${escapeHtml(topic.author || 'Ekip Üyesi')}</span>
          </div>
        </div>
      </div>
      ${detailPanelHtml}
    </article>
  `;
}

// ==================== RENDER: AKTİF TOPLANTI ====================

function renderActiveView() {
  const activeMeeting = getActiveMeeting();
  if (!activeMeeting) {
    el.activeTopicList.innerHTML = `
      <div class="empty-state">
        <h3>Aktif toplantı hazırlanıyor…</h3>
        <p>Birkaç saniye içinde otomatik oluşturulacaktır.</p>
      </div>
    `;
    return;
  }

  const allMeetingTopics = state.topics.filter((t) => t.meetingId === activeMeeting.id);
  const doneCount = allMeetingTopics.filter((t) => t.discussed).length;
  const totalCount = allMeetingTopics.length;
  const pendingCount = totalCount - doneCount;
  const percent = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  el.activeMeetingTitle.textContent = activeMeeting.title;
  el.statTotal.textContent = String(totalCount);
  el.statDone.textContent = String(doneCount);
  el.statPending.textContent = String(pendingCount);
  el.statPercent.textContent = `%${percent}`;
  el.progressFill.style.width = `${percent}%`;
  el.activeTabCount.textContent = String(pendingCount);

  // Kategori çipleri
  renderCategoryChips(el.activeCategoryChips, allMeetingTopics, state.activeCategory, (cat) => {
    state.activeCategory = cat;
    renderActiveView();
  });

  // Filtreleme
  let filtered = allMeetingTopics.filter((t) => {
    if (state.activeCategory !== 'ALL' && t.category !== state.activeCategory) return false;
    if (state.activeStatusFilter === 'pending' && t.discussed) return false;
    if (state.activeStatusFilter === 'discussed' && !t.discussed) return false;
    if (!matchesQuery(t, state.activeSearch)) return false;
    return true;
  });

  filtered = sortTopics(filtered);

  if (filtered.length === 0) {
    const hasFilter =
      state.activeSearch || state.activeCategory !== 'ALL' || state.activeStatusFilter !== 'all';
    el.activeTopicList.innerHTML = hasFilter
      ? `
        <div class="empty-state">
          <h3>Filtreye uyan konu bulunamadı</h3>
          <p>Arama kelimesini veya alt ekip / durum filtrelerini temizleyerek tekrar deneyin.</p>
          <button type="button" class="btn btn-secondary btn-sm" id="clearFiltersBtn">Filtreleri Temizle</button>
        </div>
      `
      : `
        <div class="empty-state">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 11l3 3L22 4" />
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
          </svg>
          <h3>Bu hafta sonu için henüz konu eklenmemiş</h3>
          <p>Ekipçe konuşmak istediğiniz ilk gündem maddesini ekleyerek başlayın.</p>
          <button type="button" class="btn btn-primary btn-sm" id="emptyAddTopicBtn">+ İlk Konuyu Ekle</button>
        </div>
      `;

    const clearBtn = document.getElementById('clearFiltersBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        state.activeSearch = '';
        state.activeCategory = 'ALL';
        state.activeStatusFilter = 'all';
        el.activeSearchInput.value = '';
        updateStatusFilterButtons();
        renderActiveView();
      });
    }
    const emptyAddBtn = document.getElementById('emptyAddTopicBtn');
    if (emptyAddBtn) {
      emptyAddBtn.addEventListener('click', () => openTopicModal());
    }
    return;
  }

  el.activeTopicList.innerHTML = filtered.map((t) => buildTopicCardHtml(t)).join('');
}

// ==================== RENDER: GEÇMİŞ TOPLANTILAR ====================

function renderHistoryView() {
  const completedMeetings = getCompletedMeetings();
  el.historyTabCount.textContent = String(completedMeetings.length);

  const completedMeetingIds = new Set(completedMeetings.map((m) => m.id));
  const allPastTopics = state.topics.filter((t) => completedMeetingIds.has(t.meetingId));

  renderCategoryChips(el.historyCategoryChips, allPastTopics, state.historyCategory, (cat) => {
    state.historyCategory = cat;
    renderHistoryView();
  });

  if (completedMeetings.length === 0) {
    el.historyList.innerHTML = `
      <div class="empty-state">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
        <h3>Henüz arşivlenmiş toplantı yok</h3>
        <p>Aktif hafta sonu toplantısını bitirdiğinizde konuşulan konular ve kararlar burada arşivlenir.</p>
      </div>
    `;
    return;
  }

  const isFiltering = Boolean(state.historySearch) || state.historyCategory !== 'ALL';

  const meetingCardsHtml = completedMeetings
    .map((meeting, idx) => {
      const mTopics = state.topics.filter((t) => t.meetingId === meeting.id);
      const filteredTopics = sortTopics(
        mTopics.filter((t) => {
          if (state.historyCategory !== 'ALL' && t.category !== state.historyCategory) return false;
          if (!matchesQuery(t, state.historySearch)) return false;
          return true;
        })
      );

      // Filtre aktifken eşleşen konusu olmayan toplantıları gizle
      if (isFiltering && filteredTopics.length === 0) return '';

      const doneCount = mTopics.filter((t) => t.discussed).length;
      const isExpanded =
        isFiltering ||
        state.expandedHistoryMeetings.has(meeting.id) ||
        (state.expandedHistoryMeetings.size === 0 && idx === 0);

      const summaryHtml =
        isExpanded && meeting.summary
          ? `<div class="history-summary-box"><strong>Toplantı Özeti:</strong> ${linkifyEscaped(
              meeting.summary
            )}</div>`
          : '';

      const topicsHtml = isExpanded
        ? `<div class="history-topics-wrap">
             ${
               filteredTopics.length > 0
                 ? filteredTopics.map((t) => buildTopicCardHtml(t, { isHistory: true })).join('')
                 : `<p class="detail-empty" style="padding: 4px 6px;">Bu toplantıda kayıtlı konu bulunmuyor.</p>`
             }
           </div>`
        : '';

      return `
        <div class="history-meeting-card">
          <div class="history-meeting-header" data-action="toggle-history-meeting" data-meeting-id="${escapeHtml(
            meeting.id
          )}">
            <div class="history-meeting-info">
              <h3>${escapeHtml(meeting.title)}</h3>
              <div class="history-meeting-sub">
                <span>✅ ${doneCount} / ${mTopics.length} konuşuldu</span>
                ${
                  meeting.completedAt
                    ? `<span>• Kapanış: ${formatDateTimeTr(meeting.completedAt)}</span>`
                    : ''
                }
              </div>
            </div>
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              style="transition: transform 0.18s; transform: rotate(${isExpanded ? 180 : 0}deg); color: var(--text-muted);"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>
          ${summaryHtml}
          ${topicsHtml}
        </div>
      `;
    })
    .filter(Boolean)
    .join('');

  if (!meetingCardsHtml) {
    el.historyList.innerHTML = `
      <div class="empty-state">
        <h3>Geçmişte eşleşen konu bulunamadı</h3>
        <p>Farklı bir anahtar kelime veya kategori seçerek tekrar deneyin.</p>
      </div>
    `;
    return;
  }

  el.historyList.innerHTML = meetingCardsHtml;
}

// ==================== GENEL RENDER ====================

function renderAll() {
  if (!state.loaded) return;

  el.loadingBox.classList.add('hidden');
  el.activeView.classList.toggle('hidden', state.activeTab !== 'active');
  el.historyView.classList.toggle('hidden', state.activeTab !== 'history');

  el.tabActiveBtn.classList.toggle('active', state.activeTab === 'active');
  el.tabActiveBtn.setAttribute('aria-selected', String(state.activeTab === 'active'));
  el.tabHistoryBtn.classList.toggle('active', state.activeTab === 'history');
  el.tabHistoryBtn.setAttribute('aria-selected', String(state.activeTab === 'history'));

  renderActiveView();
  renderHistoryView();
}

function updateStatusFilterButtons() {
  el.statusFilterGroup.querySelectorAll('button').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.status === state.activeStatusFilter);
  });
}

// ==================== MODALLAR ====================

function openTopicModal(topicToEdit = null) {
  el.topicForm.reset();
  if (topicToEdit) {
    el.topicModalTitle.textContent = 'Konuyu Düzenle';
    el.topicIdInput.value = topicToEdit.id;
    el.topicTitleInput.value = topicToEdit.title || '';
    el.topicDetailsInput.value = topicToEdit.details || '';
    el.topicCategoryInput.value = topicToEdit.category || APP_CONFIG.categories[0].id;
    el.topicPriorityInput.value = topicToEdit.priority || 'normal';
    el.topicAuthorInput.value = topicToEdit.author || '';
    el.topicDecisionInput.value = topicToEdit.decision || '';
    el.topicDecisionFieldWrap.classList.remove('hidden');
    el.saveTopicBtn.textContent = 'Değişiklikleri Kaydet';
  } else {
    el.topicModalTitle.textContent = 'Yeni Gündem Konusu Ekle';
    el.topicIdInput.value = '';
    el.topicCategoryInput.value =
      state.activeCategory !== 'ALL' ? state.activeCategory : APP_CONFIG.categories[0].id;
    el.topicPriorityInput.value = 'normal';
    el.topicAuthorInput.value = localStorage.getItem(AUTHOR_KEY) || '';
    el.topicDecisionInput.value = '';
    el.topicDecisionFieldWrap.classList.add('hidden');
    el.saveTopicBtn.textContent = 'Gündeme Ekle';
  }

  el.topicModalBackdrop.classList.remove('hidden');
  setTimeout(() => el.topicTitleInput.focus(), 40);
}

function closeTopicModal() {
  el.topicModalBackdrop.classList.add('hidden');
}

function openRolloverModal() {
  const active = getActiveMeeting();
  if (!active) return;

  const topics = state.topics.filter((t) => t.meetingId === active.id);
  const doneCount = topics.filter((t) => t.discussed).length;
  const pendingCount = topics.length - doneCount;

  el.rolloverDoneCount.textContent = String(doneCount);
  el.rolloverPendingCount.textContent = String(pendingCount);
  el.carryOverCheckbox.checked = true;
  el.meetingSummaryInput.value = '';

  const baseSat = active.weekendDate || getUpcomingWeekendDate();
  const nextSat = addDaysToDateStr(baseSat, 7);
  el.nextWeekendDateInput.value = nextSat;
  el.nextMeetingTitleInput.value = buildMeetingTitle(nextSat);

  el.rolloverModalBackdrop.classList.remove('hidden');
}

function closeRolloverModal() {
  el.rolloverModalBackdrop.classList.add('hidden');
}

function openEditMeetingModal() {
  const active = getActiveMeeting();
  if (!active) return;
  el.editMeetingDateInput.value = active.weekendDate || getUpcomingWeekendDate();
  el.editMeetingTitleInput.value = active.title || '';
  el.editMeetingModalBackdrop.classList.remove('hidden');
  setTimeout(() => el.editMeetingTitleInput.focus(), 40);
}

function closeEditMeetingModal() {
  el.editMeetingModalBackdrop.classList.add('hidden');
}

// ==================== ÖZET KOPYALAMA (WHATSAPP / DISCORD) ====================

async function copyActiveSummary() {
  const active = getActiveMeeting();
  if (!active) return;

  const topics = sortTopics(state.topics.filter((t) => t.meetingId === active.id));
  const discussed = topics.filter((t) => t.discussed);
  const pending = topics.filter((t) => !t.discussed);

  const lines = [
    `📋 *${APP_CONFIG.teamName} — ${active.title}*`,
    `Durum: ${discussed.length}/${topics.length} konu konuşuldu`,
    '',
  ];

  if (discussed.length > 0) {
    lines.push('✅ *Konuşulan Konular:*');
    discussed.forEach((t, i) => {
      lines.push(`${i + 1}. [${t.category}] ${t.title}`);
      if (t.decision && t.decision.trim()) {
        lines.push(`   ↳ Karar: ${t.decision.trim()}`);
      }
    });
    lines.push('');
  }

  if (pending.length > 0) {
    lines.push('⏳ *Haftaya Kalan / Bekleyen Konular:*');
    pending.forEach((t, i) => {
      const carry = t.carriedOverCount > 0 ? ` (↻ ${t.carriedOverCount}. aktarım)` : '';
      lines.push(`${i + 1}. [${t.category}] ${t.title}${carry}`);
    });
  }

  const text = lines.join('\n').trim();
  try {
    await navigator.clipboard.writeText(text);
    showToast('Toplantı özeti panoya kopyalandı! (WhatsApp/Discord uyumlu)', 'success');
  } catch {
    showToast('Panoya kopyalanamadı. Tarayıcı iznini kontrol edin.', 'warning');
  }
}

// ==================== OLAY DİNLEYİCİLERİ (EVENT DELEGATION) ====================

function handleListClick(e) {
  // Linke tıklandıysa kartı açıp kapama
  if (e.target.closest('a')) return;

  const actionEl = e.target.closest('[data-action]');
  if (!actionEl) return;

  const action = actionEl.dataset.action;
  const topicId = actionEl.dataset.topicId;
  const meetingId = actionEl.dataset.meetingId;

  if (action === 'toggle-check' && topicId) {
    e.stopPropagation();
    const topic = state.topics.find((t) => t.id === topicId);
    if (!topic) return;
    const nextVal = !topic.discussed;
    state.store.toggleDiscussed(topicId, nextVal).catch((err) => {
      console.error(err);
      showToast('İşaretleme kaydedilemedi.', 'error');
    });
    return;
  }

  if (action === 'toggle-expand' && topicId) {
    if (state.expandedTopics.has(topicId)) {
      state.expandedTopics.delete(topicId);
    } else {
      state.expandedTopics.add(topicId);
    }
    renderAll();
    return;
  }

  if (action === 'save-decision' && topicId) {
    e.stopPropagation();
    const card = actionEl.closest('[data-topic-card]');
    const textarea = card?.querySelector('[data-role="decision-input"]');
    const val = textarea ? textarea.value.trim() : '';
    state.store
      .updateTopic(topicId, { decision: val })
      .then(() => {
        state.decisionDrafts.delete(topicId);
        showToast('Toplantı kararı kaydedildi.', 'success');
      })
      .catch((err) => {
        console.error(err);
        showToast('Karar kaydedilemedi.', 'error');
      });
    return;
  }

  if (action === 'edit-topic' && topicId) {
    e.stopPropagation();
    const topic = state.topics.find((t) => t.id === topicId);
    if (topic) openTopicModal(topic);
    return;
  }

  if (action === 'delete-topic' && topicId) {
    e.stopPropagation();
    const topic = state.topics.find((t) => t.id === topicId);
    if (!topic) return;
    if (!confirm(`"${topic.title}" konusunu silmek istediğinize emin misiniz?`)) return;
    state.store
      .deleteTopic(topicId)
      .then(() => {
        state.expandedTopics.delete(topicId);
        state.decisionDrafts.delete(topicId);
        showToast('Konu silindi.', 'info');
      })
      .catch((err) => {
        console.error(err);
        showToast('Konu silinemedi.', 'error');
      });
    return;
  }

  if (action === 'move-to-active' && topicId) {
    e.stopPropagation();
    const active = getActiveMeeting();
    const topic = state.topics.find((t) => t.id === topicId);
    if (!active || !topic) return;
    const fromMeeting = state.meetings.find((m) => m.id === topic.meetingId);
    state.store
      .moveTopicToActive(topicId, active.id, fromMeeting?.title || '')
      .then(() => {
        showToast('Konu aktif haftanın gündemine aktarıldı.', 'success');
      })
      .catch((err) => {
        console.error(err);
        showToast('Aktarım sırasında hata oluştu.', 'error');
      });
    return;
  }

  if (action === 'toggle-history-meeting' && meetingId) {
    if (state.expandedHistoryMeetings.size === 0) {
      // İlk açılışta 0. kart varsayılan açık geldiği için onu kaydet
      const completed = getCompletedMeetings();
      if (completed[0]) state.expandedHistoryMeetings.add(completed[0].id);
    }
    if (state.expandedHistoryMeetings.has(meetingId)) {
      state.expandedHistoryMeetings.delete(meetingId);
    } else {
      state.expandedHistoryMeetings.add(meetingId);
    }
    renderHistoryView();
  }
}

function handleListInput(e) {
  if (e.target.matches('[data-role="decision-input"]')) {
    const topicId = e.target.dataset.topicId;
    if (topicId) {
      state.decisionDrafts.set(topicId, e.target.value);
    }
  }
}

function bindEvents() {
  // PIN Formu
  el.pinForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const entered = el.pinInput.value.trim();
    if (entered === String(APP_CONFIG.accessPin).trim()) {
      const name = el.pinUserName.value.trim();
      if (name) localStorage.setItem(AUTHOR_KEY, name);
      localStorage.setItem(PIN_UNLOCK_KEY, pinSignature(APP_CONFIG.accessPin));
      el.pinError.classList.add('hidden');
      el.pinScreen.classList.add('hidden');
      el.appShell.classList.remove('hidden');
      if (!state.store) startStore();
    } else {
      el.pinError.classList.remove('hidden');
      el.pinInput.select();
    }
  });

  // Kilitle
  el.lockBtn.addEventListener('click', () => {
    localStorage.removeItem(PIN_UNLOCK_KEY);
    el.pinInput.value = '';
    el.pinError.classList.add('hidden');
    el.appShell.classList.add('hidden');
    el.pinScreen.classList.remove('hidden');
    el.pinInput.focus();
  });

  // Tema
  el.themeToggleBtn.addEventListener('click', () => {
    const curr = document.documentElement.getAttribute('data-theme');
    applyTheme(curr === 'dark' ? 'light' : 'dark');
  });

  // Sekmeler
  el.tabActiveBtn.addEventListener('click', () => {
    state.activeTab = 'active';
    renderAll();
  });

  el.tabHistoryBtn.addEventListener('click', () => {
    state.activeTab = 'history';
    renderAll();
  });

  // Yeni Konu
  el.newTopicBtn.addEventListener('click', () => openTopicModal());

  // Arama & Filtreler (Aktif)
  el.activeSearchInput.addEventListener('input', (e) => {
    state.activeSearch = e.target.value.trim();
    renderActiveView();
  });

  el.statusFilterGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-status]');
    if (!btn) return;
    state.activeStatusFilter = btn.dataset.status;
    updateStatusFilterButtons();
    renderActiveView();
  });

  // Arama (Geçmiş)
  el.historySearchInput.addEventListener('input', (e) => {
    state.historySearch = e.target.value.trim();
    renderHistoryView();
  });

  // Liste Delegasyonları
  el.activeTopicList.addEventListener('click', handleListClick);
  el.activeTopicList.addEventListener('input', handleListInput);
  el.historyList.addEventListener('click', handleListClick);

  // Toplantı Aksiyonları
  el.copySummaryBtn.addEventListener('click', copyActiveSummary);
  el.completeMeetingBtn.addEventListener('click', openRolloverModal);
  el.editMeetingBtn.addEventListener('click', openEditMeetingModal);

  // Demo Sıfırlama
  el.resetDemoBtn.addEventListener('click', async () => {
    if (!confirm('Demo verileri başlangıç haline sıfırlansın mı?')) return;
    if (state.store?.resetDemoData) {
      await state.store.resetDemoData();
      state.expandedTopics.clear();
      state.decisionDrafts.clear();
      showToast('Demo verileri sıfırlandı.', 'info');
    }
  });

  // Konu Modalı
  el.closeTopicModalBtn.addEventListener('click', closeTopicModal);
  el.cancelTopicModalBtn.addEventListener('click', closeTopicModal);
  el.topicModalBackdrop.addEventListener('click', (e) => {
    if (e.target === el.topicModalBackdrop) closeTopicModal();
  });

  el.topicForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const active = getActiveMeeting();
    if (!active) return;

    const title = el.topicTitleInput.value.trim();
    if (!title) return;

    const author = el.topicAuthorInput.value.trim() || 'Ekip Üyesi';
    if (el.topicAuthorInput.value.trim()) {
      localStorage.setItem(AUTHOR_KEY, el.topicAuthorInput.value.trim());
    }

    const editId = el.topicIdInput.value;
    el.saveTopicBtn.disabled = true;

    try {
      if (editId) {
        await state.store.updateTopic(editId, {
          title,
          details: el.topicDetailsInput.value.trim(),
          category: el.topicCategoryInput.value,
          priority: el.topicPriorityInput.value,
          author,
          decision: el.topicDecisionInput.value.trim(),
        });
        state.decisionDrafts.delete(editId);
        showToast('Konu güncellendi.', 'success');
      } else {
        const created = await state.store.addTopic({
          meetingId: active.id,
          title,
          details: el.topicDetailsInput.value.trim(),
          category: el.topicCategoryInput.value,
          priority: el.topicPriorityInput.value,
          author,
        });
        state.activeTab = 'active';
        if (created?.id) state.expandedTopics.add(created.id);
        showToast('Yeni konu gündeme eklendi.', 'success');
      }
      closeTopicModal();
    } catch (err) {
      console.error(err);
      showToast('Kayıt sırasında hata oluştu.', 'error');
    } finally {
      el.saveTopicBtn.disabled = false;
    }
  });

  // Rollover Modalı
  el.closeRolloverModalBtn.addEventListener('click', closeRolloverModal);
  el.cancelRolloverModalBtn.addEventListener('click', closeRolloverModal);
  el.rolloverModalBackdrop.addEventListener('click', (e) => {
    if (e.target === el.rolloverModalBackdrop) closeRolloverModal();
  });

  el.nextWeekendDateInput.addEventListener('change', (e) => {
    if (e.target.value) {
      el.nextMeetingTitleInput.value = buildMeetingTitle(e.target.value);
    }
  });

  el.rolloverForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const active = getActiveMeeting();
    if (!active) return;

    el.confirmRolloverBtn.disabled = true;
    try {
      const { movedCount } = await state.store.completeAndRollover({
        currentMeetingId: active.id,
        meetingSummary: el.meetingSummaryInput.value.trim(),
        nextWeekendDate: el.nextWeekendDateInput.value,
        nextTitle: el.nextMeetingTitleInput.value.trim(),
        carryOverUnchecked: el.carryOverCheckbox.checked,
      });
      state.expandedTopics.clear();
      state.decisionDrafts.clear();
      closeRolloverModal();

      const msg =
        movedCount > 0
          ? `Toplantı arşivlendi! ${movedCount} konu yeni haftaya aktarıldı.`
          : 'Toplantı arşivlendi ve yeni hafta gündemi açıldı!';
      showToast(msg, 'success');
    } catch (err) {
      console.error(err);
      showToast('Toplantı kapatılırken hata oluştu.', 'error');
    } finally {
      el.confirmRolloverBtn.disabled = false;
    }
  });

  // Toplantı Düzenle Modalı
  el.closeEditMeetingModalBtn.addEventListener('click', closeEditMeetingModal);
  el.cancelEditMeetingModalBtn.addEventListener('click', closeEditMeetingModal);
  el.editMeetingModalBackdrop.addEventListener('click', (e) => {
    if (e.target === el.editMeetingModalBackdrop) closeEditMeetingModal();
  });

  el.editMeetingDateInput.addEventListener('change', (e) => {
    if (e.target.value) {
      el.editMeetingTitleInput.value = buildMeetingTitle(e.target.value);
    }
  });

  el.editMeetingForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const active = getActiveMeeting();
    if (!active) return;
    try {
      await state.store.updateMeeting(active.id, {
        weekendDate: el.editMeetingDateInput.value,
        title: el.editMeetingTitleInput.value.trim(),
      });
      closeEditMeetingModal();
      showToast('Toplantı bilgileri güncellendi.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Toplantı güncellenemedi.', 'error');
    }
  });

  // Klavye Kısayolları
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeTopicModal();
      closeRolloverModal();
      closeEditMeetingModal();
      return;
    }
    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    const anyModalOpen =
      !el.topicModalBackdrop.classList.contains('hidden') ||
      !el.rolloverModalBackdrop.classList.contains('hidden') ||
      !el.editMeetingModalBackdrop.classList.contains('hidden') ||
      !el.pinScreen.classList.contains('hidden');

    if (!isTyping && !anyModalOpen && (e.key === 'n' || e.key === 'N')) {
      e.preventDefault();
      openTopicModal();
    }
  });
}

// ==================== BAŞLATMA ====================

async function startStore() {
  try {
    state.store = await createStore();

    if (state.store.mode === 'firebase') {
      el.syncBadge.classList.add('live');
      el.syncLabel.textContent = 'Canlı • Firebase';
      el.demoBanner.classList.add('hidden');
    } else {
      el.syncBadge.classList.add('demo');
      el.syncLabel.textContent = 'Demo Modu • Yerel';
      el.demoBanner.classList.remove('hidden');
    }

    state.store.subscribe(
      ({ meetings, topics }) => {
        hideErrorBanner();
        state.meetings = meetings;
        state.topics = topics;
        state.loaded = true;
        renderAll();
      },
      (err) => {
        showErrorBanner(
          `Firebase bağlantı hatası: ${err.message || 'Firestore izinlerini veya config.js ayarlarını kontrol edin.'}`
        );
      }
    );
  } catch (err) {
    console.error('Store başlatma hatası:', err);
    el.loadingBox.classList.add('hidden');
    showErrorBanner(
      `Veritabanı başlatılamadı: ${err.message}. config.js ayarlarınızı kontrol edin.`
    );
  }
}

function init() {
  initTheme();
  populateSelectOptions();
  bindEvents();
  const unlocked = setupPinGate();
  if (unlocked) {
    startStore();
  }
}

init();
