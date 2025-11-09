import User from '../models/user.js';
import { decrypt } from '../utils/cryptoUtil.js';

export const getProfile = async (req, res, next) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const user = await User.findByPk(userId);

    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    let dobPlain;
    try {
      dobPlain = decrypt(user.dob_encrypted);
    } catch (error) {
      return next(error);
    }

    return res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      mobile_masked: user.mobile_masked,
      dob: dobPlain,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    });
  } catch (error) {
    return next(error);
  }
};

export default {
  getProfile
};
