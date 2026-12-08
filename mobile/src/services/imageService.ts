import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { supabase } from './supabase';
import { showPlatformAlert } from '../utils/platformAlert';

export const ImageService = {
  async pickImage(): Promise<string | null> {
    try {
      // Android's system photo picker grants access only to the chosen image.
      // Requesting broad media-library permission first can block this flow on Android 13+.
      if (Platform.OS !== 'android') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          showPlatformAlert(
            'Photo access needed',
            'Allow photo access in your device settings to choose an image.'
          );
          return null;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.25,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        if (asset.base64) {
          return `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`;
        }
        return asset.uri;
      }
      return null;
    } catch (e) {
      console.warn('pickImage error:', e);
      showPlatformAlert('Could not open photos', 'Please try choosing the image again.');
      return null;
    }
  },

  async takePhoto(): Promise<string | null> {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        return null;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.25,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        if (asset.base64) {
          return `data:image/jpeg;base64,${asset.base64}`;
        }
        return asset.uri;
      }
      return null;
    } catch (e) {
      console.warn('takePhoto error:', e);
      return null;
    }
  },

  async saveOrgImage(orgId: string, imageUri: string | null) {
    try {
      if (imageUri) {
        await AsyncStorage.setItem(`@udan_org_image_${orgId}`, imageUri);
      } else {
        await AsyncStorage.removeItem(`@udan_org_image_${orgId}`);
      }
    } catch (e) {
      console.warn('saveOrgImage error:', e);
    }
  },

  async getOrgImage(orgId: string): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(`@udan_org_image_${orgId}`);
    } catch {
      return null;
    }
  },

  async saveProfileAvatar(userId: string, imageUri: string | null) {
    try {
      if (imageUri) {
        await AsyncStorage.setItem(`@udan_profile_avatar_${userId}`, imageUri);
      } else {
        await AsyncStorage.removeItem(`@udan_profile_avatar_${userId}`);
      }
    } catch (e) {
      console.warn('saveProfileAvatar error:', e);
    }
  },

  async getProfileAvatar(userId: string): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(`@udan_profile_avatar_${userId}`);
    } catch {
      return null;
    }
  },

  async saveProductImage(productId: string, imageUri: string | null) {
    try {
      if (imageUri) {
        await AsyncStorage.setItem(`@udan_prod_img_${productId}`, imageUri);
      } else {
        await AsyncStorage.removeItem(`@udan_prod_img_${productId}`);
      }

      // Also persist to fast batch map
      try {
        const rawMap = await AsyncStorage.getItem('@udan_product_image_map_v1');
        const map = rawMap ? JSON.parse(rawMap) : {};
        if (imageUri) {
          map[productId] = imageUri;
        } else {
          delete map[productId];
        }
        await AsyncStorage.setItem('@udan_product_image_map_v1', JSON.stringify(map));
      } catch {}
    } catch (e) {
      console.warn('saveProductImage error:', e);
    }
  },

  async getProductImage(productId: string): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(`@udan_prod_img_${productId}`);
    } catch {
      return null;
    }
  },

  /**
   * Keeps Auth user_metadata compact (never stores base64/image payloads in JWT claims).
   * Images live in Postgres tables (organizations.org_image / profiles.avatar_url).
   */
  async syncToSupabase(_data: { orgImage?: string | null; profileImage?: string | null }) {
    try {
      await supabase.auth.updateUser({
        data: { orgImage: null, profileImage: null, avatarUrl: null },
      });
    } catch (e) {
      console.warn('syncToSupabase warning:', e);
    }
  },
};
