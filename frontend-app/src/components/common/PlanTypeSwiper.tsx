import { useRef, useState } from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { rh, rw, borderRadius } from '@/theme';
import { useTheme } from '@/theme/ThemeContext';

export interface PlanTypeConsumptionItem {
  id: string;
  // null = plan maestro (pool compartido, cubre cualquier tipo).
  exerciseType: { id: string; code: string; name: string; color: string | null } | null;
  allocatedClasses: number;
  scheduledClasses: number;
}

/**
 * Pagina una fila por tipo de ejercicio del plan (mismo patrón de FlatList +
 * puntos que MenuCarousel en el dashboard). Con un solo tipo asignado (caso
 * actual: todos los planes son 100% tradicionales) no hay gesto de swipe
 * visible ni puntos — es una sola página estática, igual que antes de que
 * existieran los tipos. El punto activo toma el color del tipo
 * correspondiente (precedencia tipo > sucursal > tenant ya definida).
 */
export function PlanTypeSwiper({
  consumption,
  width,
  renderPage,
}: {
  consumption: PlanTypeConsumptionItem[];
  width: number;
  renderPage: (item: PlanTypeConsumptionItem) => React.ReactNode;
}) {
  const [active, setActive] = useState(0);
  const listRef = useRef<FlatList<PlanTypeConsumptionItem>>(null);
  const theme = useTheme();

  if (!consumption.length) return null;

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (consumption.length <= 1) return;
    const idx = Math.round(e.nativeEvent.contentOffset.x / width);
    setActive(Math.max(0, Math.min(idx, consumption.length - 1)));
  };

  return (
    <View>
      <FlatList
        ref={listRef}
        data={consumption}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEnabled={consumption.length > 1}
        keyExtractor={(item) => item.id}
        onMomentumScrollEnd={onScrollEnd}
        onScrollEndDrag={onScrollEnd}
        renderItem={({ item }) => <View style={{ width }}>{renderPage(item)}</View>}
      />
      {consumption.length > 1 && (
        <View style={dotStyles.row}>
          {consumption.map((item, i) => (
            <View
              key={item.id}
              style={[
                dotStyles.dot,
                { backgroundColor: theme.beige200 },
                i === active && [
                  dotStyles.dotActive,
                  { backgroundColor: item.exerciseType?.color ?? theme.brand200 },
                ],
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const dotStyles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: rw(6), marginTop: rh(8) },
  dot: { width: rw(6), height: rw(6), borderRadius: rw(3) },
  dotActive: { width: rw(18), borderRadius: borderRadius.full },
});
