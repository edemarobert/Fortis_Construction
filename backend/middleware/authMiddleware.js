import jwt from 'jsonwebtoken';
import asyncHanler from 'express-async-handler';
import User from '../models/userModel.js';

export const protect = asyncHanler( async (req, res, next) => {
    let token;
    if (req.headers.authorization && req.headers.startsWith('Bearer')) {
        try {
            token = req.headers.authorization.split(" ")[1];
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            req.user = await User.findById(decoded.id).select('-password');
            next();
            return;
        } catch (error) {
            console.log(error);
            return res.status(401).json({message: "Not authorised"})
        }
    }
    if (!token) {
        return res.status(401).json({message: 'Not authorised, no token'})
    }
})

export const admin = (req, res, next) => {
    if (req.user && req.user.isAdmin) {
        next();
        return;
    } else {
        return res.status(401).json({message: "Not authorised as an admin"});
    }
}