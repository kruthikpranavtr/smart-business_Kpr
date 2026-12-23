import { UserModel } from '../models/User.js';
import { isTokenOf, readTokenUserId } from '../utils/token.js';

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || req.headers['x-smartora-auth'];
    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. No session token provided.'
      });
    }

    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : authHeader.trim();
    const userId = readTokenUserId(token);
    const user = userId ? await UserModel.findByUserId(userId) : null;
    if (!user || !isTokenOf(token, user)) {
      return res.status(401).json({ success: false, message: 'Your session is not valid any more. Please log in again.' });
    }

    // Account Status Guard
    if (user.status && user.status.toLowerCase() !== 'active') {
      return res.status(403).json({
        success: false,
        message: `Your account is currently ${user.status}. Please contact the SMARTORA platform administrator.`
      });
    }

    // Attach authenticated context strictly from database record
    req.user = UserModel.toSafeUser(user);
    req.rawUser = user;
    next();
  } catch (err) {
    console.error('[Auth Middleware Error]:', err);
    return res.status(500).json({ success: false, message: 'Internal server error validating session.' });
  }
}

// RBAC Role-Gate Guard
export function requireRole(allowedRoles = []) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden. Role "${req.user.role}" does not have authorization for this resource.`
      });
    }
    next();
  };
}
