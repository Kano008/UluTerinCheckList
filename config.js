/**
 * ULUTERİN Teknofest Toplantı Checklist — Yapılandırma Dosyası
 *
 * Firebase kurulumu için README.md dosyasındaki adımları takip edip
 * aşağıdaki firebase alanlarını doldurmanız yeterlidir.
 *
 * firebase alanları boş bırakılırsa uygulama otomatik olarak
 * "Demo Modu"nda (tarayıcı yerel hafızası / localStorage) çalışır.
 */

export const APP_CONFIG = {
  // Takım başlık bilgileri
  teamName: 'ULUTERİN',
  teamSubtitle: 'Teknofest Cuma Toplantı Takibi',

  // İlk kurulumda oluşturulacak varsayılan Root (Yönetici) hesabı.
  // Giriş yaptıktan sonra "Ekip Yönetimi" sekmesinden root şifresini değiştirebilirsiniz.
  // ÖNEMLİ: Canlıya almadan önce şifreyi değiştirmeniz önerilir.
  defaultRoot: {
    username: 'root',
    fullName: 'Takım Kaptanı (Root)',
    password: 'uluterin2026',
    department: 'Genel',
  },

  // Alt ekip / kategori listesi (Marka kiti uyumlu renkler)
  categories: [
    { id: 'Genel', label: 'Genel', color: '#0E7C9B' },
    { id: 'Yazılım', label: 'Yazılım', color: '#38BDF8' },
    { id: 'Elektronik', label: 'Elektronik', color: '#FF8A1F' },
    { id: 'Mekanik', label: 'Mekanik', color: '#94A3B8' },
    { id: 'Raporlama', label: 'Raporlama', color: '#A78BFA' },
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
