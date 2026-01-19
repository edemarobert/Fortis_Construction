import jwt from 'jsonwebtoken'
import User from '../models/userModel'

const generateToken = (user) => {
    const payload = {
        id: User._id,
        email: User.email
    };
    return jwt.sign(payload, process.env.JWT_SECRET, {expiresIn: '30d', issuer: 'Fortis_Construction'})
}

export default generateToken;