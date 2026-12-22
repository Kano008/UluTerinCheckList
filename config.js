/**
 * UluTerin Teknofest Toplantı Checklist - Yapılandırma Dosyası
 *
 * Firebase kurulumu için README.md dosyasındaki adımları takip edip
 * aşağıdaki FIREBASE_CONFIG alanlarını doldurmanız yeterlidir.
 *
 * FIREBASE_CONFIG boş bırakılırsa uygulama otomatik olarak
 * "Demo Modu"nda (tarayıcı yerel hafızası / localStorage) çalışır.
 */

export const APP_CONFIG = {
  // Takım başlık bilgileri
  teamName: 'UluTerin',
  teamSubtitle: 'Teknofest Hafta Sonu Toplantı Takibi',

  // Takım erişim PIN kodu.
  // PIN korumasını kapatmak için boş string ('') bırakabilirsiniz.
  // ÖNEMLİ: GitHub Pages'te yayınlamadan önce kendi takım PIN'inizi belirleyin.
  accessPin: '2026',

  // Alt ekip / kategori listesi (renk kodlarıyla)
  categories: [
    { id: 'Genel', label: 'Genel', color: '#14b8a6' },
    { id: 'Yazılım', label: 'Yazılım', color: '#3b82f6' },
    { id: 'Elektronik', label: 'Elektronik', color: '#eab308' },
    { id: 'Mekanik', label: 'Mekanik', color: '#f97316' },
    { id: 'Raporlama', label: 'Raporlama', color: '#a855f7' },
  ],

  // Öncelik seviyeleri
  priorities: [
    { id: 'high', label: 'Acil', order: 0 },
    { id: 'normal', label: 'Normal', order: 1 },
    { id: 'low', label: 'Düşük', order: 2 },
  ],

  // Firebase Firestore Yapılandırması
  // Firebase Console -> Proje Ayarları -> Uygulamalarınız -> Web Uygulaması kısmından kopyalayın.
  firebase: {
    apiKey: 'AIzaSyASqU47B_cj-5nUeWrxW4wTEf3JN4tiG5Q',
    authDomain: 'uluterinmeetdb.firebaseapp.com',
    projectId: 'uluterinmeetdb',
    storageBucket: 'uluterinmeetdb.firebasestorage.app',
    messagingSenderId: '244060698940',
    appId: '1:244060698940:web:5a0b776ed213a7681f0639',
  },
};
