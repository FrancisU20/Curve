import React from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CustomText } from '@/components/common/CustomText';
import { colors, rh, rw, borderRadius } from '@/theme';

// ─── Sub-components ───────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionAccent} />
        <CustomText size="md" weight="bold" color="black100" style={styles.sectionTitle}>
          {title}
        </CustomText>
      </View>
      {children}
    </View>
  );
}

function Para({ children }: { children: React.ReactNode }) {
  return (
    <CustomText size="sm" color="grey200" style={styles.para}>
      {children}
    </CustomText>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.bulletRow}>
      <View style={styles.bulletDot} />
      <CustomText size="sm" color="grey200" style={styles.bulletText}>
        {children}
      </CustomText>
    </View>
  );
}

function InfoCard({ children }: { children: React.ReactNode }) {
  return <View style={styles.infoCard}>{children}</View>;
}

function TableRow({ label, value, even }: { label: string; value: string; even?: boolean }) {
  return (
    <View style={[styles.tableRow, even && styles.tableRowEven]}>
      <CustomText size="xs" weight="semibold" color="black100" style={styles.tableLabel}>
        {label}
      </CustomText>
      <CustomText size="xs" color="grey200" style={styles.tableValue}>
        {value}
      </CustomText>
    </View>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PrivacyPolicyPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/login');
    }
  };

  return (
    <View style={styles.root}>

      {/* ── Header ─────────────────────────────────────────────────── */}
      <View style={[styles.header, { paddingTop: insets.top + rh(12) }]}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="chevron-back" size={rw(24)} color={colors.white100} />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <CustomText size="lg" weight="bold" color="white100" align="center">
            Política de Privacidad
          </CustomText>
          <CustomText size="xs" color="white200" align="center">
            Tratamiento de Datos Personales
          </CustomText>
        </View>

        <View style={styles.backBtn} />
      </View>

      {/* ── Badge strip ────────────────────────────────────────────── */}
      <View style={styles.badgeStrip}>
        <View style={styles.badge}>
          <Ionicons name="shield-checkmark-outline" size={rw(12)} color={colors.brown400} />
          <CustomText size="xs" weight="semibold" color="brown400"> LOPDP · Ecuador</CustomText>
        </View>
        <CustomText size="xs" color="grey100">Última actualización: mayo 2025</CustomText>
      </View>

      {/* ── Content ────────────────────────────────────────────────── */}
      <View style={styles.contentWrapper}>
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + rh(40) }]}
          showsVerticalScrollIndicator={false}
        >

          {/* 1 */}
          <Section title="1. Responsable del Tratamiento">
            <InfoCard>
              <TableRow label="Empresa"       value="Curve Pilates Studio" />
              <TableRow label="Sitio web"     value="curvexperience.com" even />
              <TableRow label="Contacto"      value="info@curvexperience.com" />
              <TableRow label="País"          value="República del Ecuador" even />
            </InfoCard>
            <Para>
              En cumplimiento de la <CustomText size="sm" weight="semibold" color="black100">Ley Orgánica
              de Protección de Datos Personales (LOPDP)</CustomText>, publicada en el Registro Oficial
              Suplemento N.° 459 del 26 de mayo de 2021 y vigente desde el 26 de mayo de 2023, Curve
              Pilates Studio actúa como responsable del tratamiento de sus datos personales.
            </Para>
          </Section>

          {/* 2 */}
          <Section title="2. Datos que Recopilamos">
            <CustomText size="sm" weight="semibold" color="brown400" style={styles.subheading}>
              Datos de identificación y contacto
            </CustomText>
            <Bullet>Nombres y apellidos</Bullet>
            <Bullet>Número de cédula de identidad o pasaporte</Bullet>
            <Bullet>Correo electrónico, teléfono celular</Bullet>
            <Bullet>Fecha de nacimiento y género</Bullet>

            <CustomText size="sm" weight="semibold" color="brown400" style={styles.subheading}>
              Datos de imagen
            </CustomText>
            <Bullet>Fotografía de perfil (cargada voluntariamente)</Bullet>
            <Bullet>Comprobantes de pago fotográficos</Bullet>

            <CustomText size="sm" weight="semibold" color="brown400" style={styles.subheading}>
              Datos de salud — categoría especial (Art. 28 LOPDP)
            </CustomText>
            <InfoCard>
              <CustomText size="xs" color="grey200">
                Si completa la <CustomText size="xs" weight="semibold" color="black100">Ficha Nutricional</CustomText>,
                recopilamos: peso, talla, medidas corporales, condiciones de salud, hábitos alimenticios y
                actividad física. Estos datos requieren su <CustomText size="xs" weight="semibold" color="black100">consentimiento
                explícito</CustomText> y pueden ser eliminados en cualquier momento.
              </CustomText>
            </InfoCard>

            <CustomText size="sm" weight="semibold" color="brown400" style={styles.subheading}>
              Datos del servicio
            </CustomText>
            <Bullet>Historial de reservas, clases y planes contratados</Bullet>
            <Bullet>Tokens de autenticación cifrados (Amazon Cognito)</Bullet>
            <Bullet>Registros de acceso para seguridad (logs de 30 días)</Bullet>
          </Section>

          {/* 3 */}
          <Section title="3. Finalidades y Base Legal">
            <Para>
              Conforme al Art. 19 de la LOPDP, tratamos sus datos bajo las siguientes bases legitimadoras:
            </Para>
            {[
              ['Gestión de cuenta y acceso a la plataforma',         'Ejecución contractual (lit. b)'],
              ['Reservas, clases y administración de planes',        'Ejecución contractual (lit. b)'],
              ['Verificación de identidad por OTP (SMS)',            'Ejecución contractual (lit. b)'],
              ['Gestión de pagos y emisión de comprobantes',         'Obligación legal y contractual (lit. a y b)'],
              ['Ficha nutricional personalizada',                    'Consentimiento explícito (lit. c)'],
              ['Seguridad de la plataforma y prevención de fraude',  'Interés legítimo (lit. d)'],
              ['Cumplimiento de obligaciones tributarias',           'Obligación legal (lit. a)'],
            ].map(([fin, base], i) => (
              <TableRow key={i} label={fin} value={base} even={i % 2 === 1} />
            ))}
          </Section>

          {/* 4 */}
          <Section title="4. Plazos de Conservación">
            <Para>
              Aplicamos el principio de limitación del plazo de conservación (Art. 10, lit. e, LOPDP):
            </Para>
            <Bullet>Datos de cuenta activa: durante la vigencia del servicio.</Bullet>
            <Bullet>Historial de clases y pagos: hasta 5 años por obligaciones tributarias (LORTI).</Bullet>
            <Bullet>Datos de salud: hasta que revoque su consentimiento, máx. 3 años desde la última actualización.</Bullet>
            <Bullet>Logs de seguridad: 30 días en Amazon CloudWatch.</Bullet>
            <Bullet>Tras cierre de cuenta: 90 días y luego eliminación definitiva o anonimización.</Bullet>
          </Section>

          {/* 5 */}
          <Section title="5. Transferencias Internacionales">
            <InfoCard>
              <CustomText size="xs" color="grey200">
                Sus datos se procesan en servidores de <CustomText size="xs" weight="semibold" color="black100">Amazon Web
                Services (AWS us-east-2, Ohio — EE.UU.)</CustomText>. Conforme a los Arts. 55-59 de la LOPDP,
                esta transferencia se realiza bajo garantías adecuadas mediante los marcos contractuales de
                AWS (ISO 27001, SOC 2 Tipo II). No realizamos transferencias a terceros con fines comerciales.
              </CustomText>
            </InfoCard>
            <CustomText size="sm" weight="semibold" color="brown400" style={styles.subheading}>
              Encargados del tratamiento (proveedores)
            </CustomText>
            <TableRow label="Amazon Cognito"   value="Autenticación e identidad" />
            <TableRow label="Amazon S3"        value="Almacenamiento de archivos" even />
            <TableRow label="Amazon SNS"       value="Envío de SMS (OTP)" />
            <TableRow label="Amazon CloudWatch" value="Logs de seguridad" even />
          </Section>

          {/* 6 */}
          <Section title="6. Sus Derechos (Arts. 21–28 LOPDP)">
            <Para>
              Como titular de sus datos personales, usted tiene derecho a:
            </Para>
            {[
              ['document-text-outline',    'Acceso (Art. 21)',          'Conocer qué datos tratamos y cómo los usamos.'],
              ['create-outline',           'Rectificación (Art. 22)',   'Corregir datos inexactos o incompletos.'],
              ['trash-outline',            'Supresión (Art. 23)',       'Eliminar sus datos cuando ya no sean necesarios.'],
              ['download-outline',         'Portabilidad (Art. 24)',    'Recibir sus datos en formato estructurado y legible.'],
              ['hand-left-outline',        'Oposición (Art. 25)',       'Oponerse al tratamiento, especialmente para marketing.'],
              ['pause-circle-outline',     'Limitación (Art. 26)',      'Restringir el tratamiento en supuestos previstos por ley.'],
              ['ban-outline',              'No automatización (Art. 27)','No ser sujeto de decisiones basadas solo en IA/algoritmos.'],
              ['close-circle-outline',     'Revocar consentimiento',    'Retirar su consentimiento en cualquier momento.'],
            ].map(([icon, right, desc]) => (
              <View key={right} style={styles.rightRow}>
                <View style={styles.rightIcon}>
                  <Ionicons name={icon as any} size={rw(18)} color={colors.brown400} />
                </View>
                <View style={{ flex: 1 }}>
                  <CustomText size="sm" weight="semibold" color="black100">{right}</CustomText>
                  <CustomText size="xs" color="grey100">{desc}</CustomText>
                </View>
              </View>
            ))}
          </Section>

          {/* 7 */}
          <Section title="7. Cómo Ejercer sus Derechos">
            <InfoCard>
              <CustomText size="xs" weight="semibold" color="black100">📧 info@curvexperience.com</CustomText>
              <CustomText size="xs" color="grey200" style={{ marginTop: rh(4) }}>
                Asunto: <CustomText size="xs" weight="semibold" color="black100">"Ejercicio de derechos LOPDP – [su nombre]"</CustomText>
              </CustomText>
              <CustomText size="xs" color="grey200" style={{ marginTop: rh(4) }}>
                Incluya: nombre completo, copia de su cédula de identidad y descripción de la solicitud.
                Responderemos en un máximo de <CustomText size="xs" weight="semibold" color="black100">15 días hábiles</CustomText> (Art. 20 LOPDP).
              </CustomText>
            </InfoCard>
          </Section>

          {/* 8 */}
          <Section title="8. Medidas de Seguridad">
            <Bullet>Autenticación con tokens JWT cifrados y vencimiento automático (Amazon Cognito).</Bullet>
            <Bullet>Cifrado en tránsito mediante TLS 1.2+.</Bullet>
            <Bullet>Archivos en Amazon S3 con acceso privado y URLs prefirmadas de tiempo limitado.</Bullet>
            <Bullet>Contraseñas gestionadas exclusivamente por Cognito — no las almacenamos en nuestra base de datos.</Bullet>
            <Bullet>Códigos OTP hasheados con Argon2 y caducidad de 15 minutos.</Bullet>
            <Bullet>Control de acceso por roles verificado en cada petición al servidor.</Bullet>
          </Section>

          {/* 9 */}
          <Section title="9. Cookies y Almacenamiento Local">
            <Para>
              Usamos almacenamiento local del dispositivo únicamente para mantener su sesión activa.
              No utilizamos cookies de rastreo, publicidad ni tecnologías de seguimiento de terceros.
              Los datos locales se eliminan al cerrar sesión o al vencer el token de refresco (máx. 30 días).
            </Para>
          </Section>

          {/* 10 */}
          <Section title="10. Menores de Edad">
            <Para>
              Los servicios de Curve Pilates Studio están dirigidos a personas mayores de 18 años.
              No recopilamos datos de menores deliberadamente. Si detectamos datos de menores sin
              consentimiento parental, los eliminaremos de inmediato conforme al Art. 29 de la LOPDP.
            </Para>
          </Section>

          {/* 11 */}
          <Section title="11. Autoridad de Control">
            <InfoCard>
              <CustomText size="sm" weight="semibold" color="black100">
                Autoridad de Protección de Datos Personales (APDP)
              </CustomText>
              <CustomText size="xs" color="grey200" style={{ marginTop: rh(4) }}>
                República del Ecuador{'\n'}
                www.protecciondatos.gob.ec
              </CustomText>
              <CustomText size="xs" color="grey100" style={{ marginTop: rh(6) }}>
                Si considera que el tratamiento de sus datos vulnera la normativa, puede presentar
                una reclamación ante la APDP, sin perjuicio de contactarnos directamente primero.
              </CustomText>
            </InfoCard>
          </Section>

          {/* 12 */}
          <Section title="12. Actualizaciones de esta Política">
            <Para>
              Podemos modificar esta política para reflejar cambios normativos o en los servicios.
              Notificaremos cualquier cambio relevante con al menos <CustomText size="sm" weight="semibold" color="black100">15 días de
              anticipación</CustomText>. La fecha de última actualización aparece en el encabezado.
              Continuar usando el servicio implica la aceptación de los cambios.
            </Para>
          </Section>

          {/* Footer note */}
          <View style={styles.footerNote}>
            <Ionicons name="information-circle-outline" size={rw(14)} color={colors.grey100} />
            <CustomText size="xs" color="grey100" style={{ flex: 1 }}>
              {' '}Política conforme a la Ley Orgánica de Protección de Datos Personales del Ecuador
              (R.O. Suplemento N.° 459, 26 de mayo de 2021) y su Reglamento General (Decreto Ejecutivo
              N.° 864, 2023).
            </CustomText>
          </View>

        </ScrollView>
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.brown200 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rw(12),
    paddingBottom: rh(16),
    backgroundColor: colors.brown200,
  },
  backBtn:      { width: rw(36) },
  headerCenter: { flex: 1, gap: rh(2) },

  badgeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: rw(16),
    paddingVertical: rh(8),
    backgroundColor: colors.brown400,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.beige100,
    paddingHorizontal: rw(10),
    paddingVertical: rh(3),
    borderRadius: borderRadius.full ?? 999,
  },

  contentWrapper: {
    flex: 1,
    backgroundColor: colors.white100,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  scroll: {
    padding: rw(16),
    gap: rh(4),
  },

  section: {
    marginBottom: rh(20),
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: rh(12),
    gap: rw(8),
  },
  sectionAccent: {
    width: rw(4),
    height: rh(18),
    backgroundColor: colors.brown400,
    borderRadius: 2,
  },
  sectionTitle: { flex: 1 },

  subheading: {
    marginTop: rh(10),
    marginBottom: rh(6),
  },

  para: {
    lineHeight: rh(20),
    marginBottom: rh(8),
  },

  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: rh(6),
    gap: rw(8),
  },
  bulletDot: {
    width: rw(5),
    height: rw(5),
    borderRadius: rw(3),
    backgroundColor: colors.beige200,
    marginTop: rh(5),
  },
  bulletText: { flex: 1, lineHeight: rh(18) },

  infoCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md ?? 8,
    padding: rw(12),
    marginBottom: rh(10),
    borderLeftWidth: 3,
    borderLeftColor: colors.beige200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },

  tableRow: {
    flexDirection: 'row',
    paddingVertical: rh(8),
    paddingHorizontal: rw(10),
    gap: rw(8),
    borderRadius: 4,
  },
  tableRowEven: { backgroundColor: colors.beige100 + '55' },
  tableLabel: {
    flex: 1,
    lineHeight: rh(16),
  },
  tableValue: {
    flex: 1.2,
    lineHeight: rh(16),
    textAlign: 'right',
  },

  rightRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: rw(10),
    marginBottom: rh(10),
    paddingBottom: rh(10),
    borderBottomWidth: 1,
    borderBottomColor: colors.beige100,
  },
  rightIcon: {
    width: rw(32),
    height: rw(32),
    borderRadius: rw(16),
    backgroundColor: colors.beige100,
    alignItems: 'center',
    justifyContent: 'center',
  },

  footerNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: rh(8),
    padding: rw(12),
    backgroundColor: colors.beige100 + '66',
    borderRadius: borderRadius.md ?? 8,
  },
});
