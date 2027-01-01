// Factory pattern for creating records by type.
// Member accounts are made by member type and role. Catalogue items are made as print books or digital resources.
// The rest of the app asks a factory for a new record and never builds the fields itself.
import { newId } from '@/lib/utils/ids';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

const ACCOUNT_ROLES = ['admin', 'librarian', 'member', 'acquisitions'];

/**
 * Creates a login account for one role. Members also get a member type (Student, Faculty, Guest).
 * @param {object} data { username, password, fullName, role, memberType? }
 * @param {string[]} memberTypeIds Known member type ids from the rules.
 */
export function createAccount(data, memberTypeIds) {
  const username = String(data.username ?? '').trim();
  const password = String(data.password ?? '');
  const fullName = String(data.fullName ?? '').trim();

  if (!username || !password || !fullName) {
    throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Enter a name, a username and a password.');
  }
  if (password.length < 6) {
    throw new ServiceError(ErrorCodes.INVALID_INPUT, 'The password must have at least 6 characters.');
  }
  if (!ACCOUNT_ROLES.includes(data.role)) {
    throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Choose a valid role.');
  }
  if (data.role === 'member' && !memberTypeIds.includes(data.memberType)) {
    throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Members need a member type (Student, Faculty or Guest).');
  }

  return {
    id: newId('U'),
    username,
    password,
    fullName,
    role: data.role,
    memberType: data.role === 'member' ? data.memberType : null,
    active: true,
  };
}

/**
 * Creates a catalogue item. A print title comes with its copies. A digital title comes with its e-book resource.
 * @param {object} data { kind: 'print'|'digital', title, author, isbn, categoryId, publishedYear, price, description, copies? }
 * @param {object} library rules.library (ebookReaderLimit, ebookAccessDays are used later).
 */
export function createCatalogueItem(data, library) {
  const kind = data.kind === 'digital' ? 'digital' : 'print';
  if (!data.title || !data.author) {
    throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Enter a title and an author.');
  }

  const titleId = newId('T');
  const title = {
    id: titleId,
    title: String(data.title).trim(),
    author: String(data.author).trim(),
    isbn: String(data.isbn ?? '').trim(),
    categoryId: data.categoryId ?? 'cat-cs',
    publishedYear: Number(data.publishedYear) || new Date().getFullYear(),
    coverColor: data.coverColor ?? '#6366f1',
    description: String(data.description ?? '').trim(),
    price: kind === 'digital' ? 0 : Math.max(0, Number(data.price) || 0),
    format: kind,
  };

  if (kind === 'digital') {
    const ebook = {
      id: newId('E'),
      titleId,
      readerLimit: Number(data.readerLimit) || library.ebookReaderLimit,
      expiresOn: data.expiresOn ?? '2027-12-31',
      readers: [],
    };
    return { title, copies: [], ebook };
  }

  const count = Math.max(1, Math.min(50, Number(data.copies) || 1));
  const copies = Array.from({ length: count }, (_, index) => ({
    id: newId('C'),
    titleId,
    barcode: `LIB-${newId('').slice(0, 8)}-${index + 1}`,
    condition: 'Good',
    shelfLocation: String(data.shelfLocation ?? 'NEW-1'),
    status: 'available',
  }));
  return { title, copies, ebook: null };
}
