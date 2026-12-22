# ULUTERİN — Teknofest Cuma Toplantı Checklist

ULUTERİN Teknofest takımı için geliştirilmiş, **ULUTERİN Marka Kiti v2** görsel kimliğine uygun, **GitHub Pages** üzerinde build gerektirmeden çalışan ve **Firebase Firestore** ile gerçek zamanlı senkronize olan Cuma toplantısı gündemi, checklist, karar arşivi ve üye yönetim uygulaması.

## Özellikler

- **ULUTERİN Marka Kimliği:** Derin Lacivert (`#0B1F3A`), Okyanus Mavisi (`#0E7C9B`), Buz Beyazı (`#F2F7FA`), Koyu Gri (`#272727`) ve Sinyal Turuncusu (`#FF8A1F`) renk paleti ile tema uyumlu şeffaf ULUTERİN logoları (`assets/`).
- **Her Cuma Otomatik Gündem & Aktarım:** Aktif toplantı otomatik olarak yaklaşan **Cuma** gününe planlanır. Toplantı sonunda **"Toplantıyı Bitir & Haftaya Aktar"** ile konuşulanlar arşive alınır, işaretlenmeyen maddeler `↻` aktarım sayacıyla bir sonraki Cumaya taşınır.
- **Kullanıcı Girişi & Root Ekip Yönetimi:**
  - Her ekip üyesi kendi kullanıcı adı ve şifresiyle giriş yapar (konu eklerken isim ve alt ekip otomatik dolar).
  - **Ekip Yönetimi** sekmesi **yalnızca `root` rolündeki kullanıcılar** giriş yaptığında görünür ve erişilebilir.
  - Root kullanıcı; yeni üye ekleyebilir, mevcut üyeleri düzenleyebilir/silebilir, hem kendi şifresini hem tüm ekip üyelerinin şifrelerini değiştirebilir (şifreler SHA-256 ile özetlenerek saklanır).
- **Gerçek Zamanlı Senkronizasyon (Firebase Firestore):** Toplantı sırasında yapılan işaretlemeler, karar notları ve üye güncellemeleri tüm ekip üyelerinin ekranında anlık olarak yansır.
- **Geçmiş Toplantılar Arşivi & WhatsApp/Discord Özet Kopyalama:** Tüm geçmiş Cuma toplantılarında konu/karar araması ve tek tıkla özet kopyalama.

---

## 1. Hemen Yerelde Test Etme (Demo Modu)

Proje klasöründe küçük bir yerel sunucu başlatın:

```bash
python3 -m http.server 8000
```

Tarayıcıda `http://localhost:8000` adresini açın.
Demo Modu varsayılan hesapları:
- **Root (Yönetici):** kullanıcı adı `root` / şifre `uluterin2026` *(Ekip Yönetimi sekmesi açık)*
- **Örnek Ekip Üyesi:** kullanıcı adı `alieren` / şifre `1234` *(Ekip Yönetimi sekmesi gizli)*

---

## 2. Firebase Firestore Kurulumu (Ekiple Canlı Kullanım)

1. [Firebase Console](https://console.firebase.google.com/) üzerinden yeni bir proje oluşturun.
2. Sol menüden **Build → Firestore Database → Create database** adımlarını izleyin (`eur3` konumu önerilir).
3. **Project Settings → Your apps → Web (`</>`)** bölümünden aldığınız `firebaseConfig` bilgilerini [`config.js`](./config.js) içindeki `firebase` alanına yapıştırın.
4. **Firestore Database → Rules** sekmesine aşağıdaki kuralları yapıştırıp **Publish** butonuna tıklayın (`meetings`, `topics` ve `users` koleksiyonları için):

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
    match /users/{userId} {
      allow read, write: if true;
    }
  }
}
```

5. İlk kez Firebase ile açtığınızda `config.js` içindeki `defaultRoot` hesabıyla (`root`) otomatik olarak yönetici oluşturulur. Giriş yaptıktan sonra **Ekip Yönetimi → Kendi Şifremi Değiştir** adımından root şifresini mutlaka güncelleyin ve ekip arkadaşlarınızı ekleyin.

---

## 3. GitHub Pages ile Yayınlama

1. Dosyaları GitHub reponuza gönderin (`index.html`, `styles.css`, `app.js`, `db.js`, `config.js`, `assets/`).
2. Repo ayarlarından **Settings → Pages → Deploy from a branch → `main` / `(root)`** seçip kaydedin.
3. Birkaç dakika içinde siteniz yayında olacaktır.
