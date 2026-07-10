import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth, db } from '../config/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

const AuthContext = createContext({});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Listen for auth state changes
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          // Fetch user-web document
          const userDocRef = doc(db, 'user-web', user.uid);
          const userDocSnap = await getDoc(userDocRef);
          
          if (userDocSnap.exists()) {
            const data = userDocSnap.data();
            
            // Fetch role document
            if (data.role_id) {
              const roleDocRef = doc(db, 'role', data.role_id);
              const roleDocSnap = await getDoc(roleDocRef);
              
              if (roleDocSnap.exists()) {
                const roleName = roleDocSnap.data().nama_role?.toLowerCase() || '';
                // Only allow siswa and guru to access mobile app
                if (!['siswa', 'guru'].includes(roleName)) {
                  console.log("Role not allowed for mobile access");
                  await signOut(auth);
                  setCurrentUser(null);
                  setUserRole(null);
                } else {
                  setUserRole(roleDocSnap.data().nama_role);
                  
                  // Fetch additional details from data_siswa or data_guru
                  let additionalData = {};
                  try {
                    const detailRef = doc(db, roleName === 'siswa' ? 'data_siswa' : 'data_guru', user.uid);
                    const detailSnap = await getDoc(detailRef);
                    if (detailSnap.exists()) {
                      additionalData = detailSnap.data();
                    }
                  } catch (err) {
                    console.error("Error fetching detail data", err);
                  }

                  // Merge everything into userData, including ID
                  setUserData({ id: user.uid, ...data, ...additionalData });
                  setCurrentUser(user);
                }
              } else {
                console.error("Role document not found");
                await signOut(auth);
                setCurrentUser(null);
              }
            } else {
              console.error("User document has no role_id");
              await signOut(auth);
              setCurrentUser(null);
            }
          } else {
            console.error("User not found in user-web collection");
            await signOut(auth);
            setCurrentUser(null);
          }
        } catch (error) {
          console.error("Error fetching user role data:", error);
          setCurrentUser(null);
        }
      } else {
        setCurrentUser(null);
        setUserRole(null);
        setUserData(null);
      }
      
      setLoading(false);
    });

    // Cleanup subscription
    return unsubscribe;
  }, []);

  const logout = () => {
    return signOut(auth);
  };

  const value = {
    currentUser,
    userRole,
    userData,
    loading,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
