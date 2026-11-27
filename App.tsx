import React, { useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { InsetsProvider, useInsets } from './src/insets';
import { IBMPlexSans_400Regular } from '@expo-google-fonts/ibm-plex-sans/400Regular';
import { IBMPlexSans_500Medium } from '@expo-google-fonts/ibm-plex-sans/500Medium';
import { IBMPlexSans_600SemiBold } from '@expo-google-fonts/ibm-plex-sans/600SemiBold';
import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono/400Regular';
import { IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono/600SemiBold';
import { C } from './src/theme';
import { migrate } from './src/db';
import { AppProvider, useApp } from './src/state';
import { TabBar } from './src/components/TabBar';
import { ToastHost } from './src/components/Toast';
import { Kasa } from './src/screens/Kasa';
import { Urunler } from './src/screens/Urunler';
import { UrunEkle } from './src/screens/UrunEkle';
import { Stok } from './src/screens/Stok';
import { GunSonu } from './src/screens/GunSonu';
import { Excel } from './src/screens/Excel';
import { Etiket } from './src/screens/Etiket';
import { Ayarlar } from './src/screens/Ayarlar';
import { preloadFeedback } from './src/feedback';

SplashScreen.preventAutoHideAsync().catch(() => {});
migrate();

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    IBMPlexSans_400Regular,
    IBMPlexSans_500Medium,
    IBMPlexSans_600SemiBold,
    IBMPlexMono_400Regular,
    IBMPlexMono_600SemiBold,
  });
  const ready = fontsLoaded || !!fontError;

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => {});
      preloadFeedback();
    }
  }, [ready]);

  if (!ready) return null;
  return (
    <InsetsProvider>
      <AppProvider>
        <StatusBar style="light" />
        <Shell />
      </AppProvider>
    </InsetsProvider>
  );
}

function Shell() {
  const { tab, setTab, stack, pop, restartSync } = useApp();
  const insets = useInsets();
  const top = stack[stack.length - 1];

  // dükkâna bağlıysa açılışta eşitlemeyi başlat
  useEffect(() => {
    restartSync();
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length) {
        pop();
        return true;
      }
      if (tab !== 'kasa') {
        setTab('kasa');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [stack, tab, pop, setTab]);

  let screen: React.ReactNode;
  if (top) {
    if (top.name === 'urunEkle') screen = <UrunEkle key={`${top.id ?? 'yeni'}-${top.code ?? ''}-${stack.length}`} id={top.id} code={top.code} toCart={top.toCart} />;
    else if (top.name === 'stok') screen = <Stok />;
    else if (top.name === 'etiket') screen = <Etiket />;
    else screen = <Excel />;
  } else {
    screen = tab === 'kasa' ? <Kasa /> : tab === 'urunler' ? <Urunler /> : tab === 'gunsonu' ? <GunSonu /> : <Ayarlar />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <View style={{ flex: 1, paddingBottom: top ? insets.bottom : 0 }}>{screen}</View>
      {top ? null : <TabBar bottomInset={insets.bottom} />}
      <ToastHost top={insets.top + 62} />
    </View>
  );
}
