// Account service: login accounts for every role (FR-A2), member self-registration (FR-S1) and profile changes.
// Accounts are made by the Factory (createAccount), so the rules for a valid account live in one place.
import { userRepository } from '@/lib/repositories/user-repository';
import { rulesRepository } from '@/lib/repositories/rules-repository';
import { createAccount } from '@/lib/domain/factories';
import { auditService } from '@/lib/services/audit-service';
import { requireRole } from '@/lib/security/permissions';
import { simulateLatency } from '@/lib/utils/simulate';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

/** A user record without the password, so screens never receive it. */
function publicView(user) {
  const { password: _password, ...rest } = user;
  return rest;
}

function memberTypeIds() {
  return rulesRepository.get().memberTypes.map((t) => t.id);
}

function usernameTaken(username, exceptId = null) {
  const wanted = username.trim().toLowerCase();
  return userRepository.listAll().some((u) => u.id !== exceptId && u.username.toLowerCase() === wanted);
}

export const accountService = {
  /** @returns {Promise<Array>} Every account without passwords. Admin only. */
  async list(actor) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    return userRepository.listAll().map(publicView).sort((a, b) => a.fullName.localeCompare(b.fullName));
  },

  /** Members only, for the desk's member picker. Librarian and admin. */
  async listMembers(actor) {
    await simulateLatency();
    requireRole(actor, ['librarian', 'admin']);
    return userRepository
      .listAll()
      .filter((u) => u.role === 'member')
      .map(publicView)
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  },

  /** Admin creates an account for any role. */
  async create(actor, data) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    if (usernameTaken(String(data.username ?? ''))) {
      throw new ServiceError(ErrorCodes.CONFLICT, 'That username is already taken.');
    }
    const account = createAccount(data, memberTypeIds());
    userRepository.save(account);
    auditService.record({ actor, action: 'account.create', subject: account.id, detail: `${account.role} ${account.username}` });
    return publicView(account);
  },

  /** Admin changes name, role, member type, or deactivates an account. Role changes are written to the audit log. */
  async update(actor, userId, fields) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    const user = userRepository.listAll().find((u) => u.id === userId);
    if (!user) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That account could not be found.');
    if (userId === actor.userId && fields.active === false) {
      throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'You cannot deactivate your own account.');
    }

    const before = { role: user.role, memberType: user.memberType, active: user.active };
    if (fields.fullName !== undefined) {
      const name = String(fields.fullName).trim();
      if (!name) throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Enter a name.');
      user.fullName = name;
    }
    if (fields.role !== undefined && fields.role !== user.role) {
      user.role = fields.role;
      user.memberType = fields.role === 'member' ? user.memberType ?? 'student' : null;
    }
    if (fields.memberType !== undefined && user.role === 'member') {
      if (!memberTypeIds().includes(fields.memberType)) {
        throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Choose a valid member type.');
      }
      user.memberType = fields.memberType;
    }
    if (fields.active !== undefined) user.active = Boolean(fields.active);

    userRepository.save(user);
    if (before.role !== user.role) {
      auditService.record({ actor, action: 'account.role', subject: user.id, detail: `${before.role} to ${user.role}` });
    }
    if (before.active !== user.active) {
      auditService.record({ actor, action: 'account.active', subject: user.id, detail: user.active ? 'activated' : 'deactivated' });
    }
    return publicView(user);
  },

  /** Member registers. The account is a Student by default; the admin can change the type. */
  async register({ fullName, username, password }) {
    await simulateLatency();
    if (usernameTaken(String(username ?? ''))) {
      throw new ServiceError(ErrorCodes.CONFLICT, 'That username is already taken. Choose another.');
    }
    const account = createAccount({ fullName, username, password, role: 'member', memberType: 'student' }, memberTypeIds());
    userRepository.save(account);
    return publicView(account);
  },

  /** The signed-in user's own account, without the password. */
  async getMe(actor) {
    await simulateLatency();
    requireRole(actor, ['admin', 'librarian', 'member', 'acquisitions']);
    const user = userRepository.listAll().find((u) => u.id === actor.userId);
    if (!user) throw new ServiceError(ErrorCodes.NOT_FOUND, 'Your account could not be found.');
    return publicView(user);
  },

  /** A signed-in user changes their own name, contact details or password. Phone and email are optional. */
  async updateProfile(actor, { fullName, phone, email, password }) {
    await simulateLatency();
    requireRole(actor, ['admin', 'librarian', 'member', 'acquisitions']);
    const user = userRepository.listAll().find((u) => u.id === actor.userId);
    if (!user) throw new ServiceError(ErrorCodes.NOT_FOUND, 'Your account could not be found.');
    if (fullName !== undefined) {
      const name = String(fullName).trim();
      if (!name) throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Enter your name.');
      user.fullName = name;
    }
    if (phone !== undefined) {
      const cleaned = String(phone).trim();
      if (cleaned && !/^\+?[0-9 ()-]{7,20}$/.test(cleaned)) {
        throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Enter a valid phone number.');
      }
      user.phone = cleaned;
    }
    if (email !== undefined) {
      const cleaned = String(email).trim();
      if (cleaned && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
        throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Enter a valid email address.');
      }
      user.email = cleaned;
    }
    if (password) {
      if (String(password).length < 6) {
        throw new ServiceError(ErrorCodes.INVALID_INPUT, 'The password must have at least 6 characters.');
      }
      user.password = String(password);
    }
    userRepository.save(user);
    return publicView(user);
  },
};
