import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Image,
  SafeAreaView,
  Platform,
  StatusBar
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { collection, query, where, getDocs, onSnapshot, doc, getDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { useNavigation } from '@react-navigation/native';

export default function DashboardSiswa() {
  const { userData, logout } = useAuth();
  const navigation = useNavigation();
  
  const studentName = userData?.nama_user || 'Siswa';
  
  // Get time greeting
  const hour = new Date().getHours();
  let greeting = 'Selamat Pagi';
  if (hour >= 12 && hour < 15) greeting = 'Selamat Siang';
  else if (hour >= 15 && hour < 18) greeting = 'Selamat Sore';
  else if (hour >= 18) greeting = 'Selamat Malam';

  const [scheduleToday, setScheduleToday] = useState([]);
  const [sppTunggakan, setSppTunggakan] = useState(0);
  const [sppNominal, setSppNominal] = useState(250000);
  const [currentMonthStr, setCurrentMonthStr] = useState('');
  
  const sppTotalTagihan = sppTunggakan * sppNominal;

  // SPP Realtime Listener
  useEffect(() => {
    if (!userData?.id) return;
    
    const BULAN_LIST = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const now = new Date();
    const currMonthIndex = now.getMonth();
    const currMonth = BULAN_LIST[currMonthIndex];
    setCurrentMonthStr(currMonth);

    let unsubTagihan = () => {};
    let unsubPengaturan = () => {};

    const setupSpp = async () => {
      // 1. Setup listener untuk nominal SPP
      if (userData?.kelas_id) {
        try {
          const kelasDoc = await getDoc(doc(db, 'kelas', userData.kelas_id));
          if (kelasDoc.exists() && kelasDoc.data().tahun_ajaran) {
            const ta = kelasDoc.data().tahun_ajaran;
            const settingId = ta.replace('/', '_');
            
            unsubPengaturan = onSnapshot(doc(db, 'pengaturan_spp', settingId), (docSnap) => {
              if (docSnap.exists() && docSnap.data().nominal) {
                setSppNominal(docSnap.data().nominal);
              }
            });
          }
        } catch (e) {
          console.error("Error fetching SPP nominal:", e);
        }
      }

      // 2. Setup listener untuk tagihan SPP
      const q = query(collection(db, 'tagihan_spp'), where('siswa_id', '==', userData.id), where('tahun', '==', '2026'));
      
      unsubTagihan = onSnapshot(q, (snap) => {
        let tunggakan = 0;
        const paidMonths = [];
        snap.forEach(d => {
          if (d.data().status === 'Lunas') {
            paidMonths.push(d.data().bulan);
          }
        });

        for(let i = 0; i <= currMonthIndex; i++) {
          if (!paidMonths.includes(BULAN_LIST[i])) {
            tunggakan++;
          }
        }
        setSppTunggakan(tunggakan);
      });
    };

    setupSpp();

    return () => {
      unsubTagihan();
      unsubPengaturan();
    };
  }, [userData]);
  const [recentGrades, setRecentGrades] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!userData?.id || !userData?.kelas_id) {
        setIsLoading(false);
        return;
      }
      try {
        setIsLoading(true);
        // 1. Fetch mapel and guru for mapping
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

        // 2. Fetch jadwal
        const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
        const todayName = days[new Date().getDay()];
        
        const jadwalQ = query(collection(db, 'jadwal'), where('kelas_id', '==', userData.kelas_id), where('hari', '==', todayName));
        const jSnap = await getDocs(jadwalQ);
        
        const todaySched = [];
        jSnap.forEach(doc => {
           const data = doc.data();
           todaySched.push({
             id: doc.id,
             time: `${data.waktu_mulai} - ${data.waktu_selesai}`,
             subject: data.type === 'mapel' ? (mapelMap[data.mata_pelajaran_id] || 'Mapel') : data.text,
             teacher: data.type === 'mapel' ? (guruMap[data.guru_id] || '-') : '-',
             room: data.ruangan || '-',
             start: data.waktu_mulai
           });
        });
        todaySched.sort((a, b) => a.start.localeCompare(b.start));
        setScheduleToday(todaySched);

        // 3. Fetch penilaian
        const nilaiQ = query(collection(db, 'penilaian'), where('siswa_id', '==', userData.id));
        const nSnap = await getDocs(nilaiQ);
        
        let allGrades = [];
        nSnap.forEach(doc => {
           const data = doc.data();
           if (data.nilai) {
              Object.keys(data.nilai).forEach(mapelId => {
                 const mData = data.nilai[mapelId];
                 const comps = ['tugas', 'uts', 'uas', 'praktikum'];
                 comps.forEach(c => {
                    if (mData[c] !== undefined && mData[c] !== '') {
                       allGrades.push({
                         id: `${doc.id}_${mapelId}_${c}`,
                         subject: mapelMap[mapelId] || 'Mapel',
                         type: c.toUpperCase(),
                         score: mData[c],
                         timestamp: data.tanggal_input?.toMillis() || 0
                       });
                    }
                 });
              });
           }
        });
        
        allGrades.sort((a, b) => b.timestamp - a.timestamp);
        setRecentGrades(allGrades.slice(0, 5));
        
      } catch (e) {
        console.error('Error fetching dashboard data:', e);
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchData();
  }, [userData]);

  const announcements = [
    { id: '1', title: 'Libur Nasional Idul Fitri', date: '25 Mar 2026', type: 'info' },
    { id: '2', title: 'Pengumpulan Tugas Akhir Semester', date: '20 Mar 2026', type: 'warning' },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8fafc" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        {/* HEADER SECTION */}
        <View style={styles.header}>
          <View style={styles.profileInfo}>
            <View style={styles.avatarContainer}>
              <Text style={styles.avatarText}>{studentName.charAt(0)}</Text>
            </View>
            <View>
              <Text style={styles.greetingText}>{greeting},</Text>
              <Text style={styles.nameText}>{studentName}</Text>
            </View>
          </View>
          <TouchableOpacity onPress={logout} style={styles.logoutButton}>
            <Ionicons name="log-out-outline" size={24} color="#ef4444" />
          </TouchableOpacity>
        </View>

        {/* SPP BILLING CARD */}
        <LinearGradient 
          colors={sppTunggakan === 0 ? ['#10b981', '#059669'] : ['#f97316', '#ea580c']} 
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={styles.billCard}
        >
          <View style={styles.billHeader}>
            <View style={styles.billIcon}>
              <FontAwesome5 name={sppTunggakan === 0 ? "check-circle" : "file-invoice-dollar"} size={18} color={sppTunggakan === 0 ? "#059669" : "#ea580c"} />
            </View>
            <Text style={styles.billTitle}>{sppTunggakan === 0 ? "SPP Lunas" : "Tunggakan SPP"}</Text>
          </View>
          <View style={styles.billContent}>
            <View>
              <Text style={styles.billAmount}>Rp {sppTotalTagihan.toLocaleString('id-ID')}</Text>
              <Text style={styles.billSubtext}>{sppTunggakan === 0 ? 'Sampai bulan ini' : `Ada ${sppTunggakan} bulan belum dibayar`}</Text>
            </View>
            {sppTunggakan === 0 ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, gap: 6 }}>
                <Ionicons name="checkmark-circle" size={20} color="#059669" />
                <Text style={{ color: '#059669', fontWeight: 'bold', fontSize: 14 }}>Lunas</Text>
              </View>
            ) : (
              <TouchableOpacity style={styles.payButton} onPress={() => navigation.navigate('SppListSiswa')}>
                <Text style={styles.payButtonText}>Bayar</Text>
              </TouchableOpacity>
            )}
          </View>
        </LinearGradient>

        {/* TODAY'S SCHEDULE (HORIZONTAL SCROLL) */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Jadwal Hari Ini</Text>
            <TouchableOpacity onPress={() => navigation.navigate('JadwalSiswa')}>
              <Text style={styles.seeAllText}>Lihat Semua</Text>
            </TouchableOpacity>
          </View>
          
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scheduleScroll}>
            {isLoading ? (
              <Text style={{color: '#9ca3af', padding: 20}}>Memuat jadwal...</Text>
            ) : scheduleToday.length === 0 ? (
              <View style={{padding: 20, backgroundColor: '#fff', borderRadius: 16}}>
                <Text style={{color: '#6b7280'}}>Tidak ada jadwal hari ini</Text>
              </View>
            ) : scheduleToday.map((item, index) => (
              <LinearGradient 
                key={item.id}
                colors={index === 0 ? ['#4f46e5', '#4338ca'] : ['#ffffff', '#ffffff']}
                style={[styles.scheduleCard, index !== 0 && styles.scheduleCardInactive]}
              >
                <View style={styles.scheduleTimeBadge}>
                  <Ionicons name="time-outline" size={14} color={index === 0 ? '#fff' : '#6b7280'} />
                  <Text style={[styles.scheduleTime, index === 0 ? {color: '#fff'} : {color: '#6b7280'}]}>
                    {item.time}
                  </Text>
                </View>
                <Text style={[styles.scheduleSubject, index === 0 ? {color: '#fff'} : {color: '#1f2937'}]}>
                  {item.subject}
                </Text>
                
                <View style={styles.scheduleDetailRow}>
                  <Ionicons name="person-outline" size={14} color={index === 0 ? '#cbd5e1' : '#9ca3af'} />
                  <Text style={[styles.scheduleDetailText, index === 0 ? {color: '#cbd5e1'} : {color: '#9ca3af'}]}>
                    {item.teacher}
                  </Text>
                </View>
                <View style={styles.scheduleDetailRow}>
                  <Ionicons name="location-outline" size={14} color={index === 0 ? '#cbd5e1' : '#9ca3af'} />
                  <Text style={[styles.scheduleDetailText, index === 0 ? {color: '#cbd5e1'} : {color: '#9ca3af'}]}>
                    {item.room}
                  </Text>
                </View>
              </LinearGradient>
            ))}
          </ScrollView>
        </View>

        {/* RECENT GRADES */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Nilai Terbaru</Text>
          <View style={styles.gradesContainer}>
            {isLoading ? (
              <Text style={{color: '#9ca3af', padding: 10, textAlign: 'center'}}>Memuat nilai...</Text>
            ) : recentGrades.length === 0 ? (
              <Text style={{color: '#6b7280', padding: 10, textAlign: 'center'}}>Belum ada nilai yang diinput.</Text>
            ) : recentGrades.map((grade) => (
              <View key={grade.id} style={styles.gradeItem}>
                <View style={styles.gradeIconContainer}>
                  <MaterialCommunityIcons name="star-shooting" size={24} color="#f59e0b" />
                </View>
                <View style={styles.gradeInfo}>
                  <Text style={styles.gradeSubject}>{grade.subject}</Text>
                  <Text style={styles.gradeType}>{grade.type}</Text>
                </View>
                <View style={styles.scoreContainer}>
                  <Text style={[styles.scoreText, grade.score >= 80 ? {color: '#10b981'} : {color: '#ef4444'}]}>
                    {grade.score}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* ANNOUNCEMENTS */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Pengumuman Sekolah</Text>
          <View style={styles.announcementContainer}>
            {announcements.map((news) => (
              <View key={news.id} style={styles.newsItem}>
                <View style={[styles.newsIconBadge, news.type === 'warning' ? {backgroundColor: '#fef3c7'} : {backgroundColor: '#dbeafe'}]}>
                  <Ionicons 
                    name={news.type === 'warning' ? "alert-circle-outline" : "megaphone-outline"} 
                    size={20} 
                    color={news.type === 'warning' ? "#d97706" : "#2563eb"} 
                  />
                </View>
                <View style={styles.newsInfo}>
                  <Text style={styles.newsTitle}>{news.title}</Text>
                  <Text style={styles.newsDate}>{news.date}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#cbd5e1" />
              </View>
            ))}
          </View>
        </View>

        {/* Bottom Padding */}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  scrollContent: {
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  profileInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#4f46e5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: 'bold',
  },
  greetingText: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 2,
  },
  nameText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  logoutButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fee2e2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  /* Bill Card */
  billCard: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 28,
    shadowColor: '#ea580c',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  billHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  billIcon: {
    backgroundColor: '#fff',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  billTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    opacity: 0.9,
  },
  billContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  billAmount: {
    color: '#fff',
    fontSize: 26,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  billSubtext: {
    color: '#fff',
    fontSize: 12,
    opacity: 0.8,
  },
  payButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  payButtonText: {
    color: '#ea580c',
    fontWeight: 'bold',
    fontSize: 14,
  },

  /* Common Section */
  sectionContainer: {
    marginBottom: 28,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 16,
  },
  seeAllText: {
    fontSize: 14,
    color: '#4f46e5',
    fontWeight: '600',
    marginBottom: 16,
  },

  /* Schedule */
  scheduleScroll: {
    paddingRight: 20,
  },
  scheduleCard: {
    width: 240,
    padding: 20,
    borderRadius: 20,
    marginRight: 16,
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  scheduleCardInactive: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  scheduleTimeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  scheduleTime: {
    marginLeft: 6,
    fontSize: 12,
    fontWeight: '600',
  },
  scheduleSubject: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  scheduleDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  scheduleDetailText: {
    marginLeft: 8,
    fontSize: 13,
  },

  /* Grades */
  gradesContainer: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  gradeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  gradeIconContainer: {
    width: 48,
    height: 48,
    backgroundColor: '#fef3c7',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  gradeInfo: {
    flex: 1,
  },
  gradeSubject: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
  },
  gradeType: {
    fontSize: 13,
    color: '#6b7280',
  },
  scoreContainer: {
    backgroundColor: '#f8fafc',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  scoreText: {
    fontSize: 18,
    fontWeight: 'bold',
  },

  /* Announcements */
  announcementContainer: {
    gap: 12,
  },
  newsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  newsIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  newsInfo: {
    flex: 1,
  },
  newsTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  newsDate: {
    fontSize: 12,
    color: '#9ca3af',
  },
});
