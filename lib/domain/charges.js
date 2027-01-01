// Decorator pattern for charges on lost or damaged books.
// A base charge (the book price) is wrapped by optional extras (processing fee). Each wrapper adds one line.
// A new extra (for example a damage surcharge) is a new wrapper class, and the base charge does not change.

export class BookPriceCharge {
  /** @param {number} price Book price in PKR (from the title record). */
  constructor(price) {
    this.price = price;
  }

  /** @returns {Array<{label:string, amount:number}>} One line per part of the charge. */
  lines() {
    return [{ label: 'Book price', amount: this.price }];
  }

  total() {
    return this.lines().reduce((sum, line) => sum + line.amount, 0);
  }
}

// Base class for wrappers. It forwards lines() to the wrapped charge, so wrappers can be stacked.
export class ChargeDecorator {
  constructor(inner) {
    this.inner = inner;
  }

  lines() {
    return this.inner.lines();
  }

  total() {
    return this.lines().reduce((sum, line) => sum + line.amount, 0);
  }
}

export class ProcessingFeeDecorator extends ChargeDecorator {
  /** @param {number} fee Processing fee in PKR (rules.library.lostProcessingFee). */
  constructor(inner, fee) {
    super(inner);
    this.fee = fee;
  }

  lines() {
    return [...this.inner.lines(), { label: 'Processing fee', amount: this.fee }];
  }
}

/**
 * The charge for a lost copy: the book price plus the processing fee (brief FR-L9).
 * @param {{price:number}} title
 * @param {{lostProcessingFee:number}} library
 */
export function lostBookCharge(title, library) {
  return new ProcessingFeeDecorator(new BookPriceCharge(title.price), library.lostProcessingFee);
}
