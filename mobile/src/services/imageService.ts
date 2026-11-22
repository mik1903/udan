import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

export const ImageService = {
  async pickImage(): Promise<string | null> {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        return null;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.6,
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
      console.warn('pickImage error:', e);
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
        quality: 0.6,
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

  async syncToSupabase(data: { orgImage?: string | null; profileImage?: string | null }) {
    try {
      const payload: Record<string, any> = {};
      if (data.orgImage !== undefined) payload.orgImage = data.orgImage;
      if (data.profileImage !== undefined) payload.profileImage = data.profileImage;
      await supabase.auth.updateUser({ data: payload });
    } catch (e) {
      console.warn('syncToSupabase warning:', e);
    }
  },
};
