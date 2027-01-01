// Purchase order repository: one record per order to a vendor.
import purchaseOrderRepositorySeed from '@/data/seed/purchase_orders.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class PurchaseOrderRepository extends BaseRepository {
  constructor() {
    super({ name: 'purchase_orders', seed: purchaseOrderRepositorySeed });
  }
}

export const purchaseOrderRepository = new PurchaseOrderRepository();
