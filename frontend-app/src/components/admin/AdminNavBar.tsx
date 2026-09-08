import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, usePathname } from 'expo-router';
import { colors, rw, rh } from '@/theme';

const tabs = [
  { icon: 'bar-chart-outline',   route: '/admin/dashboard'  },
  { icon: 'stats-chart-outline', route: '/admin/statistics' },
  { icon: 'calendar-outline',    route: '/admin/user-class' },
  { icon: 'card-outline',        route: '/admin/users'      },
  { icon: 'people-circle-outline', route: '/admin/clients'  },
  { icon: 'layers-outline',        route: '/admin/catalog'  },
] as const;

export function AdminNavBar() {
  const router   = useRouter();
  const pathname = usePathname();
  const insets   = useSafeAreaInsets();

  return (
    <View style={[styles.wrapper, { paddingBottom: insets.bottom + rh(8) }]}>
      <View style={styles.pill}>
        {tabs.map((tab) => {
          const segment  = tab.route.replace('/admin/', '');
          const isActive = pathname === `/admin/${segment}` || pathname.startsWith(`/admin/${segment}/`);
          return (
            <TouchableOpacity
              key={tab.route}
              onPress={() => router.push(tab.route as any)}
              style={styles.tab}
              activeOpacity={0.7}
            >
              <Ionicons
                name={tab.icon as any}
                size={rw(24)}
                color={isActive ? colors.gold100 : colors.white100}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: rw(16),
    paddingTop: rh(8),
    backgroundColor: colors.transparent,
  },
  pill: {
    flexDirection: 'row',
    backgroundColor: colors.black100,
    borderRadius: 50,
    height: rh(58),
    alignItems: 'center',
    justifyContent: 'space-evenly',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
});
