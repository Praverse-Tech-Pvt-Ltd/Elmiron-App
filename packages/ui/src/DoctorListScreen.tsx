import type { ReactNode } from 'react';
import { View } from 'react-native';
import { tokens } from '@fieldforce/ui-tokens';
import { Pressable } from 'react-native';
import { Banner } from './Banner';
import { Label, TapLabel, Title } from './Text';
import { Avatar, initialsOf } from './Avatar';
import { Badge } from './Badge';
import { ListGroup } from './ListGroup';
import { ListRow } from './ListRow';
import { Spinner } from './Spinner';
import { EmptyState } from './EmptyState';
import { SkeletonRows } from './Skeleton';
import { SurfaceContext } from './surface';
import { TextField } from './TextField';
import { t, useLanguage } from './i18n';
import { makeStyles } from './theme';

/**
 * B8 — the doctor list.
 *
 * **"Overdue" is the only coloured badge on the screen**, because it is the only
 * one that changes what the MR does next. Everything else — specialty, area, when
 * they were last seen — is a fact they read, not a call to act, and colouring it
 * would spend the one signal that matters on things that do not.
 *
 * Rows carry their state in words as well as in the glyph, so `ListItem`'s
 * mandatory `status` is doing real work here: an overdue doctor reads as overdue to
 * someone who cannot see the colour.
 */
export interface DoctorListRow {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
  readonly lastSeenLabel: string;
  readonly overdue: boolean;
}

export interface DoctorListFilter {
  readonly id: string;
  readonly label: string;
}

export interface DoctorListScreenProps {
  readonly rows: readonly DoctorListRow[];
  /** B8's chips. Empty means none are offered. */
  readonly filters?: readonly DoctorListFilter[];
  readonly activeFilter?: string;
  readonly onFilterChange?: (id: string) => void;
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
  readonly onOpenDoctor?: (id: string) => void;
  readonly loading?: boolean;
  readonly failure?: { readonly title: string; readonly detail: string } | null;
  /**
   * Total held for this territory, before the search filtered it. Rendered as a
   * count of what is on screen against what exists — an MR who searches and sees
   * three rows should be able to tell that from a territory that has three doctors.
   */
  readonly total?: number;
}

const useStyles = makeStyles((theme) => ({
  count: { paddingTop: tokens.space.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space.sm },
  // A chip is a control, so it gets the touch floor rather than the size its text
  // happens to be — §04's rule applies to small things most.
  // Celadon's filter: an outlined pill, filled with the accent when it is the one on.
  chip: {
    minHeight: tokens.target.floor,
    justifyContent: 'center',
    paddingHorizontal: tokens.space.md,
    borderRadius: tokens.radius.pill,
    borderWidth: 1.5,
    borderColor: theme.color.hairline,
    backgroundColor: 'transparent',
  },
  chipOn: { backgroundColor: theme.color.accent, borderColor: 'transparent' },
  chipPressed: { backgroundColor: theme.color.washPressed },
}));

const emptyMessage = (
  query: string,
  filterLabel: string | null,
  total: number | undefined,
): string => {
  const searched = query.trim();
  if (total === 0) return t('doctors.emptyTerritory');
  if (searched !== '' && filterLabel !== null) {
    return t('doctors.emptyFilterAndSearch', { filter: filterLabel, query: searched });
  }
  if (searched !== '') return t('doctors.emptySearch', { query: searched });
  if (filterLabel !== null) return t('doctors.emptyFilter', { filter: filterLabel });
  return t('doctors.emptyTerritory');
};

export const DoctorListScreen = ({
  rows,
  filters = [],
  activeFilter,
  onFilterChange,
  query,
  onQueryChange,
  onOpenDoctor,
  loading = false,
  failure = null,
  total,
}: DoctorListScreenProps): ReactNode => {
  useLanguage();
  const styles = useStyles();
  // The chip an MR can see is on. "All" is not a narrowing, so it never explains an
  // empty list.
  const active = filters.find((candidate) => candidate.id === activeFilter);
  const filterLabel = active === undefined || active.id === 'all' ? null : active.label;

  if (failure !== null) {
    return (
      <>
        <Title>{t('doctors.title')}</Title>
        <Banner detail={failure.detail} title={failure.title} tone="critical" />
      </>
    );
  }

  return (
    <>
      <Title>{t('doctors.title')}</Title>

      <TextField
        autoCapitalize="none"
        icon="search"
        label={t('doctors.searchLabel')}
        onChangeText={onQueryChange}
        onClear={() => {
          onQueryChange('');
        }}
        value={query}
      />

      {filters.length === 0 ? null : (
        <View style={styles.chips}>
          {filters.map((filter) => {
            const on = filter.id === activeFilter;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                key={filter.id}
                onPress={() => {
                  onFilterChange?.(filter.id);
                }}
                style={({ pressed }) => [
                  styles.chip,
                  on ? styles.chipOn : null,
                  pressed && !on ? styles.chipPressed : null,
                ]}
              >
                {/*
                  The selected chip is an accent fill, so its label takes the accent
                  ink rather than the page's. Declaring the surface is what keeps
                  that automatic — the alternative is a hardcoded white that the
                  next palette change silently breaks.
                */}
                {/* `FE-W177`. A chip is pressed, so its label is at the tappable floor (14). */}
                {on ? (
                  <SurfaceContext.Provider value="accent">
                    <TapLabel>{filter.label}</TapLabel>
                  </SurfaceContext.Provider>
                ) : (
                  <TapLabel>{filter.label}</TapLabel>
                )}
              </Pressable>
            );
          })}
        </View>
      )}

      {loading ? <Spinner label={t('doctors.loadingList')} /> : null}

      {/* FE-W101. The list's shape while it loads, under the spinner's words — never instead. */}
      {loading && rows.length === 0 ? <SkeletonRows count={5} /> : null}

      {!loading && rows.length === 0 ? (
        // Three different emptinesses, and telling an MR the wrong one sends them to the wrong
        // place: a filter that matched nothing is a chip to turn off, a search that matched
        // nothing is a word to change, and an empty territory is somebody else's job to fix.
        <EmptyState title={emptyMessage(query, filterLabel, total)} />
      ) : null}

      {/*
        Celadon: one white card holding every doctor, an initials avatar at the start of each row and
        — only for an overdue doctor — a warm "Overdue" chip at the end. Overdue is still the only
        coloured thing on the screen, and it is still said in words, so it never rests on the colour.
      */}
      {rows.length === 0 ? null : (
        <ListGroup>
          {rows.map((row) => (
            <ListRow
              chevron={false}
              detail={`${row.detail} · ${row.lastSeenLabel}`}
              key={row.id}
              leading={<Avatar initials={initialsOf(row.name)} />}
              title={row.name}
              // Spread rather than `trailing={... : undefined}`: `exactOptionalPropertyTypes`
              // treats an explicit undefined as a value, not as an absent prop.
              {...(row.overdue
                ? { trailing: <Badge icon="clock" label={t('doctors.overdue')} tone="attention" /> }
                : {})}
              {...(onOpenDoctor === undefined
                ? {}
                : {
                    onPress: () => {
                      onOpenDoctor(row.id);
                    },
                  })}
            />
          ))}
        </ListGroup>
      )}

      {total === undefined || loading ? null : (
        <View style={styles.count}>
          <Label muted>
            {rows.length === total
              ? t('doctors.countAll', { total })
              : t('doctors.countShown', { shown: rows.length, total })}
          </Label>
        </View>
      )}
    </>
  );
};
