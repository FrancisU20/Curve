import { borderRadius, colors, rh, rs, rw, spacing } from '@/theme';
import { useTheme } from '@/theme/ThemeContext';
import React, { useEffect, useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { CustomAppBar } from '@/components/common/CustomAppBar';
import { CustomText } from '@/components/common/CustomText';
import { CustomButton } from '@/components/common/CustomButton';
import { AppLoading } from '@/components/common/AppLoading';
import { NutritionalPdfSkeleton } from '@/components/common/Skeleton';
import { AppEmptyData } from '@/components/common/AppEmptyData';
import { nutritionalInfoService } from '@/services/nutritionalInfo.service';
import { tenantService } from '@/services/tenant.service';
import { useAuthStore } from '@/stores/auth.store';
import { useSnackBar } from '@/components/common/CustomSnackBar';
import type { NutritionalInfo } from '@/types';

function buildHtml(info: NutritionalInfo, tenantName: string): string {
  const { personalInformation: pi, eatingHabits: eh, diseasesInformation: di, anthropometricData: ad } = info.nutritionalData;
  const isFemale = ['F', 'Femenino', 'femenino', 'female'].includes(pi.gender);
  return `
    <!DOCTYPE html><html><head>
    <meta charset="utf-8"/>
    <style>
      body { font-family: Arial, sans-serif; padding: 32px; color: #313031; }
      h1 { color: #CAB49F; font-size: 22px; border-bottom: 2px solid #CAB49F; padding-bottom: 8px; }
      h2 { color: #8A8074; font-size: 16px; margin-top: 24px; margin-bottom: 8px; }
      table { width: 100%; border-collapse: collapse; }
      td { padding: 6px 10px; font-size: 13px; }
      tr:nth-child(even) td { background: #F7F7F1; }
      .label { color: #6B6B6B; width: 45%; }
      .val   { color: #313031; font-weight: 500; }
      .header { text-align: center; margin-bottom: 24px; }
      .logo  { font-size: 28px; color: #CAB49F; font-weight: bold; letter-spacing: 4px; }
      .sub   { color: #A0917D; font-size: 12px; }
    </style>
    </head><body>
    <div class="header">
      <div class="logo">${tenantName.toUpperCase()}</div>
      <div class="sub">Ficha Nutricional</div>
    </div>

    <h1>Ficha Nutricional</h1>
    <p><strong>Generada el:</strong> ${new Date().toLocaleDateString('es-EC', { dateStyle: 'long' })}</p>

    <h2>Información Personal</h2>
    <table>
      ${[
        ['Nombre completo', pi.completeName],
        ['Fecha de nacimiento', pi.birthDate],
        ['Edad', pi.age],
        ['Género', pi.gender],
        ['Estado civil', pi.maritalStatus],
        ['Dirección', pi.address],
        ['Ocupación', pi.occupation],
        ['Teléfono', pi.phone],
        ['Email', pi.email],
      ].map(([l, v]) => `<tr><td class="label">${l}</td><td class="val">${v || '—'}</td></tr>`).join('')}
    </table>

    <h2>Hábitos Alimenticios</h2>
    <table>
      ${[
        ['Comidas al día', eh.numberOfMeals],
        ['Alergias / Medicación', eh.medicationAllergy || '—'],
        ['Usa suplementos', eh.usesSupplements ? `Sí — ${eh.supplementDetail || ''}` : 'No'],
        ['Consume alcohol', eh.consumesAlcohol ? `Sí — ${eh.alcoholDetail || ''}` : 'No'],
        ['Fuma', eh.smokes ? `Sí — ${eh.smokesDetail || ''}` : 'No'],
        ...(isFemale ? [['Embarazada', eh.isPregnant ? `Sí (${eh.pregnancyWeeks} semanas)` : 'No'] as [string, string]] : []),
        ['Lesiones físicas', eh.hasPhysicalInjuries ? `Sí — ${eh.injuriesDetail}` : 'No'],
        ['Actividad física', eh.physicaActivityDetail || '—'],
      ].map(([l, v]) => `<tr><td class="label">${l}</td><td class="val">${v}</td></tr>`).join('')}
    </table>

    <h2>Enfermedades</h2>
    <table>
      ${[
        ['Diabetes', di.hasDiabetes],
        ['Dislipidemias', di.hasDyslipidemias],
        ['Obesidad', di.hasObesity],
        ['Hipertensión', di.hasHypertension],
        ['Cáncer', di.hasCancer],
        ['Tiroides', di.hasThyroidIssues],
      ].map(([l, v]) => `<tr><td class="label">${l}</td><td class="val">${v ? 'Sí' : 'No'}</td></tr>`).join('')}
      <tr><td class="label">Otras</td><td class="val">${di.otherDiseases || '—'}</td></tr>
    </table>

    <h2>Datos Antropométricos</h2>
    <table>
      ${[
        ['Peso', `${ad.weight} kg`],
        ['Talla', `${ad.height} cm`],
        ['Cuello', `${ad.neckCircumference} cm`],
        ['Cintura', `${ad.waistCircumference} cm`],
        ['Cadera', `${ad.hipCircumference} cm`],
      ].map(([l, v]) => `<tr><td class="label">${l}</td><td class="val">${v}</td></tr>`).join('')}
    </table>
    </body></html>
  `;
}

function SectionBlock({ title, rows }: { title: string; rows: [string, string][] }) {
  const theme = useTheme();
  return (
    <View style={styles.sectionBlock}>
      <CustomText size="md" weight="semibold" color="brand300" style={{ ...styles.sectionBlockTitle, borderBottomColor: theme.beige100 }}>
        {title}
      </CustomText>
      {rows.map(([label, value]) => (
        <View key={label} style={styles.infoRow}>
          <CustomText size="sm" color="grey100" style={styles.infoLabel}>{label}</CustomText>
          <CustomText size="sm" weight="medium" color="black100" style={styles.infoValue}>
            {value || '—'}
          </CustomText>
        </View>
      ))}
    </View>
  );
}

const FEMALE_GENDERS = ['F', 'Femenino', 'femenino', 'female'];

export default function NutritionalPdfPage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const { user } = useAuthStore();
  const { show } = useSnackBar();
  const [exporting, setExporting] = useState(false);

  const { data: info, isLoading } = useQuery({
    queryKey: ['nutritionalInfo', user?.id],
    queryFn: () => nutritionalInfoService.getByUser(user!.id),
    enabled: !!user?.id,
  });

  const { data: tenant } = useQuery({
    queryKey: ['currentTenant'],
    queryFn: tenantService.getCurrent,
    staleTime: 5 * 60 * 1000,
  });

  const handleExport = async () => {
    if (!info) return;
    setExporting(true);
    try {
      const html = buildHtml(info, tenant?.name ?? '');
      if (Platform.OS === 'web') {
        // Open a blank window with only the HTML — avoids printing the app UI
        const w = (window as any).open('', '_blank');
        if (w) {
          w.document.write(html);
          w.document.close();
          setTimeout(() => w.print(), 300);
        }
      } else {
        const { uri } = await Print.printToFileAsync({ html, base64: false });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Compartir ficha nutricional' });
        } else {
          show('Compartir no está disponible en este dispositivo', 'info');
        }
      }
    } catch (e) {
      show('Error al generar el PDF', 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <CustomAppBar title="Ficha Nutricional" />

      {isLoading ? (
        <NutritionalPdfSkeleton />
      ) : !info ? (
        <AppEmptyData message="No tienes ficha nutricional. Completa el formulario primero." />
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.content}>
            <SectionBlock
              title="Información Personal"
              rows={[
                ['Nombre', info.nutritionalData.personalInformation.completeName],
                ['Fecha nac.', info.nutritionalData.personalInformation.birthDate],
                ['Edad', info.nutritionalData.personalInformation.age],
                ['Género', info.nutritionalData.personalInformation.gender],
                ['Estado civil', info.nutritionalData.personalInformation.maritalStatus],
                ['Dirección', info.nutritionalData.personalInformation.address],
                ['Ocupación', info.nutritionalData.personalInformation.occupation],
                ['Teléfono', info.nutritionalData.personalInformation.phone],
                ['Email', info.nutritionalData.personalInformation.email],
              ]}
            />
            <SectionBlock
              title="Hábitos Alimenticios"
              rows={[
                ['Comidas al día', String(info.nutritionalData.eatingHabits.numberOfMeals)],
                ['Alergias / Medicamentos', info.nutritionalData.eatingHabits.medicationAllergy],
                ['Actividad física', info.nutritionalData.eatingHabits.physicaActivityDetail],
                ['Suplementos', info.nutritionalData.eatingHabits.usesSupplements ? `Sí — ${info.nutritionalData.eatingHabits.supplementDetail}` : 'No'],
                ['Alcohol', info.nutritionalData.eatingHabits.consumesAlcohol ? `Sí — ${info.nutritionalData.eatingHabits.alcoholDetail}` : 'No'],
                ['Tabaco', info.nutritionalData.eatingHabits.smokes ? `Sí — ${info.nutritionalData.eatingHabits.smokesDetail}` : 'No'],
                ...(FEMALE_GENDERS.includes(info.nutritionalData.personalInformation.gender)
                  ? [['Embarazo', info.nutritionalData.eatingHabits.isPregnant ? `Sí (${info.nutritionalData.eatingHabits.pregnancyWeeks} sem.)` : 'No'] as [string, string]]
                  : []),
                ['Lesiones físicas', info.nutritionalData.eatingHabits.hasPhysicalInjuries ? `Sí — ${info.nutritionalData.eatingHabits.injuriesDetail}` : 'No'],
              ]}
            />
            <SectionBlock
              title="Enfermedades"
              rows={[
                ['Diabetes',      info.nutritionalData.diseasesInformation.hasDiabetes      ? 'Sí' : 'No'],
                ['Dislipidemias', info.nutritionalData.diseasesInformation.hasDyslipidemias ? 'Sí' : 'No'],
                ['Obesidad',      info.nutritionalData.diseasesInformation.hasObesity       ? 'Sí' : 'No'],
                ['Hipertensión',  info.nutritionalData.diseasesInformation.hasHypertension  ? 'Sí' : 'No'],
                ['Cáncer',        info.nutritionalData.diseasesInformation.hasCancer        ? 'Sí' : 'No'],
                ['Tiroides',      info.nutritionalData.diseasesInformation.hasThyroidIssues ? 'Sí' : 'No'],
                ['Otras condiciones', info.nutritionalData.diseasesInformation.otherDiseases],
              ]}
            />
            <SectionBlock
              title="Datos Antropométricos"
              rows={[
                ['Peso', `${info.nutritionalData.anthropometricData.weight} kg`],
                ['Talla', `${info.nutritionalData.anthropometricData.height} cm`],
                ['Cuello', `${info.nutritionalData.anthropometricData.neckCircumference} cm`],
                ['Cintura', `${info.nutritionalData.anthropometricData.waistCircumference} cm`],
                ['Cadera', `${info.nutritionalData.anthropometricData.hipCircumference} cm`],
              ]}
            />
          </ScrollView>
          <View style={[styles.footer, { borderTopColor: theme.beige100 }]}>
            <CustomButton
              label="Exportar / Compartir PDF"
              onPress={handleExport}
              loading={exporting}
              icon={<View />}
            />
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white100 },
  content: { padding: rw(16), gap: rh(12), paddingBottom: rh(24) },
  sectionBlock: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: rw(14),
    gap: rh(6),
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
  },
  sectionBlockTitle: { marginBottom: rh(4), borderBottomWidth: 1, paddingBottom: rh(6) },
  infoRow: { flexDirection: 'row', gap: rw(8) },
  infoLabel: { width: '42%' },
  infoValue: { flex: 1 },
  footer: { padding: rw(16), paddingTop: rh(8), borderTopWidth: 1 },
});
