import React, { useState } from 'react';
import { Image, Linking, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { BusinessCardPreview } from './BusinessCardPreview';
import { businessCards, collections, expressCards, pickerDocument, validArtwork } from '../services/businessCardCatalog';
import { ThemeColors } from '../theme/colors';
import { showPlatformAlert } from '../utils/platformAlert';

const adobeGroup = 'Adobe Express';
interface Props {
  theme: ThemeColors;
  selected?: string;
  onSelect: (id: string, artwork?: string) => void;
}

export function CardTemplatePicker({ theme, selected, onSelect }: Props) {
  const current = businessCards.find(card => card.id === selected);
  const [group, setGroup] = useState(current?.collection || (selected?.startsWith('express-') ? adobeGroup : collections[0]));
  const [query, setQuery] = useState('');
  const [adobeId, setAdobeId] = useState(selected?.startsWith('express-') ? selected : expressCards[0].id);
  const adobe = expressCards.find(card => card.id === adobeId)!;
  const [importing, setImporting] = useState(false);
  const search = query.trim().toLowerCase();
  const showAdobe = group === adobeGroup;
  const options = showAdobe ? expressCards : businessCards.filter(card => search || card.collection === group);
  const matches = options.filter(card => (card.name+' '+card.id.split('-')[1]).toLowerCase().includes(search));
  const chip = (id: string, label: string, active: boolean, press: () => void) => (
    <TouchableOpacity key={id} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={press}
      style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: active ? theme.primary : theme.borderStrong, backgroundColor: active ? theme.primary : 'transparent' }}>
      <Text style={{ fontSize: 12, color: active ? theme.primaryText : theme.textPrimary }}>{label}</Text>
    </TouchableOpacity>
  );
  async function importCard() {
    setImporting(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images, base64: true, quality: 0.7,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      const encoded = asset.base64;
      const image = encoded ? 'data:image/' + (encoded.startsWith('iVBOR') ? 'png' : encoded.startsWith('UklGR') ? 'webp' : 'jpeg') + ';base64,' + encoded : asset.uri;
      if (!validArtwork(image)) throw new Error('Choose a JPG or PNG export smaller than 690 KB.');
      onSelect(adobe.id, image);
    } catch (error) {
      showPlatformAlert('Import card', error instanceof Error ? error.message : 'Could not read the image.');
    } finally {
      setImporting(false);
    }
  }
  return <View style={{ gap: 10, marginBottom: 16 }}>
    <Text style={{ fontWeight: '700', color: theme.textPrimary }}>Card templates</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ gap: 6 }}>
      {[collections[0], adobeGroup, ...collections.slice(1)].map(name => chip(name, name, name === group, () => { setGroup(name); setQuery(''); }))}
    </ScrollView>
    <TextInput value={query} onChangeText={setQuery} placeholder={showAdobe ? 'Search 10 Adobe designs' : 'Search 100 designs by name or number'}
      placeholderTextColor={theme.textSubtle} style={{ color: theme.textPrimary, borderColor: theme.borderStrong, borderWidth: 1, borderRadius: 8, padding: 9 }} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {showAdobe && matches.map(card => chip(card.id, card.id.split('-')[1] + ' · ' + card.name, card.id === (showAdobe ? adobeId : selected),
        () => showAdobe ? setAdobeId(card.id) : onSelect(card.id)))}
      {!matches.length && <Text style={{ color: theme.textMuted }}>No matching designs.</Text>}
    </View>
    {!showAdobe && matches.length > 0 && <BusinessCardPreview
      html={pickerDocument(businessCards.filter(card => matches.some(match => match.id === card.id)).slice(0, 10), selected)}
      onPick={id => { if (businessCards.some(card => card.id === id)) onSelect(id); }}
    />}
    {!showAdobe && matches.length > 10 && <Text style={{ color: theme.textMuted }}>Showing the first 10 matches. Enter more of the name or the card number.</Text>}
    {showAdobe && <View style={{ gap: 8 }}>
      <Image source={{ uri: adobe.preview }} resizeMode="contain" accessibilityLabel={adobe.name} style={{ width: '100%', height: 140 }} />
      <Text style={{ color: theme.textPrimary }}>{adobe.name}{adobe.premium ? ' · Premium' : ''}</Text>
      <Text style={{ color: theme.textMuted }}>Personalize this template in Express, export a JPG or PNG, then import it here to share with clients.</Text>
      {chip('edit', 'Edit in Adobe Express ↗', false, () => { Linking.openURL(adobe.editor).catch(() => showPlatformAlert('Adobe Express', 'Could not open this template.')); })}
      <TouchableOpacity disabled={importing} onPress={importCard}><Text style={{ color: theme.primary, paddingVertical: 8 }}>{importing ? 'Importing…' : 'Import personalized card'}</Text></TouchableOpacity>
    </View>}
    {!!selected && chip('classic', 'Use standard card editor', false, () => onSelect(''))}
  </View>;
}
