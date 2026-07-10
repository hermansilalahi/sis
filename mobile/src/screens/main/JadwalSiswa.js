import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, SafeAreaView, Platform, StatusBar } from 'react-native';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';

export default function JadwalSiswa() {
  const { userData } = useAuth();
  const [jadwalFull, setJadwalFull] = useState({});
  const [isLoading, setIsLoading] = useState(true);

  const daysOrder = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  useEffect(() => {
    const fetchJadwal = async () => {
      if (!userData?.kelas_id) return;
      try {
        setIsLoading(true);
        const mapelSnap = await getDocs(collection(db, 'mata_pelajaran'));
        const mapelMap = {};
        mapelSnap.forEach(d => mapelMap[d.id] = d.data().nama_pelajaran);
        
        const guruSnap = await getDocs(collection(db, 'data_guru'));
        const guruMap = {};
        guruSnap.forEach(d => {
          const gData = d.data();
          const baseName = gData.nama_guru || gData.nama_user || 'Guru';
          const jkId = String(gData.jk_id);
          const prefix = jkId === '1' ? 'Bapak ' : jkId === '2' ? 'Ibu ' : '';
          guruMap[d.id] = prefix + baseName;
        });

        const jadwalQ = query(collection(db, 'jadwal'), where('kelas_id', '==', userData.kelas_id));
        const jSnap = await getDocs(jadwalQ);
        
        const grouped = { Senin: [], Selasa: [], Rabu: [], Kamis: [], Jumat: [], Sabtu: [] };
        
        jSnap.forEach(doc => {
           const data = doc.data();
           if (grouped[data.hari]) {
              grouped[data.hari].push({
                id: doc.id,
                time: `${data.waktu_mulai} - ${data.waktu_selesai}`,
                subject: data.type === 'mapel' ? (mapelMap[data.mata_pelajaran_id] || 'Mapel') : data.text,
                teacher: data.type === 'mapel' ? (guruMap[data.guru_id] || '-') : '-',
                room: data.ruangan || '-',
                start: data.waktu_mulai,
                type: data.type
              });
           }
        });
        
        // Sort each day by start time
        Object.keys(grouped).forEach(day => {
          grouped[day].sort((a, b) => a.start.localeCompare(b.start));
        });
        
        setJadwalFull(grouped);
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    };
    fetchJadwal();
  }, [userData]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4f46e5" />
        <Text style={styles.loadingText}>Memuat jadwal lengkap...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8fafc" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {daysOrder.map(day => (
          <View key={day} style={styles.dayContainer}>
            <Text style={styles.dayTitle}>{day}</Text>
            {jadwalFull[day]?.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>Tidak ada jadwal</Text>
              </View>
            ) : (
              jadwalFull[day]?.map((item, index) => (
                <View key={item.id} style={styles.scheduleCard}>
                  <View style={styles.timeBadge}>
                    <Text style={styles.timeText}>{item.time}</Text>
                  </View>
                  <View style={styles.detailContainer}>
                    <Text style={styles.subjectText}>{item.subject}</Text>
                    {item.type === 'mapel' && (
                      <>
                        <View style={styles.detailRow}>
                          <Ionicons name="person-outline" size={14} color="#6b7280" />
                          <Text style={styles.detailText}>{item.teacher}</Text>
                        </View>
                        <View style={styles.detailRow}>
                          <Ionicons name="location-outline" size={14} color="#6b7280" />
                          <Text style={styles.detailText}>{item.room}</Text>
                        </View>
                      </>
                    )}
                  </View>
                </View>
              ))
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, color: '#6b7280' },
  scrollContent: { padding: 20 },
  dayContainer: { marginBottom: 24 },
  dayTitle: { fontSize: 18, fontWeight: 'bold', color: '#1f2937', marginBottom: 12 },
  emptyCard: { backgroundColor: '#fff', padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  emptyText: { color: '#9ca3af', textAlign: 'center' },
  scheduleCard: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  timeBadge: { width: 85, borderRightWidth: 1, borderRightColor: '#f3f4f6', justifyContent: 'center', paddingRight: 12 },
  timeText: { fontSize: 13, fontWeight: 'bold', color: '#4f46e5' },
  detailContainer: { flex: 1, paddingLeft: 16, justifyContent: 'center' },
  subjectText: { fontSize: 16, fontWeight: 'bold', color: '#1f2937', marginBottom: 4 },
  detailRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  detailText: { fontSize: 13, color: '#6b7280', marginLeft: 6 },
});
