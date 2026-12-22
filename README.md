# UluTerin — Teknofest Hafta Sonu Toplantı Checklist

Teknofest takım toplantılarınız için geliştirilmiş, **GitHub Pages** üzerinde build gerektirmeden çalışan ve **Firebase Firestore** ile gerçek zamanlı (anlık) senkronize olan toplantı gündemi, checklist ve karar arşivi uygulaması.

## Özellikler

- **Gerçek Zamanlı Senkronizasyon (Firebase Firestore):** Toplantı sırasında bir üye bir konuyu işaretlediğinde veya karar notu eklediğinde tüm ekibin ekranında anında güncellenir.
- **Konu Başlığı & Tıklanabilir Detaylar:** Her konu kartına tıklandığında detaylı açıklama (linkler otomatik tıklanabilir olur), eklenme/konuşulma zamanları ve toplantı kararı alanı açılır.
- **Tek Tıkla Haftaya Aktarım:** Toplantı sonunda **"Toplantıyı Bitir & Haftaya Aktar"** butonu ile konuşulan konular arşive kaydedilir; işaretlenmeyen konular otomatik olarak yeni haftanın gündemine aktarılır (kaç kez aktarıldığı rozet olarak görünür).
- **Geçmiş Toplantılar Arşivi & Arama:** Önceki tüm haftaların toplantı özetleri, konuşulan maddeler ve alınan kararlar arasında anahtar kelime veya alt ekibe göre arama yapabilirsiniz.
- **Alt Ekip Etiketleri & Öncelikler:** Genel, Yazılım, Elektronik, Mekanik, Raporlama kategorileri; Acil / Normal / Düşük öncelik seviyeleri ve ekleyen kişi bilgisi.
- **WhatsApp / Discord Özet Kopyalama:** Tek tıkla toplantı özetini ve kararları mesajlaşma gruplarına yapıştırmaya hazır formatta kopyalar.
- **Takım PIN Koruması & Koyu/Açık Tema:** `config.js` üzerinden ayarlanabilen takım giriş PIN'i (varsayılan: `2026`) ve projektör/ekran uyumlu açık/koyu tema geçişi.
- **Yerel Demo Modu:** Firebase bilgileri girilmeden önce uygulamayı anında test edebilmeniz için tarayıcı hafızasında (`localStorage`) örnek verilerle çalışır.

---

## 1. Hemen Yerelde Test Etme (Demo Modu)

Uygulama ES Modules kullandığı için dosyayı doğrudan `file://` ile açmak yerine küçük bir yerel sunucu ile açmanız gerekir:

```bash
# Python 3 ile (macOS / Linux)
python3 -m http.server 8000
```

Ardından tarayıcıdan `http://localhost:8000` adresine gidin.
- Varsayılan giriş PIN'i: **`2026`** (`config.js` içinden değiştirebilirsiniz).

---

## 2. Firebase Firestore Kurulumu (Ekiple Canlı Kullanım)

1. [Firebase Console](https://console.firebase.google.com/) adresine gidin ve **"Add project" (Proje ekle)** ile yeni bir proje oluşturun (ör. `uluterin-checklist`).
2. Sol menüden **Build → Firestore Database** bölümüne girip **"Create database"** butonuna tıklayın:
   - Konum olarak `eur3 (europe-west)` seçebilirsiniz.
   - İlk aşamada **"Start in test mode"** seçip oluşturun.
3. Sol menüdeki **Project Overview** yanındaki dişli ikona → **Project settings (Proje ayarları)** → **Your apps** bölümünden **`</>` (Web)** ikonuna tıklayıp bir web uygulaması ekleyin.
4. Ekranda çıkan `firebaseConfig` bilgilerini projenizdeki [`config.js`](./config.js) dosyasındaki `firebase` alanına yapıştırın:

```js
firebase: {
  apiKey: 'AIzaSy...',
  authDomain: 'uluterin-checklist.firebaseapp.com',
  projectId: 'uluterin-checklist',
  storageBucket: 'uluterin-checklist.firebasestorage.app',
  messagingSenderId: '123456789',
  appId: '1:123456789:web:abcdef',
},
```

5. **Firestore Kurallarını Güncelleme (Önemli):**
   Test modu kuralları 30 gün sonra otomatik kapanır. Süresiz kullanabilmek için **Firestore Database → Rules** sekmesine geçip kuralları şu şekilde güncelleyin ve **Publish** deyin:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /meetings/{meetingId} {
      allow read, write: if true;
    }
    match /topics/{topicId} {
      allow read, write: if true;
    }
  }
}
```

> **Not:** `config.js` içindeki `accessPin` alanı arayüz seviyesinde yetkisiz/yanlışlıkla düzenlemeleri engeller. Repo herkese açık (public) olacaksa ve veritabanı düzeyinde de sıkı güvenlik isterseniz ileride Firebase Authentication (Anonim/Email girişi) eklenebilir.

---

## 3. GitHub Pages ile Yayınlama

Proje saf HTML / CSS / JS olduğu için derleme (build) gerektirmez:

1. Bu klasörü bir GitHub deposuna (repository) yükleyin (`git init`, `git add .`, `git commit`, `git push`).
2. GitHub deposunda **Settings → Pages** sekmesine gidin.
3. **Source** kısmından **Deploy from a branch** seçin, dal olarak **`main`** ve klasör olarak **`/ (root)`** seçip **Save** deyin.
4. 1–2 dakika içinde siteniz `https://<kullanici-adin>.github.io/<repo-adin>/` adresinde canlı olarak yayında olacaktır!

---

## 4. Özelleştirme (`config.js`)

[`config.js`](./config.js) dosyasından şu ayarları kolayca değiştirebilirsiniz:

- `teamName` & `teamSubtitle`: Takım adı ve alt başlığı
- `accessPin`: Takım giriş PIN'i (kapatmak için `''` bırakın)
- `categories`: Alt ekip isimleri ve renkleri
- `priorities`: Öncelik seviyeleri
