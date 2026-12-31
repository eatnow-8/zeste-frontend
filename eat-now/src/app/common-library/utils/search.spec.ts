import { filterRows } from './search';

describe('filterRows', () => {
  const rows = [
    { id: 'abc1', tenantId: 'ravi99', name: 'Asha Rao', phone: '9876500000', status: 'IN_PROGRESS' },
    { id: 'abc2', name: 'Ravi Kumar', phone: '9000000000', status: 'OPEN' },
  ];

  it('needs every word, in any field', () => {
    expect(filterRows(rows, 'rao 98765').map(r => r.name)).toEqual(['Asha Rao']);
    expect(filterRows(rows, 'in progress').map(r => r.name)).toEqual(['Asha Rao']);
    expect(filterRows(rows, 'asha kumar')).toEqual([]);
  });

  it('matches a visible url but not stored images', () => {
    const hooks = [{ name: 'Books', url: 'https://acct.example/hook', tenantThumb: 'data:abc999' }];
    expect(filterRows(hooks, 'acct.example').length).toBe(1);
    expect(filterRows(hooks, 'abc999')).toEqual([]);
  });

  it('ignores ids and returns everything for a blank search', () => {
    expect(filterRows(rows, 'ravi99')).toEqual([]);
    expect(filterRows(rows, '  ')).toBe(rows);
  });

  it('finds a date the way the table shows it', () => {
    const rows = [{ preferredDate: '2027-01-10' }, { preferredDate: '2026-12-31' }];
    expect(filterRows(rows, '10 Jan')).toEqual([rows[0]]);
    expect(filterRows(rows, '31 Dec 2026')).toEqual([rows[1]]);
  });
});
