// KADEME Kapışması: çevrimiçi yarışma sayfasının giriş noktası (yarisma.html)
// Ana programdan bağımsız, telefona göre tasarlanmış oyun ekranı.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/fredoka';
import './yarisma.css';
import { initSettings } from '../state/settings';
import { YarismaProvider } from './YarismaContext';
import { OyunVeriProvider } from './oyunVeri';
import { OyunKabuk } from './OyunKabuk';

initSettings();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <YarismaProvider>
      <OyunVeriProvider>
        <OyunKabuk />
      </OyunVeriProvider>
    </YarismaProvider>
  </StrictMode>,
);
