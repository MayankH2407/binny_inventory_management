jest.mock('../../src/config/database', () => ({ query: jest.fn() }));

import { query } from '../../src/config/database';
import { generateSku, maxSkuSerial } from '../../src/utils/skuGenerator';

const mockQuery = query as jest.Mock;

// DASH 02 case: these SKUs belong to products whose colour was later renamed
// from BLACK to BLACK/RED, so they still hold the -BLACK serials.
const renamed = Array.from({ length: 8 }, (_, i) => `PVC-DASH-02-BOYS-0${i + 1}-BLACK`);

describe('SKU serials', () => {
  it('counts SKUs held by products whose colour was renamed', async () => {
    mockQuery.mockResolvedValueOnce({ rows: renamed.map((sku) => ({ sku })) });
    await expect(generateSku('PVC', 'DASH 02', 'Boys', 'Black')).resolves.toBe(
      'PVC-DASH-02-BOYS-09-BLACK'
    );
  });

  it('ignores a longer colour that merely ends in the same word', () => {
    expect(maxSkuSerial(['PVC-A-BOYS-05-NAVY-BLACK'], 'PVC-A-BOYS-', '-BLACK')).toBe(0);
  });
});
