import { borderRadius, colors, rh, rw } from '@/theme';
import React from 'react';
import { View, TouchableOpacity, StyleSheet, Linking, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { CustomText } from '@/components/common/CustomText';
import { CONTACT, buildWhatsAppUrl } from '@/constants/contact';

const INSTAGRAM = 'curvereformerstudio';
const MAPS_URL  = 'https://maps.google.com/?q=Curve+Pilates+Studio';

const contacts = [
  { icon: 'logo-whatsapp', color: colors.whatsapp, label: 'WhatsApp', value: CONTACT.whatsapp.display,
    onPress: () => Linking.openURL(buildWhatsAppUrl()) },
  { icon: 'logo-instagram', color: colors.instagram, label: 'Instagram', value: `@${INSTAGRAM}`,
    onPress: () => Linking.openURL(`https://instagram.com/${INSTAGRAM}`) },
  { icon: 'map-outline', color: colors.blue200, label: 'Ubicación', value: 'Ver en Google Maps',
    onPress: () => Linking.openURL(MAPS_URL) },
] as const;

export default function ContactPage() {
  return (
    <ScreenHeader title="Contáctanos" subtitle="Estamos aquí para ti" icon="chatbubble-outline">
      <ScrollView contentContainerStyle={styles.content}>
        {contacts.map((c) => (
          <TouchableOpacity key={c.label} style={styles.card} onPress={c.onPress} activeOpacity={0.8}>
            <View style={[styles.iconBox, { backgroundColor: c.color + '18' }]}>
              <Ionicons name={c.icon as any} size={rw(28)} color={c.color} />
            </View>
            <View style={{ flex: 1 }}>
              <CustomText size="xs" color="grey100">{c.label}</CustomText>
              <CustomText size="md" weight="semibold" color="black100">{c.value}</CustomText>
            </View>
            <Ionicons name="open-outline" size={rw(18)} color={colors.grey100} />
          </TouchableOpacity>
        ))}

        <View style={styles.scheduleCard}>
          <CustomText size="md" weight="semibold" color="black100" style={{ marginBottom: rh(10) }}>
            Horario de atención
          </CustomText>
          {[
            ['Lunes – Viernes', '6:00 AM – 8:00 PM'],
            ['Sábados',         '7:00 AM – 2:00 PM'],
            ['Domingos',        'Cerrado'],
          ].map(([day, h]) => (
            <View key={day} style={styles.schedRow}>
              <CustomText size="sm" color="grey100">{day}</CustomText>
              <CustomText size="sm" weight="medium" color="black100">{h}</CustomText>
            </View>
          ))}
        </View>
      </ScrollView>
    </ScreenHeader>
  );
}

const styles = StyleSheet.create({
  content:  { padding: rw(16), gap: rh(12) },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rw(14),
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: rw(14),
    elevation: 2,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
  },
  iconBox: {
    width: rw(50),
    height: rw(50),
    borderRadius: rw(25),
    justifyContent: 'center',
    alignItems: 'center',
  },
  scheduleCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: rw(14),
    gap: rh(8),
    elevation: 2,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
  },
  schedRow: { flexDirection: 'row', justifyContent: 'space-between' },
});
