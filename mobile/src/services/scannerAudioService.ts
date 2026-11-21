import { Vibration } from 'react-native';

// Safe dynamic require for expo-av to prevent crash when native module is missing (e.g. simulator)
let Audio: any = null;
try {
  const expoAv = require('expo-av');
  if (expoAv && expoAv.Audio) {
    Audio = expoAv.Audio;
  }
} catch (e) {
  // ExponentAV native module not linked
}

class ScannerAudioService {
  private beepSound: any = null;
  private errorSound: any = null;
  private isMuted: boolean = false;
  private isLoaded: boolean = false;

  async init() {
    if (this.isLoaded || !Audio) return;
    try {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
      });

      const { sound: beep } = await Audio.Sound.createAsync(
        require('../../assets/sounds/scanner_beep.wav'),
        { shouldPlay: false, volume: 1.0 }
      );
      this.beepSound = beep;

      const { sound: err } = await Audio.Sound.createAsync(
        require('../../assets/sounds/scanner_error.wav'),
        { shouldPlay: false, volume: 0.8 }
      );
      this.errorSound = err;

      this.isLoaded = true;
    } catch (e) {
      console.warn('[ScannerAudio] Audio initialization error (fallback to haptics):', e);
    }
  }

  setMuted(muted: boolean) {
    this.isMuted = muted;
  }

  getIsMuted(): boolean {
    return this.isMuted;
  }

  async playBeep(haptics: boolean = true) {
    if (haptics) {
      Vibration.vibrate(70);
    }

    if (this.isMuted) return;

    try {
      if (!this.beepSound) {
        await this.init();
      }
      if (this.beepSound) {
        await this.beepSound.replayAsync();
      }
    } catch (e) {
      // Audio playback hiccup - haptics already fired
      console.warn('[ScannerAudio] Beep playback failed:', e);
    }
  }

  async playError(haptics: boolean = true) {
    if (haptics) {
      Vibration.vibrate([0, 60, 40, 80]);
    }

    if (this.isMuted) return;

    try {
      if (!this.errorSound) {
        await this.init();
      }
      if (this.errorSound) {
        await this.errorSound.replayAsync();
      }
    } catch (e) {
      console.warn('[ScannerAudio] Error tone playback failed:', e);
    }
  }

  async cleanup() {
    try {
      if (this.beepSound) {
        await this.beepSound.unloadAsync();
        this.beepSound = null;
      }
      if (this.errorSound) {
        await this.errorSound.unloadAsync();
        this.errorSound = null;
      }
      this.isLoaded = false;
    } catch (e) {
      // Ignored
    }
  }
}

export const scannerAudio = new ScannerAudioService();
