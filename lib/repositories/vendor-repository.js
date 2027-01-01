// Vendor repository: one record per supplier.
import vendorRepositorySeed from '@/data/seed/vendors.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class VendorRepository extends BaseRepository {
  constructor() {
    super({ name: 'vendors', seed: vendorRepositorySeed });
  }
}

export const vendorRepository = new VendorRepository();
