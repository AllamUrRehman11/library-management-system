// Loan repository: one record per loan (issue to return or loss).
import loanRepositorySeed from '@/data/seed/loans.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class LoanRepository extends BaseRepository {
  constructor() {
    super({ name: 'loans', seed: loanRepositorySeed });
  }
}

export const loanRepository = new LoanRepository();
