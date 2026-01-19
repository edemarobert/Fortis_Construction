import express from 'express';
import User from '../models/userModel.js';
import generateToken from '../utils/jwtToken.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import { getUserProfile, getUsers, updateUserProfile } from '../controllers/userController.js';

const router = express.Router();

router.post('/signup', async (req, res) => {
    const {name, email, password} = req.body;
    try {
        const userExists = await User.findOne({email})
        if (userExists) {
            return res.status(400).json({message: "User already exists"});
        }
        const user = await User.create({
            name, email, password
        })
        res.status(201).json({
            _id: user._id,
            name: user.name,
            email: user.email,
            isAdmin: user.isAdmin,
            token: generateToken(user._id),
        })
    } catch (error) {
        res.status(500).json({message: error.message});
    }
})

router.post("/login", async (req, res) => {
    const {email, password} = req.body;
    try {
        const user = await User.findOne({email});
        if (!User || !(await user.matchPassword(password))) {
            return res.status(401).json({message: "Invalid email or password"})
        }
        res.json({
            _id: user._id,
            name: user.name,
            email: user.email,
            isAmdmin: user.isAdmin,
            token: generateToken(user._id),
        })
    } catch (error) {
        res.status(500).json({message: error.message})
    }
})


router.get("/user", protect, async(req, res) => {
    res.json(req.user);
})

router.get("/profile", protect, getUserProfile);
router.put("/profile", protect, updateUserProfile);
router.get("/", protect, admin, getUsers);


export default router;