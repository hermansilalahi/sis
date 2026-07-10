require('dotenv').config();
const express = require('express');
const cors = require('cors');
const midtransClient = require('midtrans-client');
const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
// 1. Inisialisasi Express
const app = express();
app.use(cors());
app.use(express.json());

// 2. Inisialisasi Firebase Admin
// PENTING: Anda harus mengunduh file serviceAccountKey.json dari Firebase Console
// dan meletakkannya di folder backend ini agar server bisa mengubah database Firestore.
try {
  const serviceAccount = require('./serviceAccountKey.json');
  if (getApps().length === 0) {
    initializeApp({
      credential: cert(serviceAccount)
    });
  }
  console.log('✅ Firebase Admin terhubung.');
} catch (error) {
  console.error('⚠️ Firebase Admin GAGAL terhubung:', error.message);
}

const db = getApps().length ? getFirestore() : null;

// 3. Inisialisasi Midtrans Snap API
let snap = new midtransClient.Snap({
  isProduction: false, // Gunakan Sandbox (Testing)
  serverKey: process.env.MIDTRANS_SERVER_KEY || 'UBAH_DENGAN_SERVER_KEY_ANDA',
  clientKey: process.env.MIDTRANS_CLIENT_KEY || 'UBAH_DENGAN_CLIENT_KEY_ANDA'
});

// ==========================================
// API 1: Meminta Link/Token Pembayaran (Dipanggil oleh Mobile App Siswa)
// ==========================================
app.post('/api/charge', async (req, res) => {
  try {
    const { siswa_id, bulan, nominal, nama_siswa, email_siswa, no_hp, alamat } = req.body;
    
    // ID Unik untuk setiap transaksi (Order ID) maksimal 50 karakter
    const shortRandom = Math.floor(Math.random() * 100000).toString();
    const order_id = `${siswa_id}-${bulan}-${shortRandom}`;
    console.log(`[CHARGE] Membuat order untuk ${siswa_id}, bulan ${bulan}. Order ID: ${order_id}`);

    
    // Parameter yang dikirim ke Midtrans
    const parameter = {
      transaction_details: {
        order_id: order_id,
        gross_amount: nominal || 250000
      },
      customer_details: {
        first_name: nama_siswa || 'Siswa',
        email: email_siswa || 'siswa@sekolah.com',
        phone: no_hp || '',
        billing_address: {
          first_name: nama_siswa || 'Siswa',
          email: email_siswa || 'siswa@sekolah.com',
          phone: no_hp || '',
          address: alamat || ''
        },
        shipping_address: {
          first_name: nama_siswa || 'Siswa',
          email: email_siswa || 'siswa@sekolah.com',
          phone: no_hp || '',
          address: alamat || ''
        }
      },
      item_details: [{
        id: `SPP-${bulan}-2026`,
        price: nominal || 250000,
        quantity: 1,
        name: `Tagihan SPP Bulan ${bulan} 2026`
      }],
      // Anda bisa menentukan channel metode pembayaran apa saja yang aktif
      // enabled_payments: ["credit_card", "mandiri_clickpay", "cimb_clicks", "bca_klikbca", "bca_klikpay", "bri_epay", "echannel", "permata_va", "bca_va", "bni_va", "other_va", "gopay", "indomaret", "danamon_online", "akulaku", "shopeepay"]
    };

    // Panggil API Midtrans untuk mendapatkan Snap Token dan Redirect URL
    const transaction = await snap.createTransaction(parameter);
    
    // Simpan status AWAL ("Pending") di Firestore
    if (db) {
      const docId = `${siswa_id}_2026_${bulan}`;
      await db.collection('tagihan_spp').doc(docId).set({
        siswa_id: siswa_id,
        bulan: bulan,
        tahun: '2026',
        nominal: nominal || 250000,
        status: 'Pending', // Belum lunas, tapi sedang proses
        order_id: order_id,
        waktu_dibuat: FieldValue.serverTimestamp()
      }, { merge: true });
    }

    res.json({
      status: 'success',
      token: transaction.token,
      redirect_url: transaction.redirect_url,
      order_id: order_id
    });
  } catch (error) {
    console.error('Error creating transaction:', error.message);
    res.status(500).json({ error: error.message });
  }
});


// ==========================================
// API 2: Webhook / Callback (Dipanggil otomatis oleh Midtrans saat siswa transfer)
// ==========================================
app.post('/api/webhook', async (req, res) => {
  try {
    const notificationJson = req.body;
    
    // Verifikasi notifikasi asli dari Midtrans
    const statusResponse = await snap.transaction.notification(notificationJson);
    
    const order_id = statusResponse.order_id;
    const transactionStatus = statusResponse.transaction_status;
    const fraudStatus = statusResponse.fraud_status;
    const payment_type = statusResponse.payment_type;

    console.log(`Notifikasi Midtrans Diterima: Order ${order_id} - Status: ${transactionStatus}`);

    let docId = '';
    // Mengekstrak siswa_id dan bulan dari Order ID
    if (order_id.includes('-')) {
      // Format baru: siswa_id-bulan-random
      const orderParts = order_id.split('-');
      const siswa_id = orderParts[0];
      const bulan = orderParts[1];
      docId = `${siswa_id}_2026_${bulan}`;
    } else if (order_id.startsWith('A1')) {
      // Format lama atau format lain yang mungkin tersimpan
      console.log(`Format Order ID A1 terdeteksi: ${order_id}, mengabaikan pembaruan otomatis.`);
      return res.status(200).send('Format Order ID lama diabaikan');
    } else {
      console.log(`Format Order ID tidak dikenal: ${order_id}`);
      return res.status(200).send('Format Order ID tidak dikenal');
    }

    let updateData = {
      metode_pembayaran: payment_type
    };

    if (transactionStatus == 'capture') {
      if (fraudStatus == 'challenge') {
        updateData.status = 'Pending (Challenge)';
      } else if (fraudStatus == 'accept') {
        updateData.status = 'Lunas';
        updateData.waktu_lunas = FieldValue.serverTimestamp();
      }
    } else if (transactionStatus == 'settlement') {
      // Pembayaran berhasil sepenuhnya (LUNAS)
      updateData.status = 'Lunas';
      updateData.waktu_lunas = FieldValue.serverTimestamp();
    } else if (transactionStatus == 'cancel' || transactionStatus == 'deny' || transactionStatus == 'expire') {
      updateData.status = 'Belum Bayar'; // Batal / Expired, kembali jadi belum bayar
    } else if (transactionStatus == 'pending') {
      updateData.status = 'Pending';
    }

    // Update data di Firestore
    if (db) {
      await db.collection('tagihan_spp').doc(docId).set(updateData, { merge: true });
      console.log(`✅ Firestore Diperbarui: ${docId} menjadi ${updateData.status}`);
    }

    // Kembalikan 200 OK agar Midtrans tahu notifikasinya sudah kita terima
    res.status(200).json({ status: 'success' });
  } catch (error) {
    console.error('Webhook error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Start Server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Backend Server berjalan di port ${PORT}`);
});
