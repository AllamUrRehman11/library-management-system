// Payment repository: one record per payment, with the receipt number and fines it paid.
import paymentRepositorySeed from '@/data/seed/payments.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class PaymentRepository extends BaseRepository {
  constructor() {
    super({ name: 'payments', seed: paymentRepositorySeed });
  }
}

export const paymentRepository = new PaymentRepository();
