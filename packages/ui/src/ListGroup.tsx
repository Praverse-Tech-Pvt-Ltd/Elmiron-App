import { Children, Fragment, isValidElement } from 'react';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { tokens } from '@fieldforce/ui-tokens';
import { ListGroupContext } from './ListRow';
import { elevationStyle } from './depth';
import { makeStyles } from './theme';

/**
 * Celadon's list: one white, rounded card holding every row of a list, with a hairline between rows,
 * instead of a card per row. The rows are `ListRow`s (or anything else), which draw themselves flat
 * inside it.
 *
 * A child that renders nothing (`null`, `false`) leaves no empty rule behind.
 */
export interface ListGroupProps {
  readonly children: ReactNode;
}

const useStyles = makeStyles((theme) => ({
  group: {
    backgroundColor: theme.color.surface,
    borderRadius: tokens.radius.card,
    overflow: 'hidden',
    ...elevationStyle('card', theme.elevation),
  },
  rule: { height: 1, backgroundColor: theme.color.hairline },
}));

export const ListGroup = ({ children }: ListGroupProps): ReactNode => {
  const styles = useStyles();
  const rows = Children.toArray(children);
  return (
    <View style={styles.group}>
      <ListGroupContext.Provider value>
        {rows.map((row, index) => (
          // `Children.toArray` gave every element a stable key; the Fragment reuses it.
          <Fragment key={isValidElement(row) ? row.key : `row-${String(index)}`}>
            {index > 0 ? <View style={styles.rule} /> : null}
            {row}
          </Fragment>
        ))}
      </ListGroupContext.Provider>
    </View>
  );
};
