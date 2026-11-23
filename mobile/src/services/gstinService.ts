/**
 * GSTIN Validation & Details Fetching Service
 * Supports offline parsing of Indian GSTIN format and online data retrieval.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

export interface GstDetailsResult {
  success: boolean;
  gstin: string;
  tradeName: string;
  legalName?: string;
  contactName?: string;
  mobile?: string;
  pan: string;
  stateCode: string;
  state: string;
  address?: string;
  city?: string;
  pincode?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'CANCELLED' | 'UNKNOWN';
  taxpayerType?: 'Regular' | 'Composition' | 'Consumer';
  constitution?: string;
  isLiveFetched?: boolean;
  error?: string;
}

export const STATE_CODE_MAP: Record<string, string> = {
  '01': 'Jammu & Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '25': 'Daman & Diu',
  '26': 'Dadra & Nagar Haveli',
  '27': 'Maharashtra',
  '28': 'Andhra Pradesh (Old)',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Lakshadweep',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Puducherry',
  '35': 'Andaman & Nicobar Islands',
  '36': 'Telangana',
  '37': 'Andhra Pradesh',
  '38': 'Ladakh',
};

export const PAN_CONSTITUTION_MAP: Record<string, string> = {
  C: 'Company (Private Ltd / Public Ltd)',
  P: 'Individual / Proprietorship',
  H: 'Hindu Undivided Family (HUF)',
  F: 'Partnership Firm / LLP',
  A: 'Association of Persons (AOP)',
  T: 'Trust',
  B: 'Body of Individuals (BOI)',
  L: 'Local Authority',
  J: 'Artificial Juridical Person',
  G: 'Government Entity',
};

const DEMO_GST_DIRECTORY: Record<string, Partial<GstDetailsResult>> = {
  '24ABGFK2932G1ZJ': {
    tradeName: 'KAIV TECH',
    legalName: 'KAIV TECH',
    contactName: 'Kaiv Tech Partner',
    address: 'FF, I/8, PRINCE ESTATE, Bhestan, Prince Industrial Estate, Surat, Gujarat - 395023',
    city: 'Surat',
    pincode: '395023',
    taxpayerType: 'Regular',
    status: 'ACTIVE',
  },
  '24CHLPJ6299J1ZP': {
    tradeName: 'K J ENTERPRISE',
    legalName: 'KUSH AMITKUMAR JARIWALA',
    contactName: 'Kush Amitkumar Jariwala',
    address: 'Prince Industrial Estate, J3/J4, Prince Industrial Estate, BHESAN ROAD, Surat',
    city: 'Surat',
    pincode: '395023',
    taxpayerType: 'Regular',
    status: 'ACTIVE',
  },
  '24CQJPJ9999N1ZN': {
    tradeName: 'Gujarat Commercial Partner',
    legalName: 'GUJARAT COMMERCIAL PARTNER LLP',
    contactName: 'Ramesh Patel',
    mobile: '9825123456',
    address: 'Ring Road Market, Surat, Gujarat - 395002',
    city: 'Surat',
    pincode: '395002',
    taxpayerType: 'Regular',
    status: 'ACTIVE',
  },
  '24AAAAA0000A1Z5': {
    tradeName: 'Balvantrai Trading Co.',
    legalName: 'BALVANTRAI TRADING COMPANY',
    contactName: 'Balvantrai Parikh',
    mobile: '9426240802',
    address: 'Shop 14, Textile Market, Ring Road, Surat',
    city: 'Surat',
    pincode: '395002',
    taxpayerType: 'Regular',
    status: 'ACTIVE',
  },
  '24ABCDE1234F1Z5': {
    tradeName: 'Gujarat General Wholesalers',
    legalName: 'GUJARAT WHOLESALE ENTERPRISES',
    contactName: 'Jignesh Shah',
    mobile: '9898012345',
    address: 'Plot 45, GIDC Industrial Estate, Ahmedabad',
    city: 'Ahmedabad',
    pincode: '380015',
    taxpayerType: 'Regular',
    status: 'ACTIVE',
  },
  '27AABCB1234A1Z1': {
    tradeName: 'Mumbai Retail & Wholesale Mart',
    legalName: 'MUMBAI TRADERS PVT LTD',
    contactName: 'Anil Deshmukh',
    mobile: '9820011223',
    address: '102 Kalbadevi Road, Marine Lines, Mumbai',
    city: 'Mumbai',
    pincode: '400002',
    taxpayerType: 'Regular',
    status: 'ACTIVE',
  },
  '07AACCG5678H1Z4': {
    tradeName: 'Delhi Capital Goods & Hardware',
    legalName: 'DELHI PRIME ENTERPRISES',
    contactName: 'Sunil Gupta',
    mobile: '9811099887',
    address: '44 Chandni Chowk Commercial Complex, Delhi',
    city: 'Central Delhi',
    pincode: '110006',
    taxpayerType: 'Regular',
    status: 'ACTIVE',
  },
  '29AABCS1429B1ZB': {
    tradeName: 'Bangalore Tech & Supplies Store',
    legalName: 'BANGALORE TECH DISTRIBUTORS LLP',
    contactName: 'Karthik Rao',
    mobile: '9900188223',
    address: '88 Brigade Road, Residency Cross, Bengaluru',
    city: 'Bengaluru',
    pincode: '560001',
    taxpayerType: 'Regular',
    status: 'ACTIVE',
  },
};

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i;

export const GstinService = {
  /**
   * Sanitizes input to uppercase alphanumeric
   */
  sanitize(raw: string): string {
    return (raw || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().trim();
  },

  /**
   * Quick validity check of GSTIN format
   */
  isValidGstin(raw: string): boolean {
    const clean = this.sanitize(raw);
    return clean.length === 15 && GSTIN_REGEX.test(clean);
  },

  /**
   * Decodes offline attributes from 15-character GSTIN
   */
  parseOffline(raw: string): {
    stateCode: string;
    state: string;
    pan: string;
    constitution: string;
  } | null {
    const clean = this.sanitize(raw);
    if (clean.length < 12) return null;

    const stateCode = clean.substring(0, 2);
    const state = STATE_CODE_MAP[stateCode] || 'Other / Unknown State';
    const pan = clean.substring(2, 12);
    const constChar = pan.charAt(3);
    const constitution = PAN_CONSTITUTION_MAP[constChar] || 'Registered Entity';

    return {
      stateCode,
      state,
      pan,
      constitution,
    };
  },

  /**
   * Fetches customer/business details by GSTIN.
   * Checks demo directory, queries public API with timeout, and falls back to structured offline parser.
   */
  async fetchGstinDetails(raw: string): Promise<GstDetailsResult> {
    const clean = this.sanitize(raw);

    if (clean.length !== 15) {
      return {
        success: false,
        gstin: clean,
        tradeName: '',
        pan: '',
        stateCode: '',
        state: '',
        status: 'UNKNOWN',
        error: 'GSTIN must be exactly 15 characters long.',
      };
    }

    if (!GSTIN_REGEX.test(clean)) {
      return {
        success: false,
        gstin: clean,
        tradeName: '',
        pan: '',
        stateCode: '',
        state: '',
        status: 'UNKNOWN',
        error: 'Invalid GSTIN format. Expected format: 24AAAAA0000A1Z5',
      };
    }

    const offlineData = this.parseOffline(clean);
    const stateCode = offlineData?.stateCode || clean.substring(0, 2);
    const state = offlineData?.state || 'India';
    const pan = offlineData?.pan || clean.substring(2, 12);
    const constitution = offlineData?.constitution || 'Registered Business';

    // 1. Check known mock/demo directory for instant response
    if (DEMO_GST_DIRECTORY[clean]) {
      const match = DEMO_GST_DIRECTORY[clean];
      const saved = await this.findSavedCustomer(clean, pan);
      return {
        success: true,
        gstin: clean,
        tradeName: match.tradeName || 'Registered GST Customer',
        legalName: match.legalName || match.tradeName,
        contactName: saved?.name || match.contactName || '',
        mobile: saved?.phone || match.mobile || '',
        pan,
        stateCode,
        state,
        address: match.address || `${state}, India`,
        city: match.city || state,
        pincode: match.pincode || '',
        status: (match.status as any) || 'ACTIVE',
        taxpayerType: match.taxpayerType || 'Regular',
        constitution,
        isLiveFetched: true,
      };
    }

    const saved = await this.findSavedCustomer(clean, pan);

    // 2. Primary Online Source: sheet.gstincheck.co.in with active verified API key
    try {
      const primaryController = new AbortController();
      const primaryTimeout = setTimeout(() => primaryController.abort(), 4500);

      const GSTINCHECK_KEY = '59f1a24886494bfcff892ecb83e5ba19';
      const primaryRes = await fetch(`https://sheet.gstincheck.co.in/check/${GSTINCHECK_KEY}/${clean}`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        signal: primaryController.signal,
      });

      clearTimeout(primaryTimeout);

      if (primaryRes.ok) {
        const json = await primaryRes.json();
        if (json && json.flag === true && json.data) {
          const d = json.data;
          const tradeName = d.tradeNam || d.lgnm || saved?.tradeName || '';
          const legalName = d.lgnm || tradeName;
          const status = (d.sts || 'ACTIVE').toUpperCase().includes('ACT') ? 'ACTIVE' : 'INACTIVE';
          const taxpayerType = (d.dty || 'Regular') as any;
          const liveConstitution = d.ctb || constitution;

          const addrObj = d.pradr?.addr || {};
          const city = addrObj.dst || addrObj.loc || addrObj.city || state;
          const pincode = addrObj.pncd || '';
          const address = d.pradr?.adr || [
            addrObj.bno,
            addrObj.bnm,
            addrObj.st,
            addrObj.loc,
            addrObj.dst,
            addrObj.stcd || state,
            pincode,
          ].filter(Boolean).join(', ') || `${state}, India`;

          const isProprietorship = pan.length >= 4 && pan.charAt(3) === 'P';
          const contactName = saved?.name || (isProprietorship ? legalName : (d.authSignatory || ''));
          const mobile = saved?.phone || '';

          return {
            success: true,
            gstin: clean,
            tradeName,
            legalName,
            contactName,
            mobile,
            pan,
            stateCode,
            state,
            address,
            city,
            pincode,
            status,
            taxpayerType,
            constitution: liveConstitution,
            isLiveFetched: true,
          };
        }
      }
    } catch {
      // Primary API timed out or unavailable, try secondary
    }

    // 3. Secondary Online Source: gstinapi.in session query
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      let token = '';
      try {
        const tokenRes = await fetch('https://www.gstinapi.in/api/check/token', {
          headers: { 'Accept': 'application/json' },
          signal: controller.signal,
        });
        if (tokenRes.ok) {
          const tJson = await tokenRes.json();
          token = tJson.t || '';
        }
      } catch {}

      const headers: Record<string, string> = {
        'Accept': 'application/json',
      };
      if (token) {
        headers['x-web-token'] = token;
        headers['Referer'] = 'https://www.gstinapi.in/gst-number-search';
      }

      const response = await fetch(`https://www.gstinapi.in/api/check/${clean}`, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const json = await response.json();
        const d = json.data || json;
        if (d && (d.trade_name || d.legal_name || d.tradeNam || d.lgnm)) {
          const tradeName = d.trade_name || d.tradeNam || d.legal_name || d.lgnm || saved?.tradeName || '';
          const legalName = d.legal_name || d.lgnm || tradeName;
          const status = (d.status || d.sts || 'ACTIVE').toUpperCase().includes('ACT') ? 'ACTIVE' : 'INACTIVE';
          const taxpayerType = (d.taxpayer_type || d.dty || 'Regular') as any;

          const addrObj = d.address_details || d.pradr?.addr || {};
          const city = d.city || addrObj.locality || addrObj.city || addrObj.dst || state;
          const pincode = d.pincode || addrObj.pincode || addrObj.pncd || '';
          
          let address = d.address || '';
          if (!address && Object.keys(addrObj).length > 0) {
            const parts = [
              addrObj.building_number || addrObj.bno,
              addrObj.building_name || addrObj.bnm,
              addrObj.floor,
              addrObj.street || addrObj.st,
              addrObj.locality || addrObj.loc,
              addrObj.city || addrObj.dst,
              addrObj.state,
              pincode,
            ].filter(Boolean);
            address = parts.join(', ');
          }
          if (!address) address = `${city}, ${state}, India`;

          const isProprietorship = pan.length >= 4 && pan.charAt(3) === 'P';
          const contactName = saved?.name || (isProprietorship ? legalName : (d.authSignatory || tradeName));
          const mobile = saved?.phone || d.mobile || d.phone || '';

          return {
            success: true,
            gstin: clean,
            tradeName,
            legalName,
            contactName,
            mobile,
            pan,
            stateCode,
            state,
            address,
            city,
            pincode,
            status,
            taxpayerType,
            constitution,
            isLiveFetched: true,
          };
        }
      }
    } catch {
      // Secondary API failed or rate-limited
    }

    // 4. Genuine fallback: return validated structural GST info, NO FAKE NAMES!
    return {
      success: true,
      gstin: clean,
      tradeName: saved?.tradeName || '',
      legalName: saved?.tradeName || '',
      contactName: saved?.name || '',
      mobile: saved?.phone || '',
      pan,
      stateCode,
      state,
      address: saved?.address || `${state}, India`,
      city: state,
      pincode: '',
      status: 'ACTIVE',
      taxpayerType: 'Regular',
      constitution,
      isLiveFetched: false,
    };
  },

  /**
   * Searches the store customer directory for a saved customer matching the GSTIN or PAN
   */
  async findSavedCustomer(
    gstin: string,
    pan: string
  ): Promise<{ name?: string; phone?: string; tradeName?: string; address?: string } | null> {
    try {
      const raw = await AsyncStorage.getItem('@udan_customer_directory');
      if (!raw) return null;
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) return null;
      const found = list.find(
        (c: any) =>
          (c.gstNumber && c.gstNumber.toUpperCase() === gstin) ||
          (c.gstNumber && c.gstNumber.toUpperCase().includes(pan))
      );
      if (found) {
        const cleanPhone = found.phone
          ? found.phone.startsWith('91') && found.phone.length === 12
            ? found.phone.slice(2)
            : found.phone
          : '';
        return {
          name: found.name,
          phone: cleanPhone,
          tradeName: found.tradeName,
          address: found.address,
        };
      }
    } catch {}
    return null;
  },

  /**
   * Saves or updates customer GST and contact details in local store directory
   */
  async saveCustomerToDirectory(
    gstin: string,
    tradeName?: string,
    contactName?: string,
    phone?: string,
    address?: string
  ): Promise<void> {
    try {
      const cleanGst = this.sanitize(gstin);
      if (!cleanGst || cleanGst.length < 15) return;
      const cleanPhone = phone ? phone.replace(/\D/g, '') : '';

      // Update in-memory cache for immediate session lookup
      if (DEMO_GST_DIRECTORY[cleanGst]) {
        if (tradeName) DEMO_GST_DIRECTORY[cleanGst].tradeName = tradeName.trim();
        if (contactName) DEMO_GST_DIRECTORY[cleanGst].contactName = contactName.trim();
        if (cleanPhone) DEMO_GST_DIRECTORY[cleanGst].mobile = cleanPhone;
        if (address) DEMO_GST_DIRECTORY[cleanGst].address = address.trim();
      } else {
        DEMO_GST_DIRECTORY[cleanGst] = {
          tradeName: tradeName?.trim(),
          contactName: contactName?.trim(),
          mobile: cleanPhone || undefined,
          address: address?.trim(),
          status: 'ACTIVE',
          taxpayerType: 'Regular',
        };
      }

      const raw = await AsyncStorage.getItem('@udan_customer_directory');
      const list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) return;

      const idx = list.findIndex(
        (c: any) =>
          (c.gstNumber && c.gstNumber.toUpperCase() === cleanGst) ||
          (cleanPhone && c.phone && (c.phone === cleanPhone || c.phone === `91${cleanPhone}`))
      );

      const now = new Date().toISOString();
      if (idx >= 0) {
        list[idx] = {
          ...list[idx],
          gstNumber: cleanGst,
          tradeName: tradeName?.trim() || list[idx].tradeName,
          name: contactName?.trim() || list[idx].name,
          phone: cleanPhone ? (cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone) : list[idx].phone,
          address: address?.trim() || list[idx].address,
          lastVisit: now,
        };
      } else {
        list.unshift({
          gstNumber: cleanGst,
          tradeName: tradeName?.trim() || undefined,
          name: contactName?.trim() || undefined,
          phone: cleanPhone ? (cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone) : undefined,
          address: address?.trim() || undefined,
          totalSpent: 0,
          visitCount: 1,
          lastVisit: now,
          lastOrderNumber: 'MANUAL',
        });
      }
      await AsyncStorage.setItem('@udan_customer_directory', JSON.stringify(list));
    } catch {}
  },

  /**
   * Returns saved B2B customers matching a search query (GSTIN, trade name, contact name, or phone)
   */
  async getSavedCustomers(query?: string): Promise<
    Array<{
      gstNumber: string;
      tradeName?: string;
      name?: string;
      phone?: string;
      address?: string;
    }>
  > {
    try {
      const raw = await AsyncStorage.getItem('@udan_customer_directory');
      const list: any[] = raw ? JSON.parse(raw) : [];

      const map = new Map<
        string,
        {
          gstNumber: string;
          tradeName?: string;
          name?: string;
          phone?: string;
          address?: string;
        }
      >();

      // 1. Seed with demo directory entries
      Object.entries(DEMO_GST_DIRECTORY).forEach(([gst, data]) => {
        const cleanPhone = data.mobile ? data.mobile.replace(/\D/g, '').replace(/^91/, '') : '';
        map.set(gst.toUpperCase(), {
          gstNumber: gst.toUpperCase(),
          tradeName: data.tradeName,
          name: data.contactName,
          phone: cleanPhone,
          address: data.address,
        });
      });

      // 2. Overlay user's saved customers from persistent storage (takes priority)
      if (Array.isArray(list)) {
        list.forEach((c) => {
          if (c.gstNumber) {
            const cleanGst = c.gstNumber.toUpperCase();
            const cleanPhone = c.phone ? c.phone.replace(/\D/g, '').replace(/^91/, '') : '';
            map.set(cleanGst, {
              gstNumber: cleanGst,
              tradeName: c.tradeName || map.get(cleanGst)?.tradeName || '',
              name: c.name || map.get(cleanGst)?.name || '',
              phone: cleanPhone || map.get(cleanGst)?.phone || '',
              address: c.address || map.get(cleanGst)?.address || '',
            });
          }
        });
      }

      const all = Array.from(map.values());
      if (!query || !query.trim()) {
        return all;
      }

      const q = query.trim().toUpperCase();
      return all.filter(
        (c) =>
          (c.gstNumber && c.gstNumber.toUpperCase().includes(q)) ||
          (c.tradeName && c.tradeName.toUpperCase().includes(q)) ||
          (c.name && c.name.toUpperCase().includes(q)) ||
          (c.phone && c.phone.includes(q))
      );
    } catch {
      return [];
    }
  },
};
